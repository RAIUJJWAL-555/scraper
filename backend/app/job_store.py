"""backend/app/job_store.py
========================
Thread-safe in-memory store for tracking scrape jobs, statuses, and isolated logs.
"""

from __future__ import annotations

import threading
import uuid
from concurrent.futures import Future
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional

from backend.app.schemas import ScrapeCreateRequest, ScrapeResponse, ScrapeStatus


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


@dataclass
class JobRecord:
    scrape_id: str
    request: ScrapeCreateRequest
    status: ScrapeStatus = ScrapeStatus.QUEUED
    created_at: datetime = field(default_factory=utc_now)
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    total_jobs: int = 0
    module_counts: Dict[str, int] = field(default_factory=dict)
    error: Optional[str] = None
    warnings: List[str] = field(default_factory=list)
    output_filename: Optional[str] = None
    output_path: Optional[Path] = None  # Internal server path
    stop_requested: bool = False
    logs: List[str] = field(default_factory=list)
    future: Optional[Future] = None
    latest_progress: Optional[str] = None

    def to_response(self) -> ScrapeResponse:
        # Build honest progress info
        progress_info = self.latest_progress
        if not progress_info:
            if self.status == ScrapeStatus.QUEUED:
                progress_info = "Queued in worker pool waiting for an available execution slot."
            elif self.status == ScrapeStatus.RUNNING:
                progress_info = "Scraping in progress across configured platforms."
            elif self.status == ScrapeStatus.COMPLETED:
                progress_info = f"Scraping completed successfully. Collected {self.total_jobs} total jobs."
            elif self.status == ScrapeStatus.PARTIALLY_COMPLETED:
                progress_info = f"Scraping partially completed. Collected {self.total_jobs} jobs."
            elif self.status == ScrapeStatus.FAILED:
                progress_info = f"Scraping failed: {self.error or 'unknown error'}"
            elif self.status == ScrapeStatus.STOPPING:
                progress_info = "Stop requested; awaiting current network batch completion."
            elif self.status == ScrapeStatus.STOPPED:
                progress_info = "Scraping was stopped."

        return ScrapeResponse(
            scrape_id=self.scrape_id,
            status=self.status,
            created_at=self.created_at,
            started_at=self.started_at,
            completed_at=self.completed_at,
            categories=self.request.categories or [],
            location=self.request.location,
            jobs_per_category=self.request.jobs_per_category or 100,
            total_jobs=self.total_jobs,
            module_counts=self.module_counts,
            error=self.error,
            warnings=self.warnings,
            output_file=self.output_filename,  # Safe server reference, never absolute path
            progress_info=progress_info,
        )


class JobStore:
    def __init__(self, max_logs_per_job: int = 2000):
        self._lock = threading.RLock()
        self._jobs: Dict[str, JobRecord] = {}
        self._max_logs_per_job = max_logs_per_job

    def create_job(self, request: ScrapeCreateRequest) -> JobRecord:
        with self._lock:
            scrape_id = str(uuid.uuid4())
            job = JobRecord(
                scrape_id=scrape_id,
                request=request,
                status=ScrapeStatus.QUEUED,
                created_at=utc_now(),
            )
            self._jobs[scrape_id] = job
            self.add_log(
                scrape_id,
                f"Scrape {scrape_id} created and queued. Categories: {request.categories}, Location: {request.location}",
            )
            return job

    def get_job(self, scrape_id: str) -> Optional[JobRecord]:
        with self._lock:
            return self._jobs.get(scrape_id)

    def list_jobs(self) -> List[JobRecord]:
        with self._lock:
            return list(self._jobs.values())

    def update_job(self, scrape_id: str, **kwargs) -> Optional[JobRecord]:
        with self._lock:
            job = self._jobs.get(scrape_id)
            if not job:
                return None
            for key, val in kwargs.items():
                if hasattr(job, key):
                    setattr(job, key, val)
            return job

    def add_log(self, scrape_id: str, message: str) -> None:
        if not message:
            return
        timestamp_str = utc_now().strftime("%Y-%m-%d %H:%M:%S")
        formatted = f"[{timestamp_str}] {message.strip()}"
        with self._lock:
            job = self._jobs.get(scrape_id)
            if job:
                job.logs.append(formatted)
                if len(job.logs) > self._max_logs_per_job:
                    job.logs.pop(0)

                # Update latest progress hint if relevant
                msg_lower = message.lower()
                if "search " in msg_lower or "target reached" in msg_lower or "added " in msg_lower:
                    job.latest_progress = message.strip()

    def get_logs(self, scrape_id: str, limit: Optional[int] = None) -> List[str]:
        with self._lock:
            job = self._jobs.get(scrape_id)
            if not job:
                return []
            logs = list(job.logs)
            if limit and limit > 0:
                return logs[-limit:]
            return logs

    def count_active(self) -> int:
        with self._lock:
            return sum(
                1 for j in self._jobs.values()
                if j.status in (ScrapeStatus.RUNNING, ScrapeStatus.STOPPING)
            )

    def count_queued(self) -> int:
        with self._lock:
            return sum(
                1 for j in self._jobs.values()
                if j.status == ScrapeStatus.QUEUED
            )


# Global singleton instance
job_store = JobStore()
