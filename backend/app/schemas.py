"""backend/app/schemas.py
======================
Pydantic data models for the JobSpy scraper API.
"""

from __future__ import annotations

import sys
from datetime import datetime
from enum import Enum
from pathlib import Path
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field, field_validator, model_validator

# Ensure project root is accessible
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from scraper_wrapper import (
    DEFAULT_SITES,
    SUPPORTED_COUNTRIES,
    SUPPORTED_MODULES,
    normalize_module_name,
)


class ScrapeStatus(str, Enum):
    QUEUED = "queued"
    RUNNING = "running"
    COMPLETED = "completed"
    PARTIALLY_COMPLETED = "partially_completed"
    FAILED = "failed"
    STOPPING = "stopping"
    STOPPED = "stopped"


class ScrapeCreateRequest(BaseModel):
    """Payload to start a new scrape."""

    categories: Optional[List[str]] = Field(
        default=None,
        description="List of categories/modules to scrape (e.g. ['SAP FICO', 'SAP MM']).",
    )
    modules: Optional[List[str]] = Field(
        default=None,
        description="Alias for categories.",
    )
    location: str = Field(
        ...,
        description="Target country (e.g. 'India', 'Singapore', 'United States').",
        min_length=1,
    )
    jobs_per_category: Optional[int] = Field(
        default=100,
        description="Target job count per module/category.",
        ge=1,
        le=1000,
    )
    jobs_per_module: Optional[int] = Field(
        default=None,
        description="Alias for jobs_per_category.",
        ge=1,
        le=1000,
    )
    hours_old: int = Field(
        default=24,
        description="Lookback freshness window in hours.",
        ge=1,
        le=720,
    )
    sites: Optional[List[str]] = Field(
        default=None,
        description="List of platforms to search. Defaults to all supported platforms.",
    )
    max_searches_per_platform: int = Field(
        default=5,
        description="Maximum search calls per platform per category.",
        ge=1,
        le=50,
    )
    include_job_link: bool = Field(
        default=False,
        description="When True, adds a 25th column 'job_link' containing job URLs.",
    )
    sap_title_only: bool = Field(
        default=False,
        description="When True, filters out jobs whose titles do not contain 'SAP'.",
    )

    @model_validator(mode="before")
    @classmethod
    def resolve_aliases_and_defaults(cls, data: dict):
        if not isinstance(data, dict):
            return data

        # Resolve categories / modules alias
        if data.get("categories") is None and data.get("modules") is not None:
            data["categories"] = data.get("modules")

        # Resolve jobs_per_category / jobs_per_module alias
        if data.get("jobs_per_category") is None and data.get("jobs_per_module") is not None:
            data["jobs_per_category"] = data.get("jobs_per_module")

        return data

    @field_validator("categories")
    @classmethod
    def validate_categories(cls, v: Optional[List[str]]) -> List[str]:
        if not v:
            raise ValueError("Selected categories/modules must not be empty.")

        # Canonicalize module names
        supported_lookup = {
            normalize_module_name(m): m
            for m in SUPPORTED_MODULES
        }

        canonicalized = []
        invalid = []
        for cat in v:
            cat_clean = cat.strip()
            key = normalize_module_name(cat_clean)
            if key in supported_lookup:
                canonicalized.append(supported_lookup[key])
            else:
                invalid.append(cat)

        if invalid:
            raise ValueError(
                f"Unsupported category/module: {invalid!r}. "
                f"Supported categories: {SUPPORTED_MODULES}"
            )
        return canonicalized

    @field_validator("location")
    @classmethod
    def validate_location(cls, v: str) -> str:
        v_clean = v.strip()
        if not v_clean:
            raise ValueError("Location must not be empty.")

        supported_lower = {c.casefold(): c for c in SUPPORTED_COUNTRIES}
        if v_clean.casefold() not in supported_lower:
            raise ValueError(
                f"Unsupported location: {v!r}. "
                f"Supported countries: {SUPPORTED_COUNTRIES}"
            )
        return supported_lower[v_clean.casefold()]

    @field_validator("sites")
    @classmethod
    def validate_sites(cls, v: Optional[List[str]]) -> Optional[List[str]]:
        if v is None:
            return None
        if not v:
            raise ValueError("Sites list cannot be empty when provided.")

        valid_sites_set = {s.casefold() for s in DEFAULT_SITES}
        invalid = [s for s in v if s.strip().casefold() not in valid_sites_set]
        if invalid:
            raise ValueError(
                f"Unsupported platform sites: {invalid!r}. "
                f"Supported platforms: {DEFAULT_SITES}"
            )
        return [s.strip().casefold() for s in v]


class ScrapeCreateResponse(BaseModel):
    scrape_id: str
    status: ScrapeStatus
    message: str
    created_at: datetime


class ScrapeResponse(BaseModel):
    scrape_id: str
    status: ScrapeStatus
    created_at: datetime
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    categories: List[str]
    location: str
    jobs_per_category: int
    total_jobs: int = 0
    module_counts: Dict[str, int] = Field(default_factory=dict)
    error: Optional[str] = None
    warnings: List[str] = Field(default_factory=list)
    output_file: Optional[str] = Field(
        default=None,
        description="Relative server reference or filename of the exported CSV (never an absolute filesystem path).",
    )
    progress_info: Optional[str] = Field(
        default=None,
        description="Honest status or log-derived summary of progress.",
    )


class ScrapeStopResponse(BaseModel):
    scrape_id: str
    status: ScrapeStatus
    message: str


class ScrapeLogsResponse(BaseModel):
    scrape_id: str
    status: ScrapeStatus
    total_logs: int
    logs: List[str]


class HealthResponse(BaseModel):
    status: str
    scraper_available: bool
    version: str
    supported_modules: List[str]
    supported_countries: List[str]
    active_scrapes: int
    queued_scrapes: int


class JobListResponse(BaseModel):
    scrape_id: str
    status: ScrapeStatus
    total: int
    page: int
    page_size: int
    total_pages: int
    columns: List[str] = Field(default_factory=list)
    jobs: List[Dict[str, Any]] = Field(default_factory=list)


class CustomModuleCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=60, description="Name of custom role or category to add")
    keywords: Optional[List[str]] = Field(default=None, description="Optional custom keywords for this role")


class CustomModuleResponse(BaseModel):
    name: str
    modules: List[str]
    message: str


class CustomLocationCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=60, description="Name of custom country or location to add")


class CustomLocationResponse(BaseModel):
    name: str
    countries: List[str]
    locations: Optional[List[str]] = None
    message: str


class CustomCityCreateRequest(BaseModel):
    country: str = Field(..., min_length=2, max_length=60, description="Country to add the city to")
    city: str = Field(..., min_length=2, max_length=120, description="City name or comma-separated city names")


class CustomCityResponse(BaseModel):
    country: str
    cities: List[str]
    added: List[str]
    message: str


# Resolve forward references for Pydantic v2
JobListResponse.model_rebuild()
CustomModuleCreateRequest.model_rebuild()
CustomModuleResponse.model_rebuild()
CustomLocationCreateRequest.model_rebuild()
CustomLocationResponse.model_rebuild()
CustomCityCreateRequest.model_rebuild()
CustomCityResponse.model_rebuild()

