"""backend/app/scraper_service.py
==============================
Service layer orchestrating background execution of the JobSpy scraper,
thread-isolated logging, bounded concurrency, and safe stop requests.
"""

from __future__ import annotations

import sys
import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional, Tuple

# Ensure project root is in sys.path
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.app.config import settings
from backend.app.job_store import JobRecord, job_store, utc_now
from backend.app.schemas import ScrapeCreateRequest, ScrapeStatus
from scraper_wrapper import ScrapeResult, run_scraper


class ScrapeConcurrencyLimitExceeded(Exception):
    """Raised when active and queued jobs exceed configured capacity."""
    pass


# ---------------------------------------------------------------------------
# Thread-isolated logging proxy for capturing prints without global collision
# ---------------------------------------------------------------------------
_thread_local = threading.local()


class ThreadLocalStdoutProxy:
    """A proxy around sys.stdout that routes writes to a thread-local handler

    when present, while always preserving writes to the original stdout.
    """

    def __init__(self, original_stdout):
        self._original = original_stdout

    def write(self, s: str) -> int:
        handler = getattr(_thread_local, "log_handler", None)
        if handler is not None:
            try:
                handler(s)
            except Exception:
                pass
        return self._original.write(s)

    def flush(self) -> None:
        self._original.flush()

    def fileno(self):
        return getattr(self._original, "fileno", lambda: 1)()

    def isatty(self):
        return getattr(self._original, "isatty", lambda: False)()


import builtins

_original_builtin_print = builtins.print


def _thread_aware_print(*args, **kwargs):
    file = kwargs.get("file")
    handler = getattr(_thread_local, "log_handler", None)
    if handler is not None and (file is None or file is sys.stdout or file is sys.__stdout__):
        sep = kwargs.get("sep", " ")
        end = kwargs.get("end", "\n")
        msg = sep.join(str(a) for a in args) + end
        try:
            handler(msg)
        except Exception:
            pass
    _original_builtin_print(*args, **kwargs)


if builtins.print is not _thread_aware_print:
    builtins.print = _thread_aware_print

# Install thread-local stdout proxy as well
if not isinstance(sys.stdout, ThreadLocalStdoutProxy):
    sys.stdout = ThreadLocalStdoutProxy(sys.stdout)


# ---------------------------------------------------------------------------
# Scraper Service
# ---------------------------------------------------------------------------
class ScraperService:
    def __init__(self):
        self._executor = ThreadPoolExecutor(
            max_workers=settings.MAX_CONCURRENT_SCRAPES,
            thread_name_prefix="scraper_worker",
        )

    def submit_scrape(self, request: ScrapeCreateRequest) -> JobRecord:
        """Validate concurrency limits and enqueue a scrape job."""
        active_count = job_store.count_active()
        queued_count = job_store.count_queued()

        if queued_count >= settings.MAX_QUEUED_SCRAPES:
            raise ScrapeConcurrencyLimitExceeded(
                f"Too many queued scraping jobs ({queued_count}/{settings.MAX_QUEUED_SCRAPES}). "
                "Please wait for current jobs to finish."
            )

        job = job_store.create_job(request)

        # Submit to bounded thread pool
        future = self._executor.submit(self._worker_entrypoint, job.scrape_id)
        job_store.update_job(job.scrape_id, future=future)

        return job

    def stop_scrape(self, scrape_id: str) -> Optional[Tuple[ScrapeStatus, str]]:
        """Safely attempt to cancel or stop a running/queued scrape."""
        job = job_store.get_job(scrape_id)
        if not job:
            return None

        # Already finished
        terminal_statuses = (
            ScrapeStatus.COMPLETED,
            ScrapeStatus.PARTIALLY_COMPLETED,
            ScrapeStatus.FAILED,
            ScrapeStatus.STOPPED,
        )
        if job.status in terminal_statuses:
            return (
                job.status,
                f"Scrape {scrape_id} is already in terminal state: {job.status.value}.",
            )

        # If queued and future can be cancelled
        if job.status == ScrapeStatus.QUEUED:
            cancelled = False
            if job.future and not job.future.running():
                cancelled = job.future.cancel()

            job_store.update_job(
                scrape_id,
                status=ScrapeStatus.STOPPED,
                stop_requested=True,
                completed_at=utc_now(),
            )
            job_store.add_log(scrape_id, "Scrape cancelled from queue before execution began.")
            return (
                ScrapeStatus.STOPPED,
                "Scrape was successfully cancelled before starting.",
            )

        # If currently running
        if job.status == ScrapeStatus.RUNNING:
            job_store.update_job(
                scrape_id,
                status=ScrapeStatus.STOPPING,
                stop_requested=True,
            )
            job_store.add_log(
                scrape_id,
                "Cancellation requested. Scraper network calls are blocking; "
                "the task will terminate as soon as the current batch completes.",
            )
            return (
                ScrapeStatus.STOPPING,
                "Cancellation requested. Note: blocking network scraper calls cannot be "
                "forcefully aborted mid-request and will terminate after the current batch.",
            )

        return (job.status, f"Scrape status is currently {job.status.value}.")

    def _worker_entrypoint(self, scrape_id: str) -> None:
        """Background worker thread executing run_scraper."""
        job = job_store.get_job(scrape_id)
        if not job:
            return

        # Check if cancelled before execution started
        if job.stop_requested or job.status == ScrapeStatus.STOPPED:
            job_store.update_job(
                scrape_id,
                status=ScrapeStatus.STOPPED,
                completed_at=utc_now(),
            )
            job_store.add_log(scrape_id, "Job execution aborted (stop requested before run).")
            return

        # Mark as running
        job_store.update_job(
            scrape_id,
            status=ScrapeStatus.RUNNING,
            started_at=utc_now(),
        )

        # Allocate unique isolated output file
        output_filename = f"scrape_{scrape_id}.csv"
        output_path = (settings.OUTPUT_DIR / output_filename).resolve()
        job_store.update_job(
            scrape_id,
            output_filename=output_filename,
            output_path=output_path,
        )

        # Setup thread-local logging buffer
        line_buffer = []

        def handle_output(chunk: str):
            line_buffer.append(chunk)
            combined = "".join(line_buffer)
            if "\n" in combined:
                lines = combined.split("\n")
                for line in lines[:-1]:
                    if line.strip():
                        job_store.add_log(scrape_id, line.strip())
                line_buffer.clear()
                if lines[-1]:
                    line_buffer.append(lines[-1])

        _thread_local.log_handler = handle_output
        job_store.add_log(scrape_id, f"Worker thread started for scrape {scrape_id}.")

        try:
            req = job.request

            def _is_cancelled() -> bool:
                j = job_store.get_job(scrape_id)
                return bool(j and (j.stop_requested or j.status == ScrapeStatus.STOPPING))

            def _on_progress(total_count: int, counts_dict: dict, _collected: list) -> None:
                # Normalize module counts keys to match what job_store expects
                job_store.update_job(
                    scrape_id,
                    total_jobs=total_count,
                    module_counts={k: v for k, v in counts_dict.items()},
                )
                job_store.add_log(
                    scrape_id,
                    f"Progress update: {total_count} jobs collected so far.",
                )

            result: ScrapeResult = run_scraper(
                modules=req.categories or [],
                location=req.location,
                jobs_per_module=req.jobs_per_category or 100,
                sites=req.sites,
                hours_old=req.hours_old,
                max_searches_per_platform=req.max_searches_per_platform,
                include_job_link=req.include_job_link,
                sap_title_only=req.sap_title_only,
                output_file=output_path,
                is_cancelled=_is_cancelled,
                on_progress=_on_progress,
            )

            # Flush remaining log buffer
            if line_buffer:
                rem = "".join(line_buffer).strip()
                if rem:
                    job_store.add_log(scrape_id, rem)

            # Check if stop was requested during execution
            job = job_store.get_job(scrape_id)
            if job and (job.stop_requested or job.status == ScrapeStatus.STOPPING):
                # Use PARTIALLY_COMPLETED so the results tab is accessible
                final_status = (
                    ScrapeStatus.PARTIALLY_COMPLETED
                    if result.total_jobs > 0
                    else ScrapeStatus.STOPPED
                )
                job_store.update_job(
                    scrape_id,
                    status=final_status,
                    completed_at=utc_now(),
                    total_jobs=result.total_jobs,
                    module_counts=result.module_counts,
                    output_filename=output_filename,
                    output_path=output_path,
                )
                job_store.add_log(
                    scrape_id,
                    f"Scrape stopped upon user request. {result.total_jobs} jobs saved.",
                )
                return

            warnings = []
            if result.total_jobs == 0:
                warnings.append("No jobs matched the requested search parameters.")

            status = ScrapeStatus.COMPLETED
            job_store.update_job(
                scrape_id,
                status=status,
                completed_at=utc_now(),
                total_jobs=result.total_jobs,
                module_counts=result.module_counts,
                warnings=warnings,
            )
            job_store.add_log(
                scrape_id,
                f"Scrape completed successfully with {result.total_jobs} total jobs.",
            )

        except Exception as exc:
            # Flush remaining log buffer
            if line_buffer:
                rem = "".join(line_buffer).strip()
                if rem:
                    job_store.add_log(scrape_id, rem)

            job = job_store.get_job(scrape_id)
            if job and (job.stop_requested or job.status == ScrapeStatus.STOPPING):
                partial_jobs = job.total_jobs  # already updated by on_progress callbacks
                final_status = (
                    ScrapeStatus.PARTIALLY_COMPLETED
                    if partial_jobs > 0
                    else ScrapeStatus.STOPPED
                )
                job_store.update_job(
                    scrape_id,
                    status=final_status,
                    completed_at=utc_now(),
                    output_filename=output_filename,
                    output_path=output_path,
                )
                job_store.add_log(
                    scrape_id,
                    f"Scrape terminated following stop request. {partial_jobs} jobs saved.",
                )
            else:
                error_msg = str(exc)
                job_store.update_job(
                    scrape_id,
                    status=ScrapeStatus.FAILED,
                    completed_at=utc_now(),
                    error=error_msg,
                )
                job_store.add_log(scrape_id, f"Worker failed: {error_msg}")

        finally:
            _thread_local.log_handler = None


scraper_service = ScraperService()
