import re
from pathlib import Path
from datetime import datetime

from jobspy import scrape_jobs
from openpyxl import load_workbook
from openpyxl.styles import Alignment, Font, PatternFill


# =========================================================
# SETTINGS — change these two values for each search
# =========================================================
MODULE = "SAP FICO"
LOCATION = "Singapore"

TEMPLATE_FILE = Path("SAP_HCM_Accumulated_Jobs (1).xlsx")
OUTPUT_FILE = Path(
    f"{MODULE.replace(' ', '_')}_{LOCATION.replace(' ', '_')}.xlsx"
)

SITES = ["indeed", "linkedin"]
RESULTS_WANTED = 100
HOURS_OLD = 720


# =========================================================
# SAP SKILL KEYWORDS
# =========================================================
SAP_SKILL_KEYWORDS = [
    "SAP S/4HANA", "SAP ECC", "SAP EWM", "SAP WM",
    "SAP FICO", "SAP FI", "SAP CO", "SAP MM", "SAP SD",
    "SAP ABAP", "SAP Basis", "SAP HCM", "SAP SuccessFactors",
    "SAP PP", "SAP TM", "SAP Ariba", "SAP BTP", "SAP Fiori",
    "SAP BW", "SAP HANA", "IDoc", "BAPI", "RFC", "OData",
    "CDS Views", "Debugging", "Data Migration", "LSMW",
    "Warehouse Management", "Inventory Management",
    "Handling Units", "Putaway", "Picking", "Procurement",
    "Purchase Orders", "General Ledger", "Accounts Payable",
    "Accounts Receivable", "Asset Accounting",
    "Cost Center Accounting", "Product Costing",
    "Profitability Analysis", "Configuration", "Customizing",
    "Integration Testing", "UAT", "SQL", "Java", "Python",
    "Project Management", "Requirements Gathering",
    "Business Process Analysis", "Functional Specifications",
]


# =========================================================
# GENERAL HELPERS
# =========================================================
def text(value):
    if value is None:
        return ""
    try:
        if value != value:  # NaN
            return ""
    except (TypeError, ValueError):
        pass
    return str(value).strip()


def value(row, *keys):
    """Return the first non-empty value for any listed source column."""
    for key in keys:
        try:
            result = row.get(key)
            if result is not None and text(result).lower() not in ("", "nan", "none"):
                return result
        except (AttributeError, TypeError):
            continue
    return ""


def clean_description(description):
    result = text(description)
    result = result.replace("**", "").replace("__", "")
    result = re.sub(r"(?<!\w)\*(?!\s)", "", result)
    result = re.sub(r"(?<!\w)_(?!\s)", "", result)
    return result.strip()


def normalize_header(header):
    """Map different spellings/capitalizations to the script's field names."""
    key = re.sub(r"[^a-z0-9]", "", text(header).lower())
    aliases = {
        "availability": "availabilty",
        "availabilty": "availabilty",
        "vacancies": "vacancy",
        "vacancycount": "vacancy",
        "numberofvacancies": "vacancy",
        "jobtype": "type",
        "employmenttype": "availabilty",
        "jobtitle": "job_title",
        "companyname": "company_name",
        "company": "company_name",
        "jobdescription": "j_discriptin",
        "jd": "j_discriptin",
        "recruitmentdescription": "r_discriptin",
        "requirementsdescription": "r_discriptin",
        "rd": "r_discriptin",
        "experience": "exp",
        "experienceyears": "exp",
        "location": "company_location",
        "joblocation": "company_location",
        "dateadded": "added_on",
        "postedon": "added_on",
        "sapmodule": "module",
    }
    return aliases.get(key, key)


def extract_skills(title, description, module, existing_skills=""):
    source = " ".join([
        text(title), text(description), text(existing_skills)
    ])
    found = []
    for skill in SAP_SKILL_KEYWORDS:
        pattern = r"(?<!\w)" + re.escape(skill) + r"(?!\w)"
        if re.search(pattern, source, re.IGNORECASE):
            found.append(skill)
    return ", ".join(found) if found else text(module)


# =========================================================
# SALARY
# =========================================================
def salary(row):
    """Use structured salary data first, then salary details in the description."""
    low = value(row, "min_amount")
    high = value(row, "max_amount")
    currency = text(value(row, "currency"))
    interval = text(value(row, "interval"))

    try:
        if low != "" or high != "":
            if low != "" and high != "":
                amount = f"{float(low):g} - {float(high):g}"
            elif low != "":
                amount = f"{float(low):g}+"
            else:
                amount = f"Up to {float(high):g}"

            result = f"{currency} {amount}".strip()
            if interval:
                result += f" per {interval}"
            return result
    except (ValueError, TypeError):
        pass

    description = clean_description(value(row, "description"))
    patterns = [
        r"(?i)(?:salary|compensation|remuneration|pay|package)"
        r"\s*(?:range|of|is|:|-)?\s*"
        r"((?:SGD|S\$|USD|SAR|AED|EUR|GBP|\$)\s*[\d,]+"
        r"(?:\s*(?:-|to)\s*(?:SGD|S\$|USD|SAR|AED|EUR|GBP|\$)?\s*[\d,]+)?"
        r"(?:\s*(?:per annum|per year|annually|monthly|per month|per hour))?)",
        r"(?i)((?:SGD|S\$|USD|SAR|AED|EUR|GBP|\$)\s*[\d,]+"
        r"(?:\s*(?:-|to)\s*(?:SGD|S\$|USD|SAR|AED|EUR|GBP|\$)?\s*[\d,]+)?"
        r"(?:\s*(?:per annum|per year|annually|monthly|per month|per hour))?)",
    ]
    for pattern in patterns:
        match = re.search(pattern, description)
        if match:
            return match.group(1).strip()

    return "Not disclosed"


# =========================================================
# VACANCY AND AVAILABILITY
# =========================================================
def get_vacancy(row):
    raw = value(row, "vacancy_count", "vacancy", "number_of_vacancies")
    try:
        number = int(float(raw))
        if number > 0:
            return number
    except (ValueError, TypeError):
        pass

    description = clean_description(value(row, "description"))
    patterns = [
        r"(?i)\b(\d+)\s*(?:openings?|vacancies|positions|roles)\b",
        r"(?i)\b(?:openings?|vacancies|positions)\s*(?:available)?\s*[:\-]?\s*(\d+)\b",
    ]
    for pattern in patterns:
        match = re.search(pattern, description)
        if match:
            number = int(match.group(1))
            if number > 0:
                return number

    # User-requested fallback when the listing does not state a count.
    return 1


def get_availability(row):
    raw = value(row, "job_type", "employment_type", "type")
    if isinstance(raw, (list, tuple, set)):
        raw = " ".join(map(str, raw))
    raw = text(raw).lower()

    def normalize_type(candidate):
        candidate = text(candidate).lower()
        if "intern" in candidate:
            return "Internship"
        if "part" in candidate:
            return "Part time"
        if "contract" in candidate or "temporary" in candidate or "fixed term" in candidate:
            return "Contract"
        if "full" in candidate or "permanent" in candidate:
            return "Full time"
        return ""

    result = normalize_type(raw)
    if result:
        return result

    description = clean_description(value(row, "description"))
    result = normalize_type(description)
    if result:
        return result

    # User-requested fallback when the source does not specify employment type.
    return "Full time"


# =========================================================
# JD / RD CLASSIFICATION
# =========================================================
JD_KEYWORDS = [
    "responsibilit", "role", "duties", "day-to-day", "what you will do",
    "key activities", "deliverables", "manage", "develop", "implement",
    "maintain", "coordinate", "support", "lead", "monitor",
    "reporting to", "department", "kpi", "performance indicator",
    "work location", "shift", "work schedule",
]
RD_KEYWORDS = [
    "requirement", "qualification", "education", "bachelor", "degree",
    "diploma", "graduate", "experience", "proven experience",
    "key skills", "technical skills", "soft skills", "proficiency",
    "certification", "salary", "benefits", "compensation", "ctc",
    "selection process", "interview", "assessment", "must have",
    "preferred candidate",
]


def classify_paragraph(paragraph):
    p = paragraph.lower()
    if re.search(
        r"^\s*\*?(requirements?|qualifications?|education|experience required|"
        r"key skills|salary|benefits|selection process)\s*\*?\s*[:\-]?",
        p,
    ):
        return "rd"
    if re.search(
        r"^\s*\*?(responsibilities|roles and responsibilities|job duties|"
        r"what you will do|key responsibilities|job description)\s*\*?\s*[:\-]?",
        p,
    ):
        return "jd"

    jd_score = sum(1 for keyword in JD_KEYWORDS if keyword in p)
    rd_score = sum(1 for keyword in RD_KEYWORDS if keyword in p)
    if jd_score > rd_score:
        return "jd"
    if rd_score > jd_score:
        return "rd"
    return "unknown"


def split_jd_rd(description):
    description = clean_description(description)
    if not description:
        return [], []

    paragraphs = [
        part.strip()
        for part in re.split(r"\n\s*\n", description)
        if part.strip()
    ]
    if len(paragraphs) <= 1:
        paragraphs = [
            part.strip()
            for part in re.split(r"(?<=[.!?])\s+(?=[A-Z0-9])", description)
            if part.strip()
        ]

    jd_parts, rd_parts, unknown_parts = [], [], []
    for paragraph in paragraphs:
        category = classify_paragraph(paragraph)
        if category == "jd":
            jd_parts.append(paragraph)
        elif category == "rd":
            rd_parts.append(paragraph)
        else:
            unknown_parts.append(paragraph)

    if not jd_parts and unknown_parts:
        jd_parts = unknown_parts[:]
    elif not rd_parts and unknown_parts:
        rd_parts = unknown_parts[:]

    return jd_parts, rd_parts


def build_jd_rd(description, title, company, module, location,
                skills, experience, salary_value, education, availability):
    jd_parts, rd_parts = split_jd_rd(description)

    jd_lines = []
    if title:
        jd_lines.append(f"Job Title: {title}")
    if company:
        jd_lines.append(f"Company: {company}")
    if module:
        jd_lines.append(f"SAP Module: {module}")
    jd_lines.append("Roles & Responsibilities:")
    if jd_parts:
        jd_lines.extend(jd_parts)
    else:
        jd_lines.append(
            "The source did not clearly identify a separate responsibilities section. "
            "Refer to the original job posting."
        )
    if location:
        jd_lines.append(f"Work Location: {location}")
    if availability:
        jd_lines.append(f"Availability: {availability}")

    rd_lines = list(rd_parts)
    if education:
        rd_lines.append(f"Education: {education}")
    if experience:
        rd_lines.append(f"Experience Required: {experience}")
    if skills:
        rd_lines.append(f"Key Skills: {skills}")
    if salary_value:
        rd_lines.append(f"Salary: {salary_value}")
    if not rd_lines:
        rd_lines.append(
            "The source did not provide clear candidate requirements. "
            "Please verify these details in the original job posting."
        )

    return "\n".join(jd_lines), "\n".join(rd_lines)


# =========================================================
# SCRAPE
# =========================================================
print(f"Searching for {MODULE} jobs in {LOCATION}...")

jobs = scrape_jobs(
    site_name=SITES,
    search_term=MODULE,
    location=LOCATION,
    results_wanted=RESULTS_WANTED,
    hours_old=HOURS_OLD,
    country_indeed=LOCATION,
    fetch_description=True,
)

print(f"Found {len(jobs)} jobs")
if jobs.empty:
    print("No jobs found. Try changing the module, location, or source sites.")
    raise SystemExit(0)


# =========================================================
# LOAD TEMPLATE
# =========================================================
if not TEMPLATE_FILE.exists():
    raise FileNotFoundError(
        f"Template not found: {TEMPLATE_FILE.resolve()}\n"
        "Put the template Excel file in the same folder as this Python script."
    )

wb = load_workbook(TEMPLATE_FILE)
ws = wb["Jobs"] if "Jobs" in wb.sheetnames else wb.active

headers = [
    text(ws.cell(row=1, column=col).value)
    for col in range(1, ws.max_column + 1)
]
while headers and not headers[-1]:
    headers.pop()

if not headers:
    raise ValueError("The template's first row does not contain column headers.")

if ws.max_row > 1:
    ws.delete_rows(2, ws.max_row - 1)


# =========================================================
# MAP DATA TO TEMPLATE
# =========================================================
today = datetime.now().strftime("%d/%m/%Y")

for index, (_, job) in enumerate(jobs.iterrows(), start=1):
    title = text(value(job, "title"))
    company = text(value(job, "company"))
    location = text(value(job, "location")) or LOCATION
    description = clean_description(value(job, "description"))
    experience = text(value(job, "experience_range", "job_level"))
    education = text(value(job, "education"))

    skills = extract_skills(
        title=title,
        description=description,
        module=MODULE,
        existing_skills=value(job, "skills"),
    )
    salary_value = salary(job)
    vacancy = get_vacancy(job)
    availability = get_availability(job)

    jd, rd = build_jd_rd(
        description=description,
        title=title,
        company=company,
        module=MODULE,
        location=location,
        skills=skills,
        experience=experience,
        salary_value=salary_value,
        education=education,
        availability=availability,
    )

    record = {
        "id": text(value(job, "id")) or index,
        "job_title": title,
        "category": 0,
        "sub": 0,
        "type": "",
        "company_logo": "",
        "company_name": company,
        "exp": experience,
        "salary": salary_value or "Not disclosed",
        "vacancy": vacancy or 1,
        "availabilty": availability or "Full time",
        "skills": skills,
        "j_discriptin": jd,
        "r_discriptin": rd,
        "email": text(value(job, "emails")),
        "mobile": "",
        "company_location": location,
        "city": location.split(",")[0].strip() if location else "",
        "added_on": today,
        "module": MODULE,
        "postBy": "",
        "status": 1,
        "main_status": 1,
        "education": education,
    }

    normalized_record = {
        normalize_header(key): val for key, val in record.items()
    }
    for col, header in enumerate(headers, start=1):
        cell = ws.cell(row=index + 1, column=col)
        normalized_key = normalize_header(header)
        cell.value = normalized_record.get(normalized_key, "")
        cell.alignment = Alignment(vertical="top", wrap_text=True)

# =========================================================
# FORMATTING
# =========================================================
header_fill = PatternFill("solid", fgColor="17365D")
for cell in ws[1]:
    cell.font = Font(bold=True, color="FFFFFF")
    cell.fill = header_fill
    cell.alignment = Alignment(
        horizontal="center", vertical="center", wrap_text=True
    )

ws.freeze_panes = "A2"
ws.auto_filter.ref = ws.dimensions
ws.row_dimensions[1].height = 32

column_widths = {
    "job_title": 38,
    "company_name": 30,
    "company_location": 28,
    "city": 20,
    "module": 18,
    "skills": 40,
    "exp": 18,
    "salary": 24,
    "vacancy": 12,
    "availabilty": 18,
    "j_discriptin": 55,
    "r_discriptin": 55,
}
for col, header in enumerate(headers, start=1):
    key = normalize_header(header)
    if key in column_widths:
        letter = ws.cell(row=1, column=col).column_letter
        ws.column_dimensions[letter].width = column_widths[key]

for row_num in range(2, ws.max_row + 1):
    ws.row_dimensions[row_num].height = 60

wb.save(OUTPUT_FILE)

print("=" * 55)
print(f"Successfully saved {len(jobs)} jobs!")
print(f"Output file: {OUTPUT_FILE.resolve()}")
print(f"Module: {MODULE}")
print(f"Location: {LOCATION}")
print("Salary fallback: Not disclosed")
print("Vacancy fallback: 1")
print("Availability fallback: Full time")
print("Original template columns and order preserved.")
print("JD and RD processed separately.")
print("=" * 55)
