"""scraper_wrapper.py
====================
A thin, concurrency-safe wrapper around the original JobSpy scraper module.

Design goals
------------
* Importing this module (or the original scraper) never starts scraping.
* Every run is fully isolated: all configuration is passed explicitly so that
  concurrent requests from a FastAPI background worker / ThreadPoolExecutor
  cannot share or mutate each other's settings.
* Output files are written to the path supplied by the caller; two concurrent
  runs with different ``output_file`` paths will never overwrite each other.
* Errors propagate as exceptions rather than being silently swallowed.
"""

from __future__ import annotations

import random
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Callable, Dict, List, Optional

import pandas as pd


from jobspy_skills_based_module_filter_country_strict_fixed import (
    MIXED_MODULES,
    COUNTRY_IT_CITIES,
    TEMPLATE_HEADERS,
    EXPERIENCE_BUCKETS,
    build_search_locations,
    job_is_in_target_country,
    normalize_module_name,
    module_rule,
    is_module_relevant,
    scrape_for_modules,
    job_unique_key,
    text,
    value,
    clean_description,
    extract_skills,
    build_jd_rd,
    salary,
    get_vacancy,
    normalize_experience,
    replace_experience_in_description,
    excel_safe,
    normalize_location,
    INDIAN_STATE_MAP,
    STATE_ONLY_NAMES,
    MODULE_RULES,
    add_custom_module as _add_mod_base,
)

try:
    from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE  # type: ignore
except ImportError:
    import re as _re
    ILLEGAL_CHARACTERS_RE = _re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f]")

# ---------------------------------------------------------------------------
# Public constants for the API layer
# ---------------------------------------------------------------------------
SUPPORTED_MODULES: List[str] = list(MIXED_MODULES)
SUPPORTED_COUNTRIES: List[str] = sorted(
    {k for k in COUNTRY_IT_CITIES if k not in ("uae", "uk", "malaysiag")}
)
DEFAULT_SITES: List[str] = [
    "indeed", "linkedin", "naukri", "glassdoor",
    "google", "hellowork", "ziprecruiter",
]
BASE_TEMPLATE_HEADERS: List[str] = list(TEMPLATE_HEADERS)


def add_custom_module(name: str, keywords: Optional[List[str]] = None) -> str:
    """Register a custom job role / category for scraping and validation."""
    import re
    clean = _add_mod_base(name)
    existing_case = {m.casefold(): m for m in SUPPORTED_MODULES}
    canonical = existing_case.get(clean.casefold(), clean)
    if clean.casefold() not in existing_case:
        SUPPORTED_MODULES.append(clean)

    if keywords:
        clean_kw = [k.strip() for k in keywords if k and k.strip()]
        if clean_kw:
            words = [w for w in re.split(r"\s+", canonical) if w]
            include_patterns = [r"\b" + re.escape(canonical) + r"\b"] + [r"\b" + re.escape(k) + r"\b" for k in clean_kw]
            search_terms = [canonical] + [f"{canonical} {k}" for k in clean_kw[:3]] + clean_kw[:3]
            norm_name = normalize_module_name(canonical)
            MODULE_RULES[norm_name] = {
                "search_terms": list(dict.fromkeys(search_terms)),
                "include": include_patterns,
                "skills": list(dict.fromkeys([canonical] + clean_kw + words)),
                "other_module": None,
            }
    return canonical


def add_custom_location(name: str) -> str:
    """Register a custom country or city location for scraping and validation."""
    clean = name.strip()
    if not clean:
        raise ValueError("Location name cannot be empty.")
    clean_lower = clean.lower()
    existing_case = {c.casefold(): c for c in SUPPORTED_COUNTRIES}
    if clean_lower in existing_case:
        return existing_case[clean_lower]
    SUPPORTED_COUNTRIES.append(clean_lower)
    if clean_lower not in COUNTRY_IT_CITIES:
        COUNTRY_IT_CITIES[clean_lower] = [clean.title()]
    return clean_lower


def add_custom_city(country: str, city: str) -> Dict[str, Any]:
    """Register a custom city or comma-separated cities for a country."""
    clean_country = country.strip().lower()
    if not clean_country:
        raise ValueError("Country name cannot be empty.")
    clean_city = city.strip()
    if not clean_city:
        raise ValueError("City name cannot be empty.")

    if clean_country not in [c.lower() for c in SUPPORTED_COUNTRIES]:
        add_custom_location(clean_country)

    existing_cities = COUNTRY_IT_CITIES.setdefault(clean_country, [])
    cities_to_add = [c.strip().title() for c in clean_city.split(",") if c.strip()]
    added = []
    for c in cities_to_add:
        if c.casefold() not in {x.casefold() for x in existing_cities}:
            existing_cities.insert(0, c)
            added.append(c)

    return {
        "country": clean_country,
        "cities": existing_cities,
        "added": added,
    }


def remove_custom_city(country: str, city: str) -> List[str]:
    """Remove a custom city from a country's configured cities."""
    clean_country = country.strip().lower()
    clean_city = city.strip().casefold()
    if clean_country in COUNTRY_IT_CITIES:
        COUNTRY_IT_CITIES[clean_country] = [
            c for c in COUNTRY_IT_CITIES[clean_country] if c.casefold() != clean_city
        ]
    return COUNTRY_IT_CITIES.get(clean_country, [])



@dataclass
class ScrapeResult:
    """Returned by run_scraper() on success."""
    total_jobs: int
    output_path: Path
    module_counts: Dict[str, int]
    headers: List[str]
    modules_requested: List[str]
    location: str


def format_and_save_records(
    collected_jobs: List[Dict],
    *,
    modules: List[str],
    location: str,
    output_file: Path,
    include_job_link: bool = False,
    sap_title_only: bool = False,
    random_seed: Optional[int] = None,
) -> List[Dict]:
    """Format raw collected job dictionaries into output template records and persist to CSV."""
    output_headers: List[str] = list(BASE_TEMPLATE_HEADERS)
    if include_job_link and "job_link" not in output_headers:
        output_headers.append("job_link")

    output_file = Path(output_file)
    output_file.parent.mkdir(parents=True, exist_ok=True)

    if not collected_jobs:
        df = pd.DataFrame(columns=output_headers)
        df.to_csv(output_file, index=False, encoding="utf-8-sig")
        return []

    jobs_df = pd.DataFrame(collected_jobs).reset_index(drop=True)

    # ---- Optional SAP title filter ----------------------------------------
    if sap_title_only:
        title_col = (
            jobs_df["title"] if "title" in jobs_df.columns
            else pd.Series("", index=jobs_df.index)
        )
        jobs_df = jobs_df[
            title_col.fillna("").astype(str).str.contains(r"\bSAP\b", case=False, regex=True)
        ].copy()
        if jobs_df.empty:
            df = pd.DataFrame(columns=output_headers)
            df.to_csv(output_file, index=False, encoding="utf-8-sig")
            return []

    # ---- Synthetic experience labels (isolated RNG per run) ---------------
    rng = random.Random(random_seed)
    jobs_df = jobs_df.copy()
    jobs_df["_normalized_experience"] = [
        rng.choice(EXPERIENCE_BUCKETS) for _ in range(len(jobs_df))
    ]

    # ---- Build output records ---------------------------------------------
    today = datetime.now().strftime("%d/%m/%Y")
    fallback_module = modules[0] if modules else "Unknown"
    records = []

    for index, (_, job) in enumerate(jobs_df.iterrows(), start=1):
        title = text(value(job, "title"))
        company = text(value(job, "company"))
        raw_location = text(value(job, "location"))
        job_location = normalize_location(raw_location, country=location)
        description = clean_description(value(job, "description"))
        experience = text(value(job, "_normalized_experience"))
        education = text(value(job, "education"))

        description, _ = replace_experience_in_description(description, experience)

        job_module = text(value(job, "_module_assigned")) or fallback_module
        skills = extract_skills(
            title=title, description=description,
            module=job_module, existing_skills=value(job, "skills"),
        )
        salary_value = salary(job)
        vacancy = get_vacancy(job)

        jd, rd = build_jd_rd(
            description=description, title=title, company=company,
            module=job_module, location=job_location, skills=skills,
            experience="", salary_value=salary_value,
            education=education, availability="Full time",
        )
        jd, _ = replace_experience_in_description(jd, experience)
        rd, _ = replace_experience_in_description(rd, experience)
        jd = clean_description(jd)
        rd = clean_description(rd)

        first_part = job_location.split(",")[0].strip() if job_location else ""
        city_name = "" if first_part in STATE_ONLY_NAMES else first_part

        record: Dict = {
            "id": text(value(job, "id")) or index,
            "job_title": title,
            "category": 0, "sub": 0, "type": "", "company_logo": "",
            "company_name": company,
            "exp": experience,
            "salary": salary_value or "Not disclosed",
            "vacancy": vacancy or 1,
            "availabilty": "Full time",
            "skills": skills,
            "j_discriptin": jd,
            "r_discriptin": rd,
            "email": text(value(job, "emails")),
            "mobile": "",
            "company_location": job_location,
            "city": city_name,
            "added_on": today,
            "module": job_module,
            "postBy": "", "status": 1, "main_status": 1,
            "education": education,
        }
        if include_job_link:
            record["job_link"] = text(value(job, "job_url", "job_url_direct"))

        record = {
            k: ILLEGAL_CHARACTERS_RE.sub("", v) if isinstance(v, str) else v
            for k, v in record.items()
        }
        records.append(record)

    # ---- Write CSV --------------------------------------------------------
    df = pd.DataFrame(records, columns=output_headers)
    df.to_csv(output_file, index=False, encoding="utf-8-sig")
    return records


def run_scraper(
    *,
    modules: List[str],
    location: str,
    jobs_per_module: int = 100,
    sites: Optional[List[str]] = None,
    hours_old: int = 24,
    max_searches_per_platform: int = 5,
    include_job_link: bool = False,
    sap_title_only: bool = False,
    output_file: Optional[Path] = None,
    random_seed: Optional[int] = None,
    is_cancelled: Optional[Callable[[], bool]] = None,
    on_progress: Optional[Callable[[int, Dict[str, int], List[Dict]], None]] = None,
) -> ScrapeResult:
    """Scrape jobs and write a CSV. All configuration is explicit.

    Parameters
    ----------
    modules        : list of category/module names to scrape
    location       : target country (must be a key in COUNTRY_IT_CITIES)
    jobs_per_module: max jobs per module
    sites          : platforms to query (defaults to DEFAULT_SITES)
    hours_old      : freshness window in hours
    max_searches_per_platform: per-module per-platform call cap
    include_job_link: append job_link column when True
    sap_title_only : retain only jobs whose title contains SAP
    output_file    : destination CSV path (auto-generated if None)
    random_seed    : RNG seed for synthetic experience labels
    is_cancelled   : optional callback returning True to halt early
    on_progress    : optional callback invoked when jobs are collected

    Raises
    ------
    ValueError  – bad inputs
    RuntimeError – no jobs found (unless stopped early by user)
    """
    if not modules:
        raise ValueError("modules list must not be empty.")

    supported_keys = {k.casefold() for k in COUNTRY_IT_CITIES}
    if location.strip().casefold() not in supported_keys:
        raise ValueError(
            f"Unsupported location: {location!r}. "
            f"Supported: {', '.join(sorted(COUNTRY_IT_CITIES))}."
        )

    _sites = list(sites) if sites else list(DEFAULT_SITES)
    if output_file is None:
        ts = datetime.now().strftime("%Y%m%d_%H%M%S")
        output_file = Path(f"jobs_{ts}.csv")
    output_file = Path(output_file)

    output_headers: List[str] = list(BASE_TEMPLATE_HEADERS)
    if include_job_link and "job_link" not in output_headers:
        output_headers.append("job_link")

    # Initial empty CSV so the file always exists even before first batch
    format_and_save_records(
        [],
        modules=modules,
        location=location,
        output_file=output_file,
        include_job_link=include_job_link,
        sap_title_only=sap_title_only,
        random_seed=random_seed,
    )

    def _internal_progress(total_count: int, counts_dict: Dict[str, int], current_collected: List[Dict]):
        # Save records incrementally to CSV so file on disk is always complete and live
        try:
            format_and_save_records(
                current_collected,
                modules=modules,
                location=location,
                output_file=output_file,
                include_job_link=include_job_link,
                sap_title_only=sap_title_only,
                random_seed=random_seed,
            )
        except Exception as save_err:
            print(f"Incremental CSV save warning: {save_err}")

        if on_progress:
            try:
                on_progress(total_count, counts_dict, current_collected)
            except Exception as prog_err:
                print(f"on_progress callback warning: {prog_err}")

    # ---- Scrape -----------------------------------------------------------
    collected_jobs, module_counts_raw = scrape_for_modules(
        module_names=list(modules),
        per_module_target=jobs_per_module,
        location=location,
        sites=_sites,
        hours_old=hours_old,
        max_searches_per_platform=max_searches_per_platform,
        is_cancelled=is_cancelled,
        on_progress=_internal_progress,
    )

    was_cancelled = bool(is_cancelled and is_cancelled())

    if not collected_jobs:
        if was_cancelled:
            records = []
        else:
            raise RuntimeError(
                "No jobs found after all configured search batches. "
                "Try broadening modules, location, or hours_old."
            )
    else:
        records = format_and_save_records(
            collected_jobs,
            modules=modules,
            location=location,
            output_file=output_file,
            include_job_link=include_job_link,
            sap_title_only=sap_title_only,
            random_seed=random_seed,
        )
        if sap_title_only and not records and not was_cancelled:
            raise RuntimeError(
                "No jobs remain after SAP title filter. "
                "Set sap_title_only=False or broaden the search."
            )

    module_counts: Dict[str, int] = {
        normalize_module_name(m): module_counts_raw.get(normalize_module_name(m), 0)
        for m in modules
    }

    return ScrapeResult(
        total_jobs=len(records),
        output_path=output_file.resolve(),
        module_counts=module_counts,
        headers=output_headers,
        modules_requested=list(modules),
        location=location,
    )