"""backend/app/config.py
=====================
Configuration management for the JobSpy Scraper backend.
Loads settings from environment variables and optional .env file.
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import List

from dotenv import load_dotenv

# Base paths
APP_DIR = Path(__file__).resolve().parent
BACKEND_DIR = APP_DIR.parent
PROJECT_ROOT = BACKEND_DIR.parent

# Load .env file from backend directory or project root if present
load_dotenv(BACKEND_DIR / ".env")
load_dotenv(PROJECT_ROOT / ".env")


class Settings:
    PROJECT_NAME: str = os.getenv("PROJECT_NAME", "JobSpy Scraper API")
    VERSION: str = os.getenv("VERSION", "1.0.0")
    API_PREFIX: str = os.getenv("API_PREFIX", "/api")
    API_HOST: str = os.getenv("API_HOST", "127.0.0.1")
    API_PORT: int = int(os.getenv("API_PORT", "8000"))

    # Directory for output CSV files (server-side only)
    _raw_output_dir = os.getenv("SCRAPER_OUTPUT_DIR", "outputs")
    OUTPUT_DIR: Path = (
        Path(_raw_output_dir)
        if Path(_raw_output_dir).is_absolute()
        else (BACKEND_DIR / _raw_output_dir).resolve()
    )

    # CORS Allowed Origins
    _raw_origins = os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:3000,http://localhost:5173,http://localhost:5174,http://127.0.0.1:3000,http://127.0.0.1:5173",
    )
    ALLOWED_ORIGINS: List[str] = [
        origin.strip()
        for origin in _raw_origins.split(",")
        if origin.strip()
    ]

    # Concurrency and Rate Limits
    MAX_CONCURRENT_SCRAPES: int = int(os.getenv("MAX_CONCURRENT_SCRAPES", "2"))
    MAX_QUEUED_SCRAPES: int = int(os.getenv("MAX_QUEUED_SCRAPES", "10"))

    # Default Scraper Tuning
    DEFAULT_JOBS_PER_MODULE: int = int(os.getenv("DEFAULT_JOBS_PER_MODULE", "100"))
    DEFAULT_HOURS_OLD: int = int(os.getenv("DEFAULT_HOURS_OLD", "24"))
    DEFAULT_MAX_SEARCHES_PER_PLATFORM: int = int(os.getenv("DEFAULT_MAX_SEARCHES_PER_PLATFORM", "5"))

    def __init__(self):
        # Ensure output directory exists
        self.OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


settings = Settings()
