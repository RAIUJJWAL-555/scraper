"""backend/app/main.py
====================
FastAPI application entry point for JobSpy Scraper Backend.
"""

from __future__ import annotations

import csv
import logging
from pathlib import Path
from typing import List, Optional

from fastapi import FastAPI, HTTPException, Query, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

from backend.app.config import settings
from backend.app.job_store import job_store
from backend.app.schemas import (
    HealthResponse,
    JobListResponse,
    CustomLocationCreateRequest,
    CustomLocationResponse,
    CustomCityCreateRequest,
    CustomCityResponse,
    CustomModuleCreateRequest,
    CustomModuleResponse,
    ScrapeCreateRequest,
    ScrapeCreateResponse,
    ScrapeLogsResponse,
    ScrapeResponse,
    ScrapeStatus,
    ScrapeStopResponse,
)
from backend.app.scraper_service import (
    ScrapeConcurrencyLimitExceeded,
    scraper_service,
)
from scraper_wrapper import (
    STATE_ONLY_NAMES,
    SUPPORTED_COUNTRIES,
    SUPPORTED_MODULES,
    COUNTRY_IT_CITIES,
    normalize_location,
    add_custom_module,
    add_custom_location,
    add_custom_city,
    remove_custom_city,
)

logger = logging.getLogger("jobspy_api")
logging.basicConfig(level=logging.INFO)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="REST API backend for orchestrating JobSpy job scraping tasks.",
)

# ---------------------------------------------------------------------------
# CORS Configuration
# ---------------------------------------------------------------------------
if settings.ALLOWED_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.ALLOWED_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
    )


# ---------------------------------------------------------------------------
# Exception Handlers
# ---------------------------------------------------------------------------
@app.exception_handler(ScrapeConcurrencyLimitExceeded)
async def concurrency_limit_handler(request: Request, exc: ScrapeConcurrencyLimitExceeded):
    return JSONResponse(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        content={"detail": str(exc)},
    )


@app.exception_handler(Exception)
async def generic_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled server error processing request: %s", request.url)
    # Do not leak internal stack traces to the client
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An internal server error occurred. Please try again later."},
    )


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------
@app.get(
    "/health",
    response_model=HealthResponse,
    tags=["System"],
    summary="Health and scraper status check",
)
@app.get(
    "/api/health",
    response_model=HealthResponse,
    include_in_schema=False,
)
def get_health():
    """Returns the backend API status, scraper availability, and operational metrics."""
    scraper_available = False
    try:
        import scraper_wrapper
        scraper_available = callable(scraper_wrapper.run_scraper)
    except Exception as exc:
        logger.warning("Scraper availability check failed: %s", exc)

    return HealthResponse(
        status="healthy",
        scraper_available=scraper_available,
        version=settings.VERSION,
        supported_modules=SUPPORTED_MODULES,
        supported_countries=SUPPORTED_COUNTRIES,
        active_scrapes=job_store.count_active(),
        queued_scrapes=job_store.count_queued(),
    )


@app.get(
    "/api/modules",
    response_model=List[str],
    tags=["Modules"],
    summary="List all supported categories/modules",
)
def get_modules():
    """Returns the current list of available categories and custom modules."""
    return SUPPORTED_MODULES


@app.post(
    "/api/modules",
    response_model=CustomModuleResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Modules"],
    summary="Add a custom job role / category for search",
)
def create_custom_module(payload: CustomModuleCreateRequest):
    """Dynamically registers a new job role / module for scraping."""
    clean_name = payload.name.strip()
    if not clean_name:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Role name cannot be empty.",
        )
    try:
        registered_name = add_custom_module(clean_name, payload.keywords)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        )
    return CustomModuleResponse(
        name=registered_name,
        modules=SUPPORTED_MODULES,
        message=f"Custom job role '{registered_name}' successfully added and ready for search.",
    )


@app.post(
    "/api/locations",
    response_model=CustomLocationResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Locations"],
    summary="Add a custom location / country for search",
)
def create_custom_location(payload: CustomLocationCreateRequest):
    """Dynamically registers a new location / country for scraping."""
    clean_name = payload.name.strip()
    if not clean_name:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Location name cannot be empty.",
        )
    try:
        registered_name = add_custom_location(clean_name)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        )
    return CustomLocationResponse(
        name=registered_name,
        countries=SUPPORTED_COUNTRIES,
        locations=SUPPORTED_COUNTRIES,
        message=f"Custom location '{registered_name}' successfully added and ready for search.",
    )


@app.get(
    "/api/locations/cities",
    tags=["Locations"],
    summary="Get configured IT cities for all countries",
)
def get_location_cities():
    """Returns mapping of all supported countries to their search cities."""
    return COUNTRY_IT_CITIES


@app.post(
    "/api/locations/cities",
    response_model=CustomCityResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Locations"],
    summary="Add a custom city or tech hub to a country",
)
def create_custom_city(payload: CustomCityCreateRequest):
    """Dynamically registers one or more cities for a country."""
    clean_country = payload.country.strip()
    clean_city = payload.city.strip()
    if not clean_country or not clean_city:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Country and city cannot be empty.",
        )
    try:
        res = add_custom_city(clean_country, clean_city)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        )
    return CustomCityResponse(
        country=res["country"],
        cities=res["cities"],
        added=res["added"],
        message=f"Added {len(res['added'])} city/cities to {res['country'].title()}.",
    )


@app.post(
    "/api/scrapes",
    response_model=ScrapeCreateResponse,
    status_code=status.HTTP_202_ACCEPTED,
    tags=["Scrapes"],
    summary="Enqueue a new scrape task",
)
def create_scrape(payload: ScrapeCreateRequest):
    """Enqueues a scrape task to run asynchronously in a bounded thread pool."""
    job = scraper_service.submit_scrape(payload)
    return ScrapeCreateResponse(
        scrape_id=job.scrape_id,
        status=ScrapeStatus.QUEUED,
        message="Scrape task created and queued for background execution.",
        created_at=job.created_at,
    )


@app.get(
    "/api/scrapes/{scrape_id}",
    response_model=ScrapeResponse,
    tags=["Scrapes"],
    summary="Retrieve scrape status and details",
)
def get_scrape(scrape_id: str):
    """Returns the current status, timestamps, per-module counts, and references for a scrape."""
    job = job_store.get_job(scrape_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Scrape job with ID '{scrape_id}' not found.",
        )
    return job.to_response()


@app.post(
    "/api/scrapes/{scrape_id}/stop",
    response_model=ScrapeStopResponse,
    tags=["Scrapes"],
    summary="Safely cancel or request termination of a scrape",
)
def stop_scrape(scrape_id: str):
    """Requests safe cancellation or termination of a queued or running scrape job."""
    result = scraper_service.stop_scrape(scrape_id)
    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Scrape job with ID '{scrape_id}' not found.",
        )
    new_status, message = result
    return ScrapeStopResponse(
        scrape_id=scrape_id,
        status=new_status,
        message=message,
    )


@app.get(
    "/api/scrapes/{scrape_id}/logs",
    response_model=ScrapeLogsResponse,
    tags=["Scrapes"],
    summary="Fetch isolated logs for a specific scrape",
)
def get_scrape_logs(
    scrape_id: str,
    limit: Optional[int] = Query(
        default=200,
        ge=1,
        le=2000,
        description="Maximum number of log lines to retrieve.",
    ),
):
    """Fetches recent isolated log messages emitted by this scrape job."""
    job = job_store.get_job(scrape_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Scrape job with ID '{scrape_id}' not found.",
        )

    logs = job_store.get_logs(scrape_id, limit=limit)
    return ScrapeLogsResponse(
        scrape_id=scrape_id,
        status=job.status,
        total_logs=len(logs),
        logs=logs,
    )


@app.get(
    "/api/scrapes/{scrape_id}/export",
    tags=["Scrapes"],
    summary="Download output CSV generated by a scrape",
)
def export_scrape_csv(scrape_id: str):
    """Downloads the CSV file generated by the completed scrape with strict path validation."""
    job = job_store.get_job(scrape_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Scrape job with ID '{scrape_id}' not found.",
        )

    # Job must not be queued or running without output
    if job.status in (ScrapeStatus.QUEUED, ScrapeStatus.RUNNING, ScrapeStatus.STOPPING):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Scrape '{scrape_id}' is currently in '{job.status.value}' state and has not produced an output file yet.",
        )

    if not job.output_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Output file reference for scrape '{scrape_id}' was not found.",
        )

    # Path Traversal Security Validation: Ensure resolved path resides strictly inside configured OUTPUT_DIR
    resolved_output_path = job.output_path.resolve()
    resolved_output_dir = settings.OUTPUT_DIR.resolve()

    try:
        resolved_output_path.relative_to(resolved_output_dir)
    except ValueError:
        logger.error(
            "Path traversal attempt detected! File %s outside %s",
            resolved_output_path,
            resolved_output_dir,
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access to the requested file path is forbidden.",
        )

    if not resolved_output_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Output file for scrape '{scrape_id}' was not found.",
        )

    return FileResponse(
        path=str(resolved_output_path),
        media_type="text/csv",
        filename=job.output_filename or f"scrape_{scrape_id}.csv",
    )


@app.get(
    "/api/scrapes/{scrape_id}/jobs",
    response_model=JobListResponse,
    tags=["Scrapes"],
    summary="Fetch paginated and filtered jobs from a scrape output",
)
def get_scrape_jobs(
    scrape_id: str,
    search: Optional[str] = Query(None, description="Search query across title, company, description, or skills"),
    module: Optional[str] = Query(None, description="Filter by module/category"),
    page: int = Query(1, ge=1, description="Page number (1-indexed)"),
    page_size: int = Query(25, ge=1, le=100, description="Items per page"),
):
    """Returns paginated and filtered job records produced by the scrape."""
    job = job_store.get_job(scrape_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Scrape job with ID '{scrape_id}' not found.",
        )

    # If the job hasn't completed or produced an output file yet
    if not job.output_path or not job.output_path.exists():
        return JobListResponse(
            scrape_id=scrape_id,
            status=job.status,
            total=0,
            page=page,
            page_size=page_size,
            total_pages=0,
            columns=[],
            jobs=[],
        )

    # Read and parse CSV safely
    resolved_output_path = job.output_path.resolve()
    resolved_output_dir = settings.OUTPUT_DIR.resolve()

    try:
        resolved_output_path.relative_to(resolved_output_dir)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access to the requested file path is forbidden.",
        )

    columns = []
    filtered_jobs = []

    search_clean = search.strip().casefold() if search else None
    module_clean = module.strip().casefold() if module else None

    with open(resolved_output_path, mode="r", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        columns = list(reader.fieldnames or [])
        for row in reader:
            if "company_location" in row:
                row["company_location"] = normalize_location(row.get("company_location", ""))
            if row.get("city") in STATE_ONLY_NAMES:
                row["city"] = ""

            if module_clean and row.get("module", "").strip().casefold() != module_clean:
                continue

            if search_clean:
                title = row.get("job_title", "").casefold()
                company = row.get("company_name", "").casefold()
                loc = row.get("company_location", "").casefold()
                skills = row.get("skills", "").casefold()
                desc = row.get("j_discriptin", "").casefold()
                if (
                    search_clean not in title
                    and search_clean not in company
                    and search_clean not in loc
                    and search_clean not in skills
                    and search_clean not in desc
                ):
                    continue

            filtered_jobs.append(row)

    total_count = len(filtered_jobs)
    total_pages = (total_count + page_size - 1) // page_size if total_count > 0 else 0
    start_idx = (page - 1) * page_size
    end_idx = start_idx + page_size
    paginated_jobs = filtered_jobs[start_idx:end_idx]

    return JobListResponse(
        scrape_id=scrape_id,
        status=job.status,
        total=total_count,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        columns=columns,
        jobs=paginated_jobs,
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.app.main:app", host=settings.API_HOST, port=settings.API_PORT, reload=False)


