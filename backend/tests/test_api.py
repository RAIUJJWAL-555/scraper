"""backend/tests/test_api.py
===========================
Automated test suite for the JobSpy FastAPI backend.
All scraper execution is mocked to prevent live network scraping.
"""

from __future__ import annotations

import csv
import sys
import threading
import time
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

# Ensure project root is in sys.path
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.app.config import settings
from backend.app.job_store import JobRecord, job_store, utc_now
from backend.app.main import app
from backend.app.schemas import ScrapeCreateRequest, ScrapeStatus
from scraper_wrapper import (
    BASE_TEMPLATE_HEADERS,
    DEFAULT_SITES,
    SUPPORTED_COUNTRIES,
    SUPPORTED_MODULES,
    ScrapeResult,
)

client = TestClient(app)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def _create_mock_csv(path: Path, include_job_link: bool = False, count: int = 1) -> None:
    headers = list(BASE_TEMPLATE_HEADERS)
    if include_job_link and "job_link" not in headers:
        headers.append("job_link")

    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=headers)
        writer.writeheader()
        for i in range(count):
            row = {h: f"val_{h}_{i}" for h in BASE_TEMPLATE_HEADERS}
            if include_job_link:
                row["job_link"] = f"https://example.com/job/{i}"
            writer.writerow(row)


def _mock_successful_run_scraper(**kwargs):
    output_file = Path(kwargs["output_file"])
    include_job_link = kwargs.get("include_job_link", False)
    modules = kwargs.get("modules", ["SAP FICO"])
    location = kwargs.get("location", "India")

    # Generate the CSV
    _create_mock_csv(output_file, include_job_link=include_job_link, count=2)

    headers = list(BASE_TEMPLATE_HEADERS)
    if include_job_link:
        headers.append("job_link")

    module_counts = {m: 2 for m in modules}
    return ScrapeResult(
        total_jobs=2,
        output_path=output_file.resolve(),
        module_counts=module_counts,
        headers=headers,
        modules_requested=modules,
        location=location,
    )


# ---------------------------------------------------------------------------
# Test Suite
# ---------------------------------------------------------------------------
class TestHealthEndpoint:
    def test_health_returns_status_and_metadata(self):
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert data["scraper_available"] is True
        assert data["version"] == settings.VERSION
        assert isinstance(data["supported_modules"], list)
        assert len(data["supported_modules"]) > 0
        assert isinstance(data["supported_countries"], list)
        assert len(data["supported_countries"]) > 0


class TestCustomModuleEndpoints:
    def test_get_modules_returns_list(self):
        response = client.get("/api/modules")
        assert response.status_code == 200
        modules = response.json()
        assert isinstance(modules, list)
        assert "Python Developer" in modules
        assert "SAP Security with GRC" in modules
        assert "SAP GRC" in modules

    def test_post_custom_module_success(self):
        payload = {"name": "DevOps Engineer"}
        response = client.post("/api/modules", json=payload)
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "DevOps Engineer"
        assert "DevOps Engineer" in data["modules"]

        # Now verify it can be submitted to /api/scrapes without 422 error
        with patch("backend.app.scraper_service.run_scraper", side_effect=_mock_successful_run_scraper):
            scrape_payload = {
                "categories": ["DevOps Engineer"],
                "location": "India",
            }
            res = client.post("/api/scrapes", json=scrape_payload)
            assert res.status_code == 202

    def test_post_custom_module_empty_fails(self):
        response = client.post("/api/modules", json={"name": " "})
        assert response.status_code == 422

    def test_post_custom_module_with_keywords(self):
        payload = {
            "name": "Cloud Security Architect",
            "keywords": ["AWS Security", "GuardDuty", "IAM", "CISSP"]
        }
        response = client.post("/api/modules", json=payload)
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "Cloud Security Architect"
        assert "Cloud Security Architect" in data["modules"]


class TestCustomLocationEndpoints:
    def test_post_custom_location_success(self):
        payload = {"name": "Germany"}
        response = client.post("/api/locations", json=payload)
        assert response.status_code == 201
        data = response.json()
        assert data["name"].lower() == "germany"
        assert "germany" in [loc.lower() for loc in data["locations"]]

        # Verify it can be submitted to /api/scrapes without 422 error
        with patch("backend.app.scraper_service.run_scraper", side_effect=_mock_successful_run_scraper):
            scrape_payload = {
                "categories": ["Python Developer"],
                "location": "Germany",
            }
            res = client.post("/api/scrapes", json=scrape_payload)
            assert res.status_code == 202

    def test_post_custom_location_empty_fails(self):
        response = client.post("/api/locations", json={"name": " "})
        assert response.status_code == 422

    def test_get_location_cities_returns_mapping(self):
        response = client.get("/api/locations/cities")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, dict)
        assert "india" in data
        assert "Bengaluru" in data["india"]

    def test_post_custom_city_to_existing_country(self):
        payload = {"country": "India", "city": "Indore, Bhopal"}
        response = client.post("/api/locations/cities", json=payload)
        assert response.status_code == 201
        data = response.json()
        assert data["country"] == "india"
        assert "Indore" in data["cities"]
        assert "Bhopal" in data["cities"]
        assert "Indore" in data["added"]

    def test_post_custom_city_to_new_country(self):
        payload = {"country": "Japan", "city": "Tokyo, Osaka"}
        response = client.post("/api/locations/cities", json=payload)
        assert response.status_code == 201
        data = response.json()
        assert data["country"] == "japan"
        assert "Tokyo" in data["cities"]
        assert "Osaka" in data["cities"]

    def test_post_custom_city_empty_fails(self):
        response = client.post("/api/locations/cities", json={"country": "India", "city": " "})
        assert response.status_code == 422



class TestScrapeRequestValidation:
    def test_valid_request_returns_immediate_scrape_id(self):
        with patch("backend.app.scraper_service.run_scraper", side_effect=_mock_successful_run_scraper):
            payload = {
                "categories": ["SAP FICO"],
                "location": "India",
                "jobs_per_category": 10,
                "hours_old": 48,
                "sites": ["linkedin", "indeed"],
                "max_searches_per_platform": 3,
                "include_job_link": True,
            }
            response = client.post("/api/scrapes", json=payload)
            assert response.status_code == 202
            data = response.json()
            assert "scrape_id" in data
            assert data["status"] == "queued"
            assert "created_at" in data

    def test_invalid_category_returns_422(self):
        payload = {
            "categories": ["InvalidCategory123"],
            "location": "India",
        }
        response = client.post("/api/scrapes", json=payload)
        assert response.status_code == 422
        assert "Unsupported category/module" in response.text

    def test_empty_category_returns_422(self):
        payload = {
            "categories": [],
            "location": "India",
        }
        response = client.post("/api/scrapes", json=payload)
        assert response.status_code == 422

    def test_invalid_location_returns_422(self):
        payload = {
            "categories": ["SAP FICO"],
            "location": "Atlantis",
        }
        response = client.post("/api/scrapes", json=payload)
        assert response.status_code == 422
        assert "Unsupported location" in response.text

    def test_invalid_sites_returns_422(self):
        payload = {
            "categories": ["SAP FICO"],
            "location": "India",
            "sites": ["fake_platform"],
        }
        response = client.post("/api/scrapes", json=payload)
        assert response.status_code == 422
        assert "Unsupported platform" in response.text

    def test_invalid_ranges_returns_422(self):
        payload = {
            "categories": ["SAP FICO"],
            "location": "India",
            "jobs_per_category": 0,  # ge 1
        }
        response = client.post("/api/scrapes", json=payload)
        assert response.status_code == 422


class TestBackgroundStatusTransitions:
    def test_status_transitions_to_completed(self):
        started_event = threading.Event()
        finish_event = threading.Event()

        def slow_scraper(**kwargs):
            started_event.set()
            finish_event.wait(timeout=2.0)
            return _mock_successful_run_scraper(**kwargs)

        with patch("backend.app.scraper_service.run_scraper", side_effect=slow_scraper):
            payload = {
                "categories": ["SAP MM"],
                "location": "Singapore",
                "jobs_per_category": 5,
            }
            post_res = client.post("/api/scrapes", json=payload)
            assert post_res.status_code == 202
            scrape_id = post_res.json()["scrape_id"]

            # Wait until worker has picked it up and marked running
            assert started_event.wait(timeout=2.0)
            status_res = client.get(f"/api/scrapes/{scrape_id}")
            assert status_res.status_code == 200
            assert status_res.json()["status"] in ("running", "completed")

            # Let worker complete
            finish_event.set()
            time.sleep(0.1)

            final_res = client.get(f"/api/scrapes/{scrape_id}")
            assert final_res.status_code == 200
            data = final_res.json()
            assert data["status"] == "completed"
            assert data["started_at"] is not None
            assert data["completed_at"] is not None
            assert data["total_jobs"] == 2
            assert "SAP MM" in data["module_counts"]
            assert data["output_file"] == f"scrape_{scrape_id}.csv"
            # Ensure no absolute filesystem path is exposed in output_file
            assert "/" not in data["output_file"]
            assert "\\" not in data["output_file"]


class TestWorkerExceptionsAndFailure:
    def test_worker_exception_marks_job_failed(self):
        def failing_scraper(**kwargs):
            raise RuntimeError("Live connection timeout during scraping.")

        with patch("backend.app.scraper_service.run_scraper", side_effect=failing_scraper):
            payload = {
                "categories": ["SAP PM"],
                "location": "Australia",
            }
            res = client.post("/api/scrapes", json=payload)
            scrape_id = res.json()["scrape_id"]

            # Allow background worker to execute
            time.sleep(0.1)

            status_res = client.get(f"/api/scrapes/{scrape_id}")
            assert status_res.status_code == 200
            data = status_res.json()
            assert data["status"] == "failed"
            assert "Live connection timeout" in data["error"]
            assert data["completed_at"] is not None


class TestConcurrentJobLimits:
    def test_exceeding_queued_limit_returns_429(self):
        # Temporarily mock count_queued to simulate full queue
        with patch.object(job_store, "count_queued", return_value=settings.MAX_QUEUED_SCRAPES):
            payload = {
                "categories": ["SAP ABAP"],
                "location": "Canada",
            }
            response = client.post("/api/scrapes", json=payload)
            assert response.status_code == 429
            assert "capacity reached" in response.text or "Too many queued" in response.text


class TestPerJobLogIsolation:
    def test_isolated_logs_between_concurrent_jobs(self):
        barrier = threading.Barrier(2)

        def worker_1_scraper(**kwargs):
            print("SCRAPE_ALPHA_SPECIFIC_LOG_MESSAGE")
            barrier.wait(timeout=2.0)
            return _mock_successful_run_scraper(**kwargs)

        def worker_2_scraper(**kwargs):
            print("SCRAPE_BETA_SPECIFIC_LOG_MESSAGE")
            barrier.wait(timeout=2.0)
            return _mock_successful_run_scraper(**kwargs)

        def mock_dispatcher(**kwargs):
            modules = kwargs.get("modules", [])
            if "SAP SD" in modules:
                return worker_1_scraper(**kwargs)
            return worker_2_scraper(**kwargs)

        # We trigger two runs and verify their printed logs do not bleed into each other
        with patch("backend.app.scraper_service.run_scraper", side_effect=mock_dispatcher):
            res1 = client.post("/api/scrapes", json={"categories": ["SAP SD"], "location": "India"})
            scrape_1 = res1.json()["scrape_id"]

            res2 = client.post("/api/scrapes", json={"categories": ["SAP PP"], "location": "India"})
            scrape_2 = res2.json()["scrape_id"]

            time.sleep(0.3)

            logs_res1 = client.get(f"/api/scrapes/{scrape_1}/logs")
            logs_res2 = client.get(f"/api/scrapes/{scrape_2}/logs")

            assert logs_res1.status_code == 200
            assert logs_res2.status_code == 200

            logs_1_text = " ".join(logs_res1.json()["logs"])
            logs_2_text = " ".join(logs_res2.json()["logs"])

            assert "SCRAPE_ALPHA_SPECIFIC_LOG_MESSAGE" in logs_1_text
            assert "SCRAPE_BETA_SPECIFIC_LOG_MESSAGE" not in logs_1_text

            assert "SCRAPE_BETA_SPECIFIC_LOG_MESSAGE" in logs_2_text
            assert "SCRAPE_ALPHA_SPECIFIC_LOG_MESSAGE" not in logs_2_text


class TestCSVExportAndPathValidation:
    def test_export_24_columns_when_job_link_disabled(self):
        with patch("backend.app.scraper_service.run_scraper", side_effect=_mock_successful_run_scraper):
            res = client.post(
                "/api/scrapes",
                json={"categories": ["SAP SD"], "location": "India", "include_job_link": False},
            )
            scrape_id = res.json()["scrape_id"]
            time.sleep(0.1)

            export_res = client.get(f"/api/scrapes/{scrape_id}/export")
            assert export_res.status_code == 200
            assert export_res.headers["content-type"].startswith("text/csv")

            lines = export_res.text.strip().split("\r\n")
            if len(lines) == 1:
                lines = export_res.text.strip().split("\n")
            header_row = lines[0].split(",")
            assert len(header_row) == 24
            assert "job_link" not in header_row

    def test_export_25_columns_when_job_link_enabled(self):
        with patch("backend.app.scraper_service.run_scraper", side_effect=_mock_successful_run_scraper):
            res = client.post(
                "/api/scrapes",
                json={"categories": ["SAP SD"], "location": "India", "include_job_link": True},
            )
            scrape_id = res.json()["scrape_id"]
            time.sleep(0.1)

            export_res = client.get(f"/api/scrapes/{scrape_id}/export")
            assert export_res.status_code == 200
            lines = export_res.text.strip().split("\r\n")
            if len(lines) == 1:
                lines = export_res.text.strip().split("\n")
            header_row = lines[0].split(",")
            assert len(header_row) == 25
            assert "job_link" in header_row

    def test_export_not_ready_returns_400(self):
        # Create a job that is in running state
        job = job_store.create_job(
            ScrapeCreateRequest(categories=["SAP SD"], location="India")
        )
        job_store.update_job(job.scrape_id, status=ScrapeStatus.RUNNING)

        export_res = client.get(f"/api/scrapes/{job.scrape_id}/export")
        assert export_res.status_code == 400
        assert "has not produced an output file yet" in export_res.text

    def test_export_non_existent_returns_404(self):
        export_res = client.get("/api/scrapes/non-existent-id/export")
        assert export_res.status_code == 404

    def test_path_traversal_forbidden(self):
        # Craft a job whose internal output_path resolves outside settings.OUTPUT_DIR
        job = job_store.create_job(
            ScrapeCreateRequest(categories=["SAP SD"], location="India")
        )
        fake_traversal_path = Path("/etc/passwd")
        job_store.update_job(
            job.scrape_id,
            status=ScrapeStatus.COMPLETED,
            output_path=fake_traversal_path,
            output_filename="passwd",
        )

        export_res = client.get(f"/api/scrapes/{job.scrape_id}/export")
        # Must be rejected with 403 Forbidden
        assert export_res.status_code == 403
        assert "forbidden" in export_res.text.lower()


class TestSafeStopBehavior:
    def test_stop_queued_job(self):
        # Job in queued status with mock future
        job = job_store.create_job(
            ScrapeCreateRequest(categories=["SAP SD"], location="India")
        )
        mock_future = MagicMock()
        mock_future.running.return_value = False
        mock_future.cancel.return_value = True
        job_store.update_job(job.scrape_id, future=mock_future)

        stop_res = client.post(f"/api/scrapes/{job.scrape_id}/stop")
        assert stop_res.status_code == 200
        data = stop_res.json()
        assert data["status"] == "stopped"

        # Check job status in store
        status_res = client.get(f"/api/scrapes/{job.scrape_id}")
        assert status_res.json()["status"] == "stopped"

    def test_stop_running_job_reports_true_cancellation_state(self):
        # Job in running status
        job = job_store.create_job(
            ScrapeCreateRequest(categories=["SAP SD"], location="India")
        )
        job_store.update_job(job.scrape_id, status=ScrapeStatus.RUNNING)

        stop_res = client.post(f"/api/scrapes/{job.scrape_id}/stop")
        assert stop_res.status_code == 200
        data = stop_res.json()
        assert data["status"] == "stopping"
        assert "blocking" in data["message"].lower() or "terminate" in data["message"].lower()

    def test_stop_non_existent_job_returns_404(self):
        stop_res = client.post("/api/scrapes/unknown-scrape-id/stop")
        assert stop_res.status_code == 404


class TestScrapeJobsEndpoint:
    def test_get_jobs_returns_paginated_and_filtered_data(self):
        with patch("backend.app.scraper_service.run_scraper", side_effect=_mock_successful_run_scraper):
            res = client.post(
                "/api/scrapes",
                json={"categories": ["SAP SD"], "location": "India"},
            )
            scrape_id = res.json()["scrape_id"]
            time.sleep(0.1)

            jobs_res = client.get(f"/api/scrapes/{scrape_id}/jobs?page=1&page_size=10")
            assert jobs_res.status_code == 200
            data = jobs_res.json()
            assert data["scrape_id"] == scrape_id
            assert data["total"] == 2
            assert len(data["jobs"]) == 2
            assert "job_title" in data["columns"]

    def test_get_jobs_non_existent_returns_404(self):
        res = client.get("/api/scrapes/fake-id-12345/jobs")
        assert res.status_code == 404

    def test_get_jobs_returns_normalized_location(self):
        def _mock_run_with_abbreviated_locations(**kwargs):
            output_file = Path(kwargs["output_file"])
            output_file.parent.mkdir(parents=True, exist_ok=True)
            with open(output_file, mode="w", newline="", encoding="utf-8-sig") as f:
                writer = csv.DictWriter(f, fieldnames=BASE_TEMPLATE_HEADERS)
                writer.writeheader()
                row1 = {h: "" for h in BASE_TEMPLATE_HEADERS}
                row1["job_title"] = "SAP Consultant 1"
                row1["company_location"] = "KA, India"
                row1["module"] = "SAP SD"

                row2 = {h: "" for h in BASE_TEMPLATE_HEADERS}
                row2["job_title"] = "SAP Consultant 2"
                row2["company_location"] = "Bengaluru, KA, India"
                row2["module"] = "SAP SD"

                row3 = {h: "" for h in BASE_TEMPLATE_HEADERS}
                row3["job_title"] = "SAP Consultant 3"
                row3["company_location"] = "London, UK"
                row3["module"] = "SAP SD"

                writer.writerow(row1)
                writer.writerow(row2)
                writer.writerow(row3)

            return ScrapeResult(
                total_jobs=3,
                output_path=output_file.resolve(),
                module_counts={"SAP SD": 3},
                headers=list(BASE_TEMPLATE_HEADERS),
                modules_requested=["SAP SD"],
                location="India",
            )

        with patch("backend.app.scraper_service.run_scraper", side_effect=_mock_run_with_abbreviated_locations):
            res = client.post(
                "/api/scrapes",
                json={"categories": ["SAP SD"], "location": "India"},
            )
            scrape_id = res.json()["scrape_id"]
            time.sleep(0.1)

            jobs_res = client.get(f"/api/scrapes/{scrape_id}/jobs?page=1&page_size=10")
            assert jobs_res.status_code == 200
            data = jobs_res.json()
            assert data["total"] == 3
            jobs = data["jobs"]
            assert jobs[0]["company_location"] == "Karnataka, India"
            assert jobs[1]["company_location"] == "Bengaluru, Karnataka, India"
            assert jobs[2]["company_location"] == "London, UK"


