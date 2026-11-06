
from pathlib import Path
import re
import time
import pandas as pd
from jobspy import scrape_jobs

# ======================== SETTINGS ========================
LOCATION_QUERIES = ["Noida, Uttar Pradesh, India", "Greater Noida, Uttar Pradesh, India", "Ghaziabad, Uttar Pradesh, India"]
SEARCH_TERMS = [
    "MERN Stack Developer Fresher",
    "Junior MERN Developer",
    "Full Stack Developer React Node.js Junior",
    "React Developer Fresher",
    "Node.js Developer Junior",
    "Full Stack Developer Intern React Node",
]
SITES = ["indeed", "linkedin", "naukri", "glassdoor", "google", "hellowork", "ziprecruiter"]
RESULTS_PER_SEARCH = 100
MAX_SEARCHES_PER_PLATFORM = 5
HOURS_OLD = 24  # last 30 days
INCLUDE_JOB_LINK = True
FILTER_EARLY_CAREER = True
OUTPUT_FILE = Path("MERN_Fresher_Jobs_Noida.csv")
# =========================================================

EARLY_CAREER_TERMS = re.compile(
    r"\b(fresher|freshers|entry[ -]?level|junior|jr\.?|graduate|trainee|intern(ship)?|associate|0\s*[-–to]+\s*2\s*years?|1\s*[-–to]+\s*2\s*years?)\b",
    re.I,
)
TECH_TERMS = re.compile(r"\b(mern|react(?:\.js|js)?|node(?:\.js|js)?|express(?:\.js|js)?|mongodb|full[ -]?stack)\b", re.I)
SENIOR_TERMS = re.compile(r"\b(senior|sr\.?|lead|principal|architect|engineering manager|team lead|5\+\s*years?|6\+\s*years?|7\+\s*years?|8\+\s*years?)\b", re.I)


def clean(value):
    if value is None or pd.isna(value):
        return ""
    return re.sub(r"\s+", " ", str(value)).strip()


def location_matches(value):
    loc = clean(value).casefold()
    if not loc:
        return False
    # Keep only the requested local job market; do not treat generic remote as Noida.
    return any(place in loc for place in ("noida", "greater noida", "ghaziabad"))


def is_relevant(row):
    title = clean(row.get("title", ""))
    desc = clean(row.get("description", ""))
    combined = f"{title} {desc}"
    if not TECH_TERMS.search(combined):
        return False
    if SENIOR_TERMS.search(title):
        return False
    if FILTER_EARLY_CAREER:
        # Keep entry-level roles, explicitly fresher-friendly listings, and internships.
        # If the listing has no seniority wording, retain it when the title is a junior/dev role.
        if EARLY_CAREER_TERMS.search(combined):
            return True
        if re.search(r"\b(mern|full[ -]?stack|react|node(?:\.js|js)?)\b", title, re.I):
            return not SENIOR_TERMS.search(combined[:500])
        return False
    return True


def main():
    collected = []
    seen = set()
    platform_calls = {site: 0 for site in SITES}

    print("Personal job search: MERN / React / Node.js early-career roles")
    print(f"Locations: {', '.join(LOCATION_QUERIES)}")
    print(f"Platforms: {', '.join(SITES)}")
    print(f"Job links: {'ON' if INCLUDE_JOB_LINK else 'OFF'}")

    for site in SITES:
        for term in SEARCH_TERMS:
            if platform_calls[site] >= MAX_SEARCHES_PER_PLATFORM:
                break
            # Rotate locations across search terms so every platform checks nearby areas.
            loc = LOCATION_QUERIES[platform_calls[site] % len(LOCATION_QUERIES)]
            platform_calls[site] += 1
            print(f"\n[{site}] {platform_calls[site]}/{MAX_SEARCHES_PER_PLATFORM}: {term!r} in {loc}")
            try:
                df = scrape_jobs(
                    site_name=site,
                    search_term=term,
                    location=loc,
                    results_wanted=RESULTS_PER_SEARCH,
                    hours_old=HOURS_OLD,
                    country_indeed="India",
                    fetch_description=True,
                    verbose=1,
                )
            except Exception as exc:
                print(f"  Search failed: {exc}")
                continue

            if df is None or df.empty:
                print("  No results returned.")
                continue

            added = 0
            for _, sr in df.iterrows():
                row = sr.to_dict()
                if not location_matches(row.get("location", "")):
                    continue
                if not is_relevant(row):
                    continue
                url = clean(row.get("job_url")) or clean(row.get("job_url_direct"))
                key = url.casefold() if url else "|".join([
                    clean(row.get("title")).casefold(),
                    clean(row.get("company")).casefold(),
                    clean(row.get("location")).casefold(),
                ])
                if key in seen:
                    continue
                seen.add(key)
                collected.append({
                    "job_title": clean(row.get("title")),
                    "company_name": clean(row.get("company")),
                    "company_location": clean(row.get("location")),
                    "city": clean(row.get("location")),
                    "date_posted": clean(row.get("date_posted")),
                    "job_type": clean(row.get("job_type")),
                    "is_remote": clean(row.get("is_remote")),
                    "salary": clean(row.get("min_amount")) + (" - " + clean(row.get("max_amount")) if clean(row.get("max_amount")) else "") if clean(row.get("min_amount")) else "Not disclosed",
                    "experience_range": clean(row.get("experience_range")) or clean(row.get("job_level")),
                    "skills": clean(row.get("skills")),
                    "description": clean(row.get("description")),
                    "site": site,
                    **({"job_link": url} if INCLUDE_JOB_LINK else {}),
                })
                added += 1
            print(f"  Kept {added} relevant local listings; total unique jobs: {len(collected)}")
            time.sleep(1)

    columns = [
        "job_title", "company_name", "company_location", "city", "date_posted",
        "job_type", "is_remote", "salary", "experience_range", "skills",
        "description", "site",
    ]
    if INCLUDE_JOB_LINK:
        columns.append("job_link")
    out = pd.DataFrame(collected, columns=columns)
    if not out.empty:
        out = out.sort_values(["date_posted", "company_name"], ascending=[False, True], na_position="last")
    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    out.to_csv(OUTPUT_FILE, index=False, encoding="utf-8-sig")
    print("\n================ SUMMARY ================")
    print(f"Saved {len(out)} unique jobs to: {OUTPUT_FILE.resolve()}")
    print("Platform calls: " + ", ".join(f"{site}={n}/{MAX_SEARCHES_PER_PLATFORM}" for site, n in platform_calls.items()))
    print("Note: source websites may rate-limit or return no results. Links are only included when returned by JobSpy.")


if __name__ == "__main__":
    main()
