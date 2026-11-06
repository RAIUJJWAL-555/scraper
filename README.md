<h1 align="center">
  <a href="https://github.com/speedyapply/JobSpy"><img src="https://github.com/user-attachments/assets/dcb90340-9469-4808-bc51-868e59a000e0" alt="JobSpy" width="320"></a>
</h1>

<p align="center">
  <a href="https://pypi.org/project/python-jobspy/"><img src="https://img.shields.io/pypi/v/python-jobspy" alt="PyPI version"></a>
  <a href="https://pypi.org/project/python-jobspy/"><img src="https://img.shields.io/pypi/pyversions/python-jobspy" alt="Python versions"></a>
  <a href="https://pepy.tech/projects/python-jobspy"><img src="https://static.pepy.tech/badge/python-jobspy/month" alt="Downloads per month"></a>
  <a href="https://github.com/speedyapply/JobSpy/actions/workflows/ci.yml"><img src="https://github.com/speedyapply/JobSpy/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://github.com/speedyapply/JobSpy/blob/main/LICENSE"><img src="https://img.shields.io/pypi/l/python-jobspy" alt="License: MIT"></a>
  <a href="https://discord.gg/v7WdHnrNcN"><img src="https://img.shields.io/discord/1227411661221269565?label=discord&logo=discord&logoColor=white" alt="Discord"></a>
</p>

**JobSpy** is a job scraping library that aggregates jobs from popular job boards with one tool:

- Scrapes job postings from **LinkedIn**, **Indeed**, **Glassdoor**, **ZipRecruiter**, **Bayt**, **Naukri**, **BDJobs** & **HelloWork** concurrently
- Aggregates the job postings in a dataframe
- Proxy support to bypass blocking

<p align="center">
  <a href="https://github.com/speedyapply/JobSpy"><img src="https://github.com/cullenwatson/JobSpy/assets/78247585/ec7ef355-05f6-4fd3-8161-a817e31c5c57" alt="JobSpy demo"></a>
</p>

### Installation

```
pip install -U python-jobspy
```

_Python version >= [3.10](https://www.python.org/downloads/release/python-3100/) required_

### Usage

```python
import csv
from jobspy import scrape_jobs

jobs = scrape_jobs(
    site_name=["indeed", "linkedin", "zip_recruiter", "glassdoor"], # "bayt", "naukri", "bdjobs", "hellowork"
    search_term="software engineer",
    location="San Francisco, CA",
    results_wanted=20,
    hours_old=72,
    country_indeed='USA',
    
    # fetch_description=True # for boards whose search results don't include the description (slower)
    # proxies=["208.195.175.46:65095", "208.195.175.45:65095", "localhost"],
)
print(f"Found {len(jobs)} jobs")
print(jobs.head())
jobs.to_csv("jobs.csv", quoting=csv.QUOTE_NONNUMERIC, escapechar="\\", index=False) # to_excel
```

### Output

```
SITE           TITLE                             COMPANY           CITY          STATE  JOB_TYPE  INTERVAL  MIN_AMOUNT  MAX_AMOUNT  JOB_URL                                            DESCRIPTION
indeed         Software Engineer                 AMERICAN SYSTEMS  Arlington     VA     None      yearly    200000      150000      https://www.indeed.com/viewjob?jk=5e409e577046...  THIS POSITION COMES WITH A 10K SIGNING BONUS!...
indeed         Senior Software Engineer          TherapyNotes.com  Philadelphia  PA     fulltime  yearly    135000      110000      https://www.indeed.com/viewjob?jk=da39574a40cb...  About Us TherapyNotes is the national leader i...
linkedin       Software Engineer - Early Career  Lockheed Martin   Sunnyvale     CA     fulltime  yearly    None        None        https://www.linkedin.com/jobs/view/3693012711      Description:By bringing together people that u...
linkedin       Full-Stack Software Engineer      Rain              New York      NY     fulltime  yearly    None        None        https://www.linkedin.com/jobs/view/3696158877      Rain’s mission is to create the fastest and ea...
zip_recruiter Software Engineer - New Grad       ZipRecruiter      Santa Monica  CA     fulltime  yearly    130000      150000      https://www.ziprecruiter.com/jobs/ziprecruiter...  We offer a hybrid work environment. Most US-ba...
zip_recruiter Software Developer                 TEKsystems        Phoenix       AZ     fulltime  hourly    65          75          https://www.ziprecruiter.com/jobs/teksystems-0...  Top Skills' Details• 6 years of Java developme...

```

### Parameters for `scrape_jobs()`

```plaintext
Optional
├── site_name (list|str): 
|    linkedin, zip_recruiter, indeed, glassdoor, google, bayt, bdjobs, naukri, hellowork
|    (default is all)
│
├── search_term (str)
|
├── google_search_term (str)
|     search term for google jobs. This is the only param for filtering google jobs.
│
├── location (str)
│
├── distance (int): 
|    in miles, default 50
│
├── job_type (str): 
|    fulltime, parttime, internship, contract
│
├── proxies (list): 
|    in format ['user:pass@host:port', 'localhost']
|    each job board scraper will round robin through the proxies
|    socks proxies on LinkedIn, Indeed and BDJobs need pip install "requests[socks]"
|
├── is_remote (bool)
│
├── results_wanted (int): 
|    number of job results to retrieve for each site specified in 'site_name'
│
├── easy_apply (bool): 
|    filters for jobs that are hosted on the job board site
|
├── user_agent (str): 
|    override the default user agent which may be outdated
│
├── description_format (str): 
|    markdown, html (Format type of the job descriptions. Default is markdown.)
│
├── offset (int): 
|    starts the search from an offset (e.g. 25 will start the search from the 25th result)
│
├── hours_old (int): 
|    filters jobs by the number of hours since the job was posted 
|    (Glassdoor filters by whole days, so it rounds up to the next day.)
│
├── verbose (int) {0, 1, 2}: 
|    Controls the verbosity of the runtime printouts 
|    (0 prints only errors, 1 is errors+warnings, 2 is all logs. Default is 1.)

├── fetch_description (bool): 
|    for boards whose search results don't include the job description: fetches each job's
|    page for the description and other details (e.g. job type). Without it these are empty
|    for those boards. Adds one request per job, so use proxies for larger searches
│
├── linkedin_fetch_description (bool): 
|    deprecated, use fetch_description (still works; removed in 2.0)
│
├── linkedin_company_ids (list[int]): 
|    searches for linkedin jobs with specific company ids
|
├── country_indeed (str): 
|    filters the country on Indeed & Glassdoor (see below for correct spelling)
|
├── enforce_annual_salary (bool): 
|    converts wages to annual salary
|
├── ca_cert (str)
|    path to CA Certificate file for proxies
```

## Supported Countries for Job Searching

### **LinkedIn**

LinkedIn searches globally & uses only the `location` parameter. 

### **ZipRecruiter**

ZipRecruiter searches for jobs in **US/Canada** & uses only the `location` parameter.

### **Indeed / Glassdoor**

Indeed & Glassdoor supports most countries, but the `country_indeed` parameter is required. Additionally, use the `location`
parameter to narrow down the location, e.g. city & state if necessary. 

You can specify the following countries when searching on Indeed (use the exact name, * indicates support for Glassdoor):

|                      |              |            |                |
|----------------------|--------------|------------|----------------|
| Argentina*           | Australia*   | Austria*   | Bahrain        |
| Belgium*             | Brazil*      | Canada*    | Chile          |
| China                | Colombia     | Costa Rica | Czech Republic |
| Denmark              | Ecuador      | Egypt      | Finland        |
| France*              | Germany*     | Greece     | Hong Kong*     |
| Hungary              | India*       | Indonesia  | Ireland*       |
| Israel               | Italy*       | Japan      | Kuwait         |
| Luxembourg           | Malaysia*    | Mexico*    | Morocco        |
| Netherlands*         | New Zealand* | Nigeria    | Norway         |
| Oman                 | Pakistan     | Panama     | Peru           |
| Philippines          | Poland       | Portugal   | Qatar          |
| Romania              | Saudi Arabia | Singapore* | South Africa   |
| South Korea          | Spain*       | Sweden     | Switzerland*   |
| Taiwan               | Thailand     | Turkey     | Ukraine        |
| United Arab Emirates | UK*          | USA*       | Uruguay        |
| Venezuela            | Vietnam*     |            |                |

### **Bayt**

Bayt searches all countries unless `location` names one it covers, e.g. `"Dubai, UAE"` or `"Saudi Arabia"`.

### **BDJobs**

BDJobs searches Bangladesh. `location` takes a division or district, e.g. `"Dhaka"` or `"Chattogram Division"`.

### **Naukri**

Naukri searches India. `location` takes a city, e.g. `"Pune"`.

### **HelloWork**

HelloWork searches France. `location` takes a French city, postcode or region, e.g. `"Lyon"`. Most jobs are posted in French, so French search terms find more.


## Notes
* Indeed is the best scraper currently with no rate limiting.  
* Indeed's `date_posted` is the day a job was added to Indeed, the same date `hours_old` filters on.  
* Most job board endpoints are capped at around 1000 jobs on a given search.  
* LinkedIn rate limits bursts of requests with a 429, which clears within about a minute. Use proxies for larger searches.
* Glassdoor rate limits above about 2 requests a second.

## Frequently Asked Questions

**Q: Why is Indeed giving unrelated roles?**  
**A:** Indeed searches the description too.

- use - to remove words
- "" for exact match

Example of a good Indeed query

```py
search_term='"engineering intern" software summer (java OR python OR c++) 2025 -tax -marketing'
```

This searches the description/title and must include software, summer, 2025, one of the languages, engineering intern exactly, no tax, no marketing.

---

**Q: No results when using "google"?**  
**A:** Google Jobs is currently unavailable.

---

**Q: Received a response code 429?**  
**A:** This indicates that you have been blocked by the job board site for sending too many requests. All of the job board sites are aggressive with blocking. We recommend:

- Wait some time between scrapes (site-dependent).
- Try using the proxies param to change your IP address.

---

### JobPost Schema

```plaintext
JobPost
├── id
├── site
├── job_url
├── job_url_direct
├── title
├── company
├── location
├── date_posted
├── job_type: fulltime, parttime, internship, contract, temporary, ...
├── salary_source: direct_data, description (parsed from posting)
├── interval: yearly, monthly, weekly, daily, hourly
├── min_amount
├── max_amount
├── currency
├── is_remote
├── job_level
├── job_function
├── listing_type
├── emails
├── description
├── company_industry
├── company_url
├── company_logo
├── company_url_direct
├── company_addresses
├── company_num_employees
├── company_revenue
├── company_description
├── skills
├── experience_range
├── company_rating
├── company_reviews_count
├── vacancy_count
└── work_from_home_type
```

A column is empty when the job board doesn't provide it.

---

## FastAPI Backend for JobSpy Scraper

A robust, concurrent-safe FastAPI backend wraps the Python scraper with asynchronous background execution, thread-isolated logging, bounded worker limits, and CSV export management.

### 1. Python Environment Setup & Dependency Installation

Ensure Python >= 3.10 is installed.

```bash
# Optional: create and activate a virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install backend dependencies
pip install -r backend/requirements.txt
```

### 2. Environment Configuration

Copy the example environment configuration:

```bash
cp backend/.env.example backend/.env
```

Available environment variables:
| Variable | Default | Description |
|---|---|---|
| `PROJECT_NAME` | `JobSpy Scraper API` | Application title |
| `VERSION` | `1.0.0` | API version |
| `SCRAPER_OUTPUT_DIR` | `outputs` | Server directory where exported CSV files are stored |
| `ALLOWED_ORIGINS` | `http://localhost:3000,http://localhost:5173,http://localhost:5174` | Comma-separated list of allowed CORS frontend origins |
| `MAX_CONCURRENT_SCRAPES` | `2` | Bounded ThreadPool worker count |
| `MAX_QUEUED_SCRAPES` | `10` | Maximum queued tasks allowed before returning HTTP 429 |
| `DEFAULT_JOBS_PER_MODULE` | `100` | Default job target count per category |
| `DEFAULT_HOURS_OLD` | `24` | Default lookback window in hours |
| `DEFAULT_MAX_SEARCHES_PER_PLATFORM` | `5` | Platform call budget per category |

### 3. Running the FastAPI Server

Launch the development server with Uvicorn:

```bash
uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload
```

Interactive OpenAPI documentation is available at:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

### 4. API Endpoints & Usage Examples

#### Check Health
```bash
curl -X GET http://localhost:8000/health
```
Response:
```json
{
  "status": "healthy",
  "scraper_available": true,
  "version": "1.0.0",
  "supported_modules": ["SAP FICO", "SAP MM", ...],
  "supported_countries": ["australia", "canada", "india", ...],
  "active_scrapes": 0,
  "queued_scrapes": 0
}
```

#### Enqueue a Scrape Task
```bash
curl -X POST http://localhost:8000/api/scrapes \
  -H "Content-Type: application/json" \
  -d '{
    "categories": ["SAP FICO"],
    "location": "India",
    "jobs_per_category": 20,
    "hours_old": 24,
    "sites": ["linkedin", "indeed"],
    "max_searches_per_platform": 5,
    "include_job_link": true
  }'
```
Response (`202 Accepted`):
```json
{
  "scrape_id": "c8d0e53a-692b-426b-a25e-04f86f874c77",
  "status": "queued",
  "message": "Scrape task created and queued for background execution.",
  "created_at": "2026-10-22T12:00:00Z"
}
```

#### Poll Scrape Status & Results
```bash
curl -X GET http://localhost:8000/api/scrapes/c8d0e53a-692b-426b-a25e-04f86f874c77
```
Response:
```json
{
  "scrape_id": "c8d0e53a-692b-426b-a25e-04f86f874c77",
  "status": "completed",
  "created_at": "2026-10-22T12:00:00Z",
  "started_at": "2026-10-22T12:00:01Z",
  "completed_at": "2026-10-22T12:05:30Z",
  "categories": ["SAP FICO"],
  "location": "India",
  "jobs_per_category": 20,
  "total_jobs": 20,
  "module_counts": {"SAP FICO": 20},
  "error": null,
  "warnings": [],
  "output_file": "scrape_c8d0e53a-692b-426b-a25e-04f86f874c77.csv",
  "progress_info": "Scraping completed successfully. Collected 20 total jobs."
}
```

#### Stream Isolated Per-Job Logs
```bash
curl -X GET "http://localhost:8000/api/scrapes/c8d0e53a-692b-426b-a25e-04f86f874c77/logs?limit=50"
```

#### Download Export CSV
```bash
curl -O -J http://localhost:8000/api/scrapes/c8d0e53a-692b-426b-a25e-04f86f874c77/export
```
- Schema: 24 standard columns, or 25 columns when `include_job_link=true`.
- Path traversal protection ensures only files within the configured `SCRAPER_OUTPUT_DIR` can be retrieved.

#### Request Safe Stop
```bash
curl -X POST http://localhost:8000/api/scrapes/c8d0e53a-692b-426b-a25e-04f86f874c77/stop
```

### 5. Output CSV Location
Output files are uniquely named (`scrape_{scrape_id}.csv`) and saved server-side inside the directory defined by `SCRAPER_OUTPUT_DIR` (by default, `backend/outputs/`). Server file paths are never exposed in API responses.

### 6. Known Limitations of Stopping Long-Running Scrapes
- The underlying Python `JobSpy` scraping calls use synchronous blocking HTTP/TLS sockets.
- In Python, blocking network calls inside thread pool workers cannot be forcefully interrupted without risking interpreter corruption.
- When `POST /api/scrapes/{scrape_id}/stop` is invoked for a running job:
  - If the job is still queued, it is cancelled immediately and marked `stopped`.
  - If the job is actively running, the status transitions to `stopping`, and cancellation is recorded. The worker completes or exits after its current search batch and transitions to `stopped` without saving further results.
  - The API reports this honest state (`stopping`) rather than falsely claiming the blocking network thread halted immediately.

### 7. Running Tests

```bash
# Run existing 20 scraper integration tests
python3 -m unittest discover tests

# Run new FastAPI backend test suite (19 unit tests)
python3 -m pytest backend/tests/test_api.py -v
```

