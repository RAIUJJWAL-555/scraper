import re
import random
from pathlib import Path
from datetime import datetime

from jobspy import scrape_jobs
import pandas as pd
from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE


MODULE = "SAP"
LOCATION = "India" 



MULTI_MODULE_MODE = True
JOBS_PER_MODULE = 100 
MIXED_MODULES = [
    "SAP FICO", "SAP MM", "SAP PM", "SAP PP", "SAP ABAP",
    "SAP BASIS", "SAP HCM", "SAP SUCCESSFACTORS", "SAP SD", "SAP EWM",
    "Salesforce", "SAP Web Dynpro", "SAP Workflow", "SAP Ariba",
    "Digital Marketing", "SAP QM", "Machine Learning", "Data Science", "SAP SUCCESSFACTORS LMS",
    "MERN", "Workday LMS", "Python Developer",
    "SAP Security with GRC", "SAP GRC",
]


SAP_TITLE_ONLY = False  # Must be False when non-SAP categories are included.
TEMPLATE_FILE = Path("SAP_HCM_Accumulated_Jobs (1).xlsx")
INCLUDE_JOB_LINK = False  # True = export original listing URL; False = omit job_link column.


def safe_filename_part(value: str) -> str:
    value = re.sub(r'[<>:"/\\|?*\x00-\x1f]+', "_", value.strip())
    value = re.sub(r"\s+", "_", value)
    return value.strip("._ ") or "jobs"

OUTPUT_FILE = Path(
    f"{'Jobs_Mixed_' + str(len(MIXED_MODULES)) + '_Categories' if MULTI_MODULE_MODE else safe_filename_part(MODULE)}_{safe_filename_part(LOCATION)}.csv"
)


SITES = ["indeed", "linkedin", "naukri", "glassdoor", "google", "hellowork", "ziprecruiter"]
RESULTS_WANTED = 1000
MAX_SEARCHES_PER_PLATFORM = 5
HOURS_OLD = 24



COUNTRY_IT_CITIES = {
    "united arab emirates": ["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah"],
    "uae": ["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah"],
    "saudi arabia": ["Riyadh", "Jeddah", "Dammam", "Khobar", "Mecca"],
    "singapore": ["Singapore", "one-north", "Jurong East", "Changi Business Park", "Tampines"],
    "qatar": ["Doha", "Lusail", "Al Rayyan", "Al Wakrah", "Al Khor"],
    "oman": ["Muscat", "Sohar", "Salalah", "Nizwa", "Duqm"],
    "malaysia": ["Kuala Lumpur", "Cyberjaya", "George Town", "Johor Bahru", "Iskandar Puteri"],
    "malaysiag": ["Kuala Lumpur", "Cyberjaya", "George Town", "Johor Bahru", "Iskandar Puteri"],
    "south africa": ["Cape Town", "Johannesburg", "Pretoria", "Durban", "Stellenbosch"],
    "united kingdom": ["London", "Manchester", "Cambridge", "Bristol", "Edinburgh"],
    "uk": ["London", "Manchester", "Cambridge", "Bristol", "Edinburgh"],
    "australia": ["Sydney", "Melbourne", "Brisbane", "Canberra", "Perth"],
    "canada": ["Toronto", "Vancouver", "Montreal", "Ottawa", "Waterloo"],
 "india": [
    "Bengaluru",
    "Hyderabad",
    "Pune",
    "Chennai",
    "Gurugram",
    "Noida",
    "Gujrat",
    "Warangal",
    "Karimnagar",
    "Nizamabad",
    "Khammam",
    "Mahabubnagar",
    "Nalgonda",
    "Siddipet",
    "Visakhapatnam",
    "Vijayawada",
    "Tirupati",
    "Amaravati",
    "Kakinada"
  ],
    "new zealand": ["Auckland", "Wellington", "Christchurch", "Hamilton"],

}

COUNTRY_ALIASES = {
    "uae": "united arab emirates",
    "united arab emirates": "united arab emirates",
    "uk": "united kingdom",
    "united kingdom": "united kingdom",
    "malaysiag": "malaysia", 
}


def get_top_it_cities(country_name):

    key = re.sub(r"\s+", " ", text(country_name)).strip().casefold()
    key = COUNTRY_ALIASES.get(key, key)
    if key not in COUNTRY_IT_CITIES:
        allowed = "UAE, Saudi Arabia, Singapore, Qatar, Oman, Malaysia, South Africa, UK, Australia, Canada, India"
        raise ValueError(f"Unsupported country: {country_name!r}. Choose one of: {allowed}.")
    cities = COUNTRY_IT_CITIES[key][:5]
    print(f"Using configured IT hubs for {country_name}: {', '.join(cities)}")
    return cities


INDIAN_STATE_MAP = {
    "AP": "Andhra Pradesh",
    "AR": "Arunachal Pradesh",
    "AS": "Assam",
    "BR": "Bihar",
    "CG": "Chhattisgarh",
    "CT": "Chhattisgarh",
    "CH": "Chandigarh",
    "DL": "Delhi",
    "GA": "Goa",
    "GJ": "Gujarat",
    "HR": "Haryana",
    "HP": "Himachal Pradesh",
    "JH": "Jharkhand",
    "JK": "Jammu and Kashmir",
    "KA": "Karnataka",
    "KL": "Kerala",
    "LA": "Ladakh",
    "MP": "Madhya Pradesh",
    "MH": "Maharashtra",
    "MN": "Manipur",
    "ML": "Meghalaya",
    "MZ": "Mizoram",
    "NL": "Nagaland",
    "OD": "Odisha",
    "OR": "Odisha",
    "PB": "Punjab",
    "PY": "Puducherry",
    "RJ": "Rajasthan",
    "SK": "Sikkim",
    "TN": "Tamil Nadu",
    "TS": "Telangana",
    "TG": "Telangana",
    "TR": "Tripura",
    "UK": "Uttarakhand",
    "UA": "Uttarakhand",
    "UP": "Uttar Pradesh",
    "WB": "West Bengal",
}

STATE_ONLY_NAMES = set(INDIAN_STATE_MAP.values()) | set(INDIAN_STATE_MAP.keys())
_AMBIGUOUS_INTERNATIONAL_CODES = {"UK", "OR", "GA", "LA", "AR"}


def normalize_location(location=None, country=None):
    if not location or not isinstance(location, str) or not location.strip():
        return ""

    raw_parts = [p.strip() for p in location.split(",") if p.strip()]
    if not raw_parts:
        return ""

    has_india_part = any(p.lower() in ("india", "in") for p in raw_parts)
    is_india_country = bool(country and country.strip().lower() in ("india", "in"))
    has_unambiguous_state = any(
        p.upper().replace(".", "") in INDIAN_STATE_MAP
        and p.upper().replace(".", "") not in _AMBIGUOUS_INTERNATIONAL_CODES
        for p in raw_parts
    )

    is_india = has_india_part or is_india_country or has_unambiguous_state

    normalized = []
    for p in raw_parts:
        code = p.upper().replace(".", "")
        if code in INDIAN_STATE_MAP:
            if is_india or code not in _AMBIGUOUS_INTERNATIONAL_CODES:
                normalized.append(INDIAN_STATE_MAP[code])
                continue
        normalized.append(p)

    return ", ".join(normalized)




MODULE_RULES = {
    "SAP FICO": {
        "search_terms": ["SAP FICO", "SAP FI CO", "SAP Finance"],
        "include": [r"\bSAP\s*FICO\b", r"\bSAP\s*FI\s*[/&+ -]?\s*CO\b", r"\bSAP\s+(?:financial accounting|controlling|finance)\b", r"\b(FI|CO)\s+(?:consultant|analyst|functional)\b", r"\b(general ledger|accounts payable|accounts receivable|asset accounting|cost center accounting|profitability analysis)\b"],
        "skills": ["SAP FICO", "SAP FI", "SAP CO", "General Ledger", "Accounts Payable", "Accounts Receivable", "Asset Accounting", "Cost Center Accounting", "Product Costing", "Profitability Analysis", "Configuration", "Customizing", "Integration Testing", "UAT", "Data Migration", "Requirements Gathering", "Business Process Analysis", "Functional Specifications"],
        "other_module": r"\bSAP\s*(?:MM|SD|PP|EWM|WM|ABAP|BASIS|HCM|TM|ARIBA|SUCCESSFACTORS)\b",
    },
    "SAP MM": {
        "search_terms": ["SAP MM", "SAP Materials Management", "SAP MM Procurement"],
        "include": [r"\bSAP\s*MM\b", r"\bSAP\s+materials management\b", r"\b(materials management|procurement|purchasing|inventory management|purchase orders|goods receipt|goods issue|vendor master)\b"],
        "skills": ["SAP MM", "Procurement", "Purchase Orders", "Inventory Management", "Materials Management", "Configuration", "Customizing", "Data Migration", "Integration Testing", "UAT", "Requirements Gathering", "Business Process Analysis", "Functional Specifications", "IDoc", "BAPI"],
        "other_module": r"\bSAP\s*(?:FICO|FI|CO|SD|PP|EWM|WM|ABAP|BASIS|HCM|TM|ARIBA|SUCCESSFACTORS)\b",
    },
    "SAP SD": {
        "search_terms": ["SAP SD", "SAP Sales and Distribution", "SAP Order to Cash"],
        "include": [r"\bSAP\s*SD\b", r"\bSAP\s+sales and distribution\b", r"\b(order.to.cash|sales order|billing|pricing procedure|delivery processing)\b"],
        "skills": ["SAP SD", "Order Management", "Pricing", "Sales Orders", "Billing", "Delivery Processing", "Configuration", "Customizing", "IDoc", "BAPI", "Integration Testing", "UAT"],
        "other_module": r"\bSAP\s*(?:FICO|FI|CO|MM|PP|EWM|WM|ABAP|BASIS|HCM|TM|ARIBA|SUCCESSFACTORS)\b",
    },
    "SAP ABAP": {
        "search_terms": ["SAP ABAP", "ABAP Developer SAP", "ABAP on HANA"],
        "include": [r"\bSAP\s*ABAP\b", r"\bABAP\b", r"\bCDS views?\b", r"\bBADI\b", r"\b(user exits?|enhancements?)\b"],
        "skills": ["SAP ABAP", "CDS Views", "Debugging", "IDoc", "BAPI", "RFC", "OData", "SQL", "SAP HANA"],
        "other_module": r"\bSAP\s*(?:FICO|FI|CO|MM|SD|PP|EWM|WM|BASIS|HCM|TM|ARIBA|SUCCESSFACTORS)\b",
    },
    "SAP BASIS": {
        "search_terms": ["SAP Basis", "SAP BASIS Administrator", "SAP Technical Administration"],
        "include": [r"\bSAP\s*Basis\b", r"\bSAP system administration\b", r"\bSAP technical administration\b"],
        "skills": ["SAP Basis", "SAP HANA", "System Administration", "Configuration", "Monitoring", "Performance Tuning", "Transport Management"],
        "other_module": r"\bSAP\s*(?:FICO|FI|CO|MM|SD|PP|EWM|WM|ABAP|HCM|TM|ARIBA|SUCCESSFACTORS)\b",
    },
}

DEFAULT_MODULE_RULE = {
    "search_terms": [MODULE, MODULE + " Consultant", MODULE + " Functional Consultant"],
    "include": [re.escape(MODULE)],
    "skills": [MODULE, "Configuration", "Customizing", "Integration Testing", "UAT", "Data Migration", "Requirements Gathering", "Business Process Analysis", "Functional Specifications"],
    "other_module": None,
}

SAP_SKILL_KEYWORDS = [
    "SAP ECC", "SAP EWM", "SAP WM", "SAP FICO", "SAP FI", "SAP CO", "SAP MM", "SAP SD",
    "SAP ABAP", "SAP Basis", "SAP HCM", "SAP SuccessFactors", "SAP PP", "SAP TM", "SAP Ariba", "SAP BTP",
    "SAP Fiori", "SAP BW", "SAP HANA", "IDoc", "BAPI", "RFC", "OData", "CDS Views", "Debugging",
    "Data Migration", "LSMW", "Warehouse Management", "Inventory Management", "Handling Units", "Putaway",
    "Picking", "Procurement", "Purchase Orders", "General Ledger", "Accounts Payable", "Accounts Receivable",
    "Asset Accounting", "Cost Center Accounting", "Product Costing", "Profitability Analysis", "Configuration",
    "Customizing", "Integration Testing", "UAT", "SQL", "Java", "Python", "Project Management",
    "Requirements Gathering", "Business Process Analysis", "Functional Specifications",
    "Workday Learning", "Workday LMS", "Workday Core HCM", "Skills Cloud",
    "SAP Security", "SAP GRC", "PFCG", "SOD Analysis", "Emergency Access Management",
    "Access Risk Analysis", "SU01", "SU24", "SU53", "Access Control", "Process Control",
]


# =========================================================
# ALL USER-REQUESTED MODULES / CATEGORIES
# =========================================================
# The user may enter any of these labels in MODULE. Aliases map spelling variants
# to a canonical module name; S/4HANA suffixes are intentionally ignored.
MODULE_ALIASES = {
    "SAP SUCCESS FACTORS": "SAP SUCCESSFACTORS",
    "SAP SF-EMPLOYEE CENTRAL PAYROLL": "SAP SF EMPLOYEE CENTRAL PAYROLL",
    "SAP PLANT MAINTENANCE (PM)": "SAP PM",
    "SAP PROJECT MANAGEMENT (PM)": "SAP PROJECT MANAGEMENT",
    "SAP FIORI CLOUD": "SAP FIORI",
    "PYTHON": "PYTHON DEVELOPER",
    "PYTHON DEVELOPER": "PYTHON DEVELOPER",
    "PYTHON ENGINEER": "PYTHON DEVELOPER",
    "PYTHON BACKEND DEVELOPER": "PYTHON DEVELOPER",
    "SAP SECURITY": "SAP SECURITY WITH GRC",
    "SAP SECURITY AND GRC": "SAP SECURITY WITH GRC",
    "SAP SECURITY & GRC": "SAP SECURITY WITH GRC",
    "SAP SECURITY/GRC": "SAP SECURITY WITH GRC",
    "SAP GRC AND SECURITY": "SAP SECURITY WITH GRC",
    "SAP GRC & SECURITY": "SAP SECURITY WITH GRC",
    "SAP GRC WITH SECURITY": "SAP SECURITY WITH GRC",
    "SAP GOVERNANCE RISK AND COMPLIANCE": "SAP GRC",
    "SAP GOVERNANCE RISK & COMPLIANCE": "SAP GRC",
    "SAP GRC ACCESS CONTROL": "SAP GRC",
}
MODULE_ALIASES = {key.upper(): value.upper() for key, value in MODULE_ALIASES.items()}

# Focused search terms and module-specific matching for all remaining modules.
# Existing detailed rules above (FICO, MM, SD, ABAP, BASIS) are preserved.
MODULE_RULES.update({
    "SAP SUCCESSFACTORS LMS": {
        "search_terms": [
            "SAP SuccessFactors Learning",
            "SAP SuccessFactors LMS",
            "SuccessFactors Learning Management",
            "SAP LMS Consultant",
            "SuccessFactors Learning Administrator",
            "SAP SF Learning",
        ],
        "include": [
            r"\\bSAP\\s+SuccessFactors\\s+Learning\\b",
            r"\\bSuccessFactors\\s+Learning\\b",
            r"\\bSAP\\s+SuccessFactors\\s+LMS\\b",
            r"\\bLearning Management System\\b",
            r"\\bLMS\\s+(?:administrator|consultant|specialist)\\b",
            r"\\bLearning Administration\\b",
            r"\\bAssignment Profiles?\\b",
            r"\\bLearning Activities\\b",
        ],
        "skills": [
            "SAP SuccessFactors Learning",
            "SuccessFactors LMS",
            "Learning Management System (LMS)",
            "Learning Administration",
            "Learning Content Management",
            "Online Learning",
            "Course Management",
            "Assignment Profiles",
            "Learning Activities",
            "Learning Reports",
            "SAP SuccessFactors HXM",
        ],
        "other_module": None,
    },
    "SALESFORCE": {
        "search_terms": ["Salesforce", "Salesforce Administrator", "Salesforce Developer"],
        "include": [r"\bsalesforce\b", r"\bforce\.com\b", r"\bapex\b", r"\blightning(?: web components| experience)?\b"],
        "skills": ["Salesforce", "Apex", "Lightning Web Components", "Salesforce Flow", "SOQL", "SOSL", "Visualforce", "Salesforce CRM", "Salesforce Administration", "Salesforce Integration"],
        "other_module": None,
    },
    "SAP HCM": {
        "search_terms": [
            "SAP HCM",
            "SAP Human Capital Management",
            "SAP HR Consultant",
            "SAP HCM Consultant",
            "SAP HCM Functional Consultant",
            "SAP HRIS",
            "SAP Payroll",
            "SAP HCM Payroll",
        ],
        "include": [
            r"\bSAP\s*HCM\b",
            r"\bSAP\s+(?:HR|human capital management)\b",
            r"\bpersonnel administration\b",
            r"\borganizational management\b",
            r"\btime management\b",
            r"\bSAP\s+HRIS\b",
            r"\bSAP\s+payroll\b",
        ],
        "skills": ["SAP HCM", "SAP HR", "Personnel Administration", "Organizational Management", "Time Management", "Payroll", "Personnel Development", "Time Evaluation", "Payroll Configuration"],
        "other_module": r"\bSAP\s*(?:FICO|FI|CO|MM|SD|ABAP|BASIS|EWM|TM|ARIBA|PP|PM)\b",
    },
    "SAP PP": {
        "search_terms": ["SAP PP", "SAP Production Planning", "SAP PP Consultant"],
        "include": [r"\bSAP\s*PP\b", r"\bSAP\s+production planning\b", r"\bMRP\b", r"\bproduction orders?\b", r"\bcapacity planning\b"],
        "skills": ["SAP PP", "Production Planning", "MRP", "Production Orders", "BOM", "Work Centers", "Routing", "Capacity Planning", "Shop Floor Control"],
        "other_module": r"\bSAP\s*(?:FICO|FI|CO|MM|SD|ABAP|BASIS|EWM|TM|ARIBA|HCM)\b",
    },
    "SAP PM": {
        "search_terms": ["SAP PM", "SAP Plant Maintenance", "SAP PM Consultant"],
        "include": [r"\bSAP\s*PM\b", r"\bSAP\s+plant maintenance\b", r"\bmaintenance orders?\b", r"\bequipment maintenance\b", r"\bfunctional locations?\b"],
        "skills": ["SAP PM", "Plant Maintenance", "Maintenance Orders", "Equipment Maintenance", "Functional Locations", "Preventive Maintenance", "Notifications", "Work Centers"],
        "other_module": r"\bSAP\s*(?:FICO|FI|CO|MM|SD|ABAP|BASIS|EWM|TM|ARIBA|HCM)\b",
    },
    "SAP WEB DYNPRO": {
        "search_terms": ["SAP Web Dynpro", "Web Dynpro ABAP", "SAP Web Dynpro Developer"],
        "include": [r"\bSAP\s+Web\s+Dynpro\b", r"\bWeb\s+Dynpro\b"],
        "skills": ["SAP Web Dynpro", "Web Dynpro ABAP", "ABAP", "UI Development", "FPM", "Floorplan Manager"],
        "other_module": None,
    },
    "SAP WORKFLOW": {
        "search_terms": ["SAP Workflow", "SAP Business Workflow", "SAP Workflow Consultant"],
        "include": [r"\bSAP\s+(?:Business\s+)?Workflow\b", r"\bworkflow builder\b", r"\bworkflow templates?\b"],
        "skills": ["SAP Workflow", "SAP Business Workflow", "Workflow Builder", "BOR", "Business Objects", "Workflow Configuration", "ABAP Integration"],
        "other_module": None,
    },
    "SAP HANA WORKFLOW": {
        "search_terms": ["SAP HANA Workflow", "SAP HANA workflow developer", "SAP Workflow on HANA"],
        "include": [r"\bSAP\s+HANA\s+Workflow\b", r"\bHANA\s+workflow\b", r"\bSAP\s+Workflow\s+on\s+HANA\b"],
        "skills": ["SAP HANA Workflow", "SAP Workflow", "SAP HANA", "Workflow Management", "SAP BTP", "SAP Build Process Automation"],
        "other_module": None,
    },
    "SAP ARIBA": {
        "search_terms": ["SAP Ariba", "SAP Ariba Consultant", "SAP Ariba Procurement"],
        "include": [r"\bSAP\s+Ariba\b", r"\bAriba\s+(?:Buying|Sourcing|Contracts|Network|Procurement)\b"],
        "skills": ["SAP Ariba", "Ariba Buying", "Ariba Sourcing", "Ariba Contracts", "Ariba Network", "Procurement", "Supplier Management", "Sourcing"],
        "other_module": None,
    },
    "SAP EWM": {
        "search_terms": ["SAP EWM", "SAP Extended Warehouse Management", "SAP EWM Consultant"],
        "include": [r"\bSAP\s*EWM\b", r"\bextended warehouse management\b", r"\bwarehouse management\b", r"\bputaway\b", r"\bpicking\b"],
        "skills": ["SAP EWM", "Extended Warehouse Management", "Warehouse Management", "Putaway", "Picking", "Handling Units", "RF Framework", "Warehouse Tasks", "Warehouse Orders"],
        "other_module": r"\bSAP\s*(?:FICO|FI|CO|MM|SD|ABAP|BASIS|HCM|TM|ARIBA)\b",
    },
    "SAP APO": {
        "search_terms": ["SAP APO", "SAP Advanced Planning and Optimization", "SAP APO Consultant"],
        "include": [r"\bSAP\s*APO\b", r"\badvanced planning and optimization\b", r"\bDP\s*/\s*SNP\b", r"\bsupply network planning\b", r"\bdemand planning\b"],
        "skills": ["SAP APO", "Advanced Planning and Optimization", "Demand Planning", "Supply Network Planning", "Global Available-to-Promise", "Production Planning", "DP", "SNP"],
        "other_module": None,
    },
    "DIGITAL MARKETING": {
        "search_terms": ["Digital Marketing", "Digital Marketing Specialist", "Digital Marketing Manager"],
        "include": [r"\bdigital marketing\b", r"\bSEO\b", r"\bSEM\b", r"\bpaid media\b", r"\bperformance marketing\b", r"\bsocial media marketing\b"],
        "skills": ["Digital Marketing", "SEO", "SEM", "Google Ads", "Meta Ads", "Content Marketing", "Social Media Marketing", "Analytics", "Email Marketing", "Performance Marketing"],
        "other_module": None,
    },
    "SAP PI": {
        "search_terms": ["SAP PI", "SAP Process Integration", "SAP PI PO Consultant"],
        "include": [r"\bSAP\s*PI\b", r"\bSAP\s+Process Integration\b", r"\bSAP\s+PI\s*/\s*PO\b", r"\bProcess Orchestration\b"],
        "skills": ["SAP PI", "SAP PO", "Process Integration", "Process Orchestration", "IDoc", "RFC", "SOAP", "REST", "Mappings", "Adapters"],
        "other_module": None,
    },
    "SAP SRM": {
        "search_terms": ["SAP SRM", "SAP Supplier Relationship Management", "SAP SRM Consultant"],
        "include": [r"\bSAP\s*SRM\b", r"\bsupplier relationship management\b", r"\bsupplier self.services\b", r"\bcatalog management\b"],
        "skills": ["SAP SRM", "Supplier Relationship Management", "Procurement", "Supplier Self-Service", "Catalog Management", "Sourcing", "Contract Management"],
        "other_module": None,
    },
    "SAP RE": {
        "search_terms": ["SAP RE", "SAP Real Estate", "SAP RE-FX Consultant"],
        "include": [r"\bSAP\s+RE(?:\s*[-/]?\s*FX)?\b", r"\bSAP\s+real estate\b", r"\breal estate management\b", r"\bflexible real estate management\b"],
        "skills": ["SAP RE-FX", "SAP Real Estate", "Real Estate Management", "Lease Management", "Contract Management", "Property Management"],
        "other_module": None,
    },
    "SAP IBP": {
        "search_terms": ["SAP IBP", "SAP Integrated Business Planning", "SAP IBP Consultant"],
        "include": [r"\bSAP\s*IBP\b", r"\bintegrated business planning\b", r"\bsupply planning\b", r"\bdemand planning\b", r"\binventory optimization\b"],
        "skills": ["SAP IBP", "Integrated Business Planning", "Demand Planning", "Supply Planning", "Response and Supply", "Inventory Optimization", "S&OP"],
        "other_module": None,
    },
    "SAP SF EMPLOYEE CENTRAL PAYROLL": {
        "search_terms": ["SAP SuccessFactors Employee Central Payroll", "SAP ECP", "Employee Central Payroll SAP"],
        "include": [r"\bSAP\s+(?:SuccessFactors\s+)?Employee Central Payroll\b", r"\bSAP\s*ECP\b", r"\bEmployee Central Payroll\b"],
        "skills": ["Employee Central Payroll", "SAP SuccessFactors", "SAP ECP", "Payroll Configuration", "Payroll Control Center", "Replication", "Payroll Schema"],
        "other_module": None,
    },
    "SAP TM": {
        "search_terms": ["SAP TM", "SAP Transportation Management", "SAP TM Consultant"],
        "include": [r"\bSAP\s*TM\b", r"\btransportation management\b", r"\bfreight order management\b", r"\btransportation planning\b"],
        "skills": ["SAP TM", "Transportation Management", "Freight Order Management", "Transportation Planning", "Freight Settlement", "Logistics"],
        "other_module": r"\bSAP\s*(?:FICO|FI|CO|MM|SD|ABAP|BASIS|HCM|EWM|ARIBA)\b",
    },
    "SAP EHS": {
        "search_terms": ["SAP EHS", "SAP Environment Health and Safety", "SAP EHS Consultant"],
        "include": [r"\bSAP\s*EHS\b", r"\benvironment(?:al)?\s+health\s+and\s+safety\b", r"\bproduct safety\b", r"\boccupational health and safety\b"],
        "skills": ["SAP EHS", "Environment Health and Safety", "Product Safety", "Occupational Health and Safety", "Risk Assessment", "Compliance Management"],
        "other_module": None,
    },
    "SAP SUCCESSFACTORS": {
        "search_terms": ["SAP SuccessFactors", "SAP SuccessFactors Consultant", "SuccessFactors HXM"],
        "include": [r"\bSAP\s*SuccessFactors\b", r"\bSuccessFactors\b", r"\bEmployee Central\b", r"\bRecruiting Management\b", r"\bPerformance and Goals\b"],
        "skills": ["SAP SuccessFactors", "Employee Central", "Recruiting Management", "Employee Central Payroll", "Performance and Goals", "Learning Management", "Compensation", "HXM"],
        "other_module": None,
    },
    "SAP FIORI": {
        "search_terms": ["SAP Fiori", "SAP Fiori Developer", "SAP Fiori Consultant"],
        "include": [r"\bSAP\s*Fiori\b", r"\bFiori\s+Launchpad\b", r"\bSAPUI5\b", r"\bUI5\b"],
        "skills": ["SAP Fiori", "SAPUI5", "UI5", "Fiori Launchpad", "OData", "JavaScript", "HTML5", "CSS", "CDS Views"],
        "other_module": None,
    },
    "SAP PPDS": {
        "search_terms": ["SAP PPDS", "SAP Production Planning Detailed Scheduling", "SAP PP/DS Consultant"],
        "include": [r"\bSAP\s*PP\s*/?\s*DS\b", r"\bproduction planning and detailed scheduling\b", r"\bdetailed scheduling\b"],
        "skills": ["SAP PP/DS", "Production Planning", "Detailed Scheduling", "Heuristics", "PP/DS Optimizer", "MRP Live", "Capacity Planning"],
        "other_module": None,
    },
    "SAP PROJECT MANAGEMENT": {
        "search_terms": ["SAP Project Management", "SAP PS Project System", "SAP Project Manager"],
        "include": [r"\bSAP\s+project management\b", r"\bSAP\s+PS\b", r"\bproject system\b", r"\bproject planning\b", r"\bproject structures?\b"],
        "skills": ["SAP Project Management", "SAP PS", "Project System", "Project Planning", "WBS", "Networks", "Project Budgeting", "Project Settlement"],
        "other_module": None,
    },
    "SAP BI": {
        "search_terms": ["SAP BI", "SAP Business Intelligence", "SAP BI Consultant"],
        "include": [r"\bSAP\s*BI\b", r"\bSAP\s+business intelligence\b", r"\bSAP\s+BW\b", r"\bBW\s*/\s*4HANA\b", r"\bdata warehousing\b"],
        "skills": ["SAP BI", "SAP BW", "SAP BW/4HANA", "Business Intelligence", "Data Warehousing", "Reporting", "Data Modeling", "Analytics"],
        "other_module": None,
    },
    "SAP QM": {
        "search_terms": ["SAP QM", "SAP Quality Management", "SAP QM Consultant"],
        "include": [r"\bSAP\s*QM\b", r"\bSAP\s+quality management\b", r"\bquality inspection\b", r"\bquality notifications?\b", r"\binspection lots?\b"],
        "skills": ["SAP QM", "Quality Management", "Quality Inspection", "Inspection Lots", "Quality Notifications", "Master Inspection Characteristics", "Quality Planning"],
        "other_module": None,
    },
    "MACHINE LEARNING": {
        "search_terms": ["Machine Learning", "Machine Learning Engineer", "Junior Machine Learning Engineer", "ML Engineer"],
        "include": [r"\bmachine learning\b", r"\bML engineer\b", r"\bsupervised learning\b", r"\bunsupervised learning\b", r"\bmodel training\b"],
        "skills": ["Machine Learning", "Python", "Scikit-learn", "TensorFlow", "PyTorch", "Pandas", "NumPy", "Model Training", "Feature Engineering", "NLP", "Computer Vision"],
        "other_module": None,
    },
    "DATA SCIENCE": {
        "search_terms": ["Data Science", "Data Scientist", "Junior Data Scientist", "Data Science Analyst"],
        "include": [r"\bdata science\b", r"\bdata scientist\b", r"\bstatistical modeling\b", r"\bdata analysis\b", r"\bpredictive analytics\b"],
        "skills": ["Data Science", "Python", "SQL", "Pandas", "NumPy", "Statistics", "Data Visualization", "Machine Learning", "Scikit-learn", "Power BI", "Tableau"],
        "other_module": None,
    },
    "WORKDAY LMS": {
        "search_terms": [
            "Workday Learning", "Workday LMS", "Workday Learning Consultant",
            "Workday HRIS Analyst Learning", "Workday Learning Administrator",
            "Workday Learning Specialist", "Workday Learning Management",
        ],
        "include": [
            r"\bWorkday\s+Learning\b", r"\bWorkday\s+LMS\b",
            r"\bSkills\s+Cloud\b", r"\bLearning\s+Core\b",
            r"\bExtend\s+Learning\b",
        ],
        "skills": [
            "Workday Learning", "Workday LMS", "Workday Core HCM",
            "Workday Security Groups", "Calculated Fields", "Report Writer",
            "Enterprise Interface Builder (EIB)", "SCORM/AICC", "Skills Cloud",
            "Learning Administration", "Learning Content", "Course Management",
        ],
        "other_module": None,
    },
    "MERN": {
        "search_terms": [
            "MERN Stack Developer Fresher", "MERN Stack Developer", "Junior MERN Developer",
            "Fresher Full Stack Developer", "Junior Full Stack Developer",
            "React Developer Fresher", "Node.js Developer Fresher", "Junior Web Developer",
            "Entry Level Software Developer",
        ],
        "include": [
            r"\bmern\b", r"\bmern stack\b", r"\bfull stack developer\b",
            r"\bfull-stack developer\b", r"\breact developer\b",
            r"\bnode\.?js developer\b", r"\bweb developer\b",
            r"\bjunior developer\b", r"\bentry[- ]level developer\b",
            r"\bfresher developer\b",
        ],
        "skills": [
            "MERN Stack", "MongoDB", "Express.js", "React.js", "Node.js", "JavaScript",
            "HTML", "CSS", "Tailwind CSS", "REST API", "Git", "GitHub",
            "JWT Authentication", "TypeScript", "SQL",
        ],
        "other_module": None,
    },
    "PYTHON DEVELOPER": {
        "search_terms": [
            "Python Developer", "Python Backend Developer", "Python Software Engineer",
            "Junior Python Developer", "Python Developer Fresher", "Django Developer", "FastAPI Developer",
        ],
        "include": [
            r"\bpython\s+(?:developer|engineer|programmer|backend)\b",
            r"\b(?:backend|software|full\s*stack)\s+developer\b.*?\bpython\b",
            r"\bpython\b",
            r"\bdjango\b",
            r"\bfastapi\b",
            r"\bflask\b",
        ],
        "skills": [
            "Python", "Python Developer", "Django", "FastAPI", "Flask",
            "REST API", "SQL", "PostgreSQL", "MySQL", "Git", "GitHub",
            "Docker", "OOP", "Data Structures", "Algorithms", "Linux",
        ],
        "other_module": None,
    },
    "SAP SECURITY WITH GRC": {
        "search_terms": [
            "SAP Security with GRC",
            "SAP Security and GRC",
            "SAP Security GRC Consultant",
            "SAP GRC Security Consultant",
            "SAP Security Consultant",
            "SAP GRC and Security",
        ],
        "include": [
            r"\bSAP\s+Security\s+(?:with|and|&)\s+GRC\b",
            r"\bSAP\s+GRC\s+(?:with|and|&)\s+Security\b",
            r"\bSAP\s+Security\b.*?\bGRC\b",
            r"\bSAP\s+GRC\b.*?\bSecurity\b",
            r"\bSAP\s+Security\s+(?:Consultant|Engineer|Analyst|Specialist|Lead)\b",
            r"\bSAP\s+Authorizations?\b",
            r"\bPFCG\b",
        ],
        "skills": [
            "SAP Security", "SAP GRC", "PFCG", "User Administration", "Role Design",
            "Authorization", "SOD (Segregation of Duties)", "Security Audit",
            "Emergency Access Management (EAM)", "Access Risk Analysis (ARA)",
            "Access Request Management (ARM)", "User Access Review (UAR)",
            "SU01", "SU24", "SU53", "Access Control", "Process Control",
        ],
        "other_module": None,
    },
    "SAP GRC": {
        "search_terms": [
            "SAP GRC",
            "SAP GRC Consultant",
            "SAP GRC Access Control",
            "SAP Governance Risk and Compliance",
            "SAP GRC Functional Consultant",
            "SAP GRC 12.0",
        ],
        "include": [
            r"\bSAP\s*GRC\b",
            r"\bSAP\s+Governance\s*,?\s*Risk\s*(?:and|&)\s*Compliance\b",
            r"\bGRC\s+(?:10\.[01]|12\.0)\b",
            r"\bGRC\s+Access\s+Control\b",
            r"\bGRC\s+Process\s+Control\b",
            r"\bAccess\s+Risk\s+Analysis\b",
            r"\bEmergency\s+Access\s+Management\b",
        ],
        "skills": [
            "SAP GRC", "Access Control (AC)", "Process Control (PC)", "Risk Management (RM)",
            "Access Risk Analysis (ARA)", "Emergency Access Management (EAM)",
            "Access Request Management (ARM)", "Business Role Management (BRM)",
            "SOD Analysis", "Mitigating Controls", "Compliance", "GRC 12.0", "GRC 10.1",
        ],
        "other_module": None,
    },
})


def add_custom_module(name: str) -> str:
    """Register a custom job role / category dynamically."""
    clean = re.sub(r"\s+", " ", text(name)).strip()
    if not clean:
        raise ValueError("Module/role name cannot be empty.")
    existing = {m.casefold(): m for m in MIXED_MODULES}
    if clean.casefold() in existing:
        return existing[clean.casefold()]
    MIXED_MODULES.append(clean)
    return clean


def normalize_module_name(module):
    """Normalize common spelling/spacing variants while preserving the user's module family."""
    normalized = re.sub(r"\s+", " ", text(module)).strip().upper()
    # Strip S/4HANA suffixes from user-entered module labels; they do not
    # affect which module-specific search rules are used.
    normalized = re.sub(r"\bS\s*/\s*4\s*HANA\b", "", normalized)
    normalized = re.sub(r"\bS4\s*HANA\b", "", normalized)
    normalized = re.sub(r"\s+", " ", normalized).strip()
    return MODULE_ALIASES.get(normalized, normalized)


def module_rule(module):
    """Return module-specific queries, inclusion rules and skill keywords."""
    normalized = normalize_module_name(module)
    if normalized == "UNKNOWN":
        return {
            "search_terms": ["Unknown"],
            "include": [r"(?!)"],
            "skills": [],
            "other_module": None,
        }
    if normalized in MODULE_RULES:
        return MODULE_RULES[normalized]

    # Dynamic rules for custom user-added job roles (e.g. "DevOps Engineer", "React Developer", etc.)
    mod_str = text(module).strip()
    words = [w for w in re.split(r"\s+", mod_str) if w]
    include_patterns = [r"\b" + re.escape(mod_str) + r"\b"]
    if len(words) > 1:
        include_patterns.append(r"\b" + r"\b.*?\b".join(re.escape(w) for w in words) + r"\b")
        if len(words[0]) > 2:
            include_patterns.append(r"\b" + re.escape(words[0]) + r"\b")

    search_terms = [mod_str]
    role_suffixes = ("developer", "engineer", "consultant", "analyst", "specialist", "architect", "lead", "manager")
    if not any(mod_str.lower().endswith(suffix) for suffix in role_suffixes):
        search_terms.extend([f"{mod_str} Developer", f"{mod_str} Engineer", f"{mod_str} Specialist"])
    else:
        search_terms.extend([f"Senior {mod_str}", f"Junior {mod_str}", f"{mod_str} Specialist"])

    skills = [mod_str] + [w for w in words if len(w) > 2]
    return {
        "search_terms": list(dict.fromkeys(search_terms)),
        "include": include_patterns,
        "skills": list(dict.fromkeys(skills)),
        "other_module": None,
    }


def is_module_relevant(title, description, module, existing_skills=""):
    """
    Keep a job when the selected module is evidenced by its structured skills,
    title, or description—even when the title itself does not name that module.

    A clear different-module title is rejected only when the selected module is
    not independently supported by the skills/description. This avoids losing
    cross-functional jobs that genuinely mention the selected module in their
    required skills.
    """
    rule = module_rule(module)
    title_text = text(title)
    description_text = text(description)
    skills_text = text(existing_skills)

    # Prefer the structured skills field when the source provides one
    # (JobSpy documents this field for Naukri; many other sources omit it).
    structured_match = False
    allowed_skills = rule.get("skills", [])
    for skill in allowed_skills:
        if skill and re.search(
            r"(?<!\w)" + re.escape(skill) + r"(?!\w)",
            skills_text,
            re.IGNORECASE,
        ):
            structured_match = True
            break

    # A module may be described in the JD without being in the job title.
    body_without_title = f"{description_text} {skills_text}"
    description_match = any(
        re.search(pattern, body_without_title, re.IGNORECASE)
        for pattern in rule.get("include", [])
    )

    title_and_body = f"{title_text} {description_text} {skills_text}"
    any_module_match = any(
        re.search(pattern, title_and_body, re.IGNORECASE)
        for pattern in rule.get("include", [])
    )

    selected_module_supported = structured_match or description_match or any_module_match
    if not selected_module_supported:
        return False

    # Reject a different-module title only when the selected module is not
    # independently present in skills/description.
    other_module_pattern = rule.get("other_module")
    if (
        other_module_pattern
        and re.search(other_module_pattern, title_text, re.IGNORECASE)
        and not (structured_match or description_match)
    ):
        return False

    return True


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


def format_description_sections(text_content):
    """Format job descriptions so topics, section headers, and bullet points have clear separation."""
    if not text_content:
        return ""
    formatted = str(text_content)

    headers = [
        "Roles & Responsibilities:", "Roles and Responsibilities:",
        "Detailed Role & Responsibility:", "Key Responsibilities:",
        "Responsibilities:", "Requirements:", "Qualifications:",
        "Work Location:", "Availability:", "Job Title:", "Company:",
        "Job Category:", "Education:", "Experience Required:", "Key Skills:", "Salary:"
    ]
    headers = sorted(headers, key=len, reverse=True)
    pattern = r"(?<!\n)\s*\b(" + "|".join(re.escape(h) for h in headers) + r")\s*"

    def repl(m):
        h = m.group(1)
        if h in ("Job Title:", "Company:", "Job Category:"):
            return f"\n{h} "
        elif h == "Work Location:":
            return f"\n\n{h} "
        elif h == "Availability:":
            return f"\n{h} "
        else:
            return f"\n\n{h}\n"

    formatted = re.sub(pattern, repl, formatted)

    # Put bullet points on new lines (* or • or + or - item)
    formatted = re.sub(r"(?<=[^\n])\s+([*•])\s+", r"\n\1 ", formatted)
    formatted = re.sub(r"(?<=[^\n])\s+(\+)\s+(?=[A-Z])", r"\n  + ", formatted)

    # Clean multiple spaces / newlines
    formatted = re.sub(r"[ \t]+", " ", formatted)
    formatted = re.sub(r" *\n *", "\n", formatted)
    formatted = re.sub(r"\n{3,}", "\n\n", formatted)

    return formatted.strip()


def clean_description(description):
    if not description:
        return ""
    result = text(description)
    # Remove markdown backslash escapes: \- \& \+ \_ \* \( \) \[ \] etc.
    result = re.sub(r"\\([\\`*_{}\[\]()#+\-.!&|<>~$:])", r"\1", result)
    result = result.replace("**", "").replace("__", "")
    result = re.sub(r"(?<!\w)\*(?!\s)", "", result)
    result = re.sub(r"(?<!\w)_(?!\s)", "", result)
    result = format_description_sections(result)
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
        "experiencerequired": "exp",
        "experiencelevel": "exp",
        "years experience": "exp",
        "yearsofexperience": "exp",
        "experienceyears": "exp",
        "location": "company_location",
        "joblocation": "company_location",
        "dateadded": "added_on",
        "postedon": "added_on",
        "sapmodule": "module",
    }
    return aliases.get(key, key)


def excel_safe(value):
    """Remove characters forbidden by Excel/openpyxl from strings."""
    if value is None:
        return ""
    if isinstance(value, str):
        return ILLEGAL_CHARACTERS_RE.sub("", value)
    return value


def extract_skills(title, description, module, existing_skills=""):
    source = " ".join([text(title), text(description), text(existing_skills)])
    allowed_skills = module_rule(module).get("skills", [module])
    found = []
    for skill in allowed_skills:
        pattern = r"(?<!\w)" + re.escape(skill) + r"(?!\w)"
        if re.search(pattern, source, re.IGNORECASE):
            found.append(skill)
    return ", ".join(dict.fromkeys(found)) if found else text(module)


# =========================================================
# SYNTHETIC EXPERIENCE BUCKET (0–3 YEARS)
# =========================================================
# This is a generated dataset label, not the employer's verified requirement.
# Original job descriptions remain unchanged in the description fields.
EXPERIENCE_BUCKETS = [
    "0 years",
    "0-1 years",
    "0-2 years",
    "0-3 years",
    "1 year",
    "1-2 years",
    "1-3 years",
    "2 years",
    "2-3 years",
    "3 years",
]


def normalize_experience(raw_experience=None, description=""):
    """Assign a random synthetic experience label within the 0–3 year range."""
    return random.choice(EXPERIENCE_BUCKETS)


def replace_experience_in_description(description, assigned_experience):
    """Replace experience durations in an existing JD/RD; leave text without them unchanged.

    Handles common forms such as:
      - 10 years of experience / 5+ years' experience
      - Experience: 8-10 years / Experience Range: 15–20+ years
      - 3 yrs experience / 2 to 4 years in SAP
      - Minimum 10 years of SAP experience
    This is for synthetic/test data, not a verified employer requirement.
    """
    result = clean_description(description)
    if not result:
        return result, False

    label = assigned_experience.strip()
    changed = False

    # Case A: experience label comes first, e.g. "Experience Range: 15–20+ years".
    # Keep the prefix and replace only the numeric duration.
    prefix_first = re.compile(
        r"(?P<prefix>\b(?:years?\s+of\s+)?(?:relevant\s+|professional\s+)?"
        r"experience(?:\s+(?:range|required|needed|level))?\s*[:=\-]?\s*)"
        r"(?P<duration>(?:at\s+least\s+|minimum(?:\s+of)?\s+|over\s+|more\s+than\s+)?"
        r"[-–]?\s*\d+\s*(?:[-–]|\bto\b)\s*\d+\s*\+?\s*(?:years?|yrs?\.?)|"
        r"(?:at\s+least\s+|minimum(?:\s+of)?\s+|over\s+|more\s+than\s+)?"
        r"[-–]?\s*\d+\s*\+?\s*(?:years?|yrs?\.?))",
        flags=re.IGNORECASE,
    )
    result, count = prefix_first.subn(lambda m: m.group("prefix") + label, result)
    changed |= count > 0

    # Case B: number comes first and is explicitly connected to experience.
    # Replaces whole numeric requirement phrase, preserving surrounding sentence.
    number_first = re.compile(
        r"\b(?:at\s+least\s+|minimum(?:\s+of)?\s+|more\s+than\s+|over\s+)?"
        r"\d+\s*(?:[-–]\s*\d+|\bto\b\s*\d+)?\s*\+?\s*(?:years?|yrs?\.?)"
        r"(?:\s+of)?\s+(?:(?:relevant|professional|related|hands-on|SAP)\s+)*experience\b",
        flags=re.IGNORECASE,
    )
    result, count = number_first.subn(f"{label} of experience", result)
    changed |= count > 0

    # Case C: "experience of 10 years", "experience: 10+ years", including
    # punctuation between the label and number (e.g. "Experience: -8-10 Years").
    experience_first = re.compile(
        r"(?P<prefix>\bexperience(?:\s+(?:range|required|needed|level))?\s*"
        r"(?:of|:|=|required:?|needed:?|minimum:?|at\s+least:?)?\s*)"
        r"(?P<duration>[-–]?\s*\d+\s*(?:[-–]\s*\d+|\bto\b\s*\d+)?\s*\+?\s*(?:years?|yrs?\.?))",
        flags=re.IGNORECASE,
    )
    result, count = experience_first.subn(lambda m: m.group("prefix") + label, result)
    changed |= count > 0

    # Case D: short variants where "yrs" and experience are adjacent.
    short = re.compile(
        r"\b(?:at\s+least\s+|minimum(?:\s+of)?\s+)?\d+\s*"
        r"(?:[-–]\s*\d+|\bto\b\s*\d+)?\s*\+?\s*yrs?\.?\s*"
        r"(?:of\s+)?(?:(?:relevant|professional|related|hands-on)\s+)?experience\b",
        flags=re.IGNORECASE,
    )
    result, count = short.subn(f"{label} of experience", result)
    changed |= count > 0

    return result, changed

# =========================================================
# SALARY
# =========================================================
def format_salary_number(val):
    try:
        f = float(val)
        if f.is_integer():
            return f"{int(f):,}"
        return f"{f:,.2f}".rstrip("0").rstrip(".")
    except (ValueError, TypeError):
        return str(val)


def format_salary_interval(interval):
    inv = str(interval or "").strip().lower()
    if inv in ("yearly", "year", "annually", "annual"):
        return "per year"
    elif inv in ("monthly", "month"):
        return "per month"
    elif inv in ("weekly", "week"):
        return "per week"
    elif inv in ("daily", "day"):
        return "per day"
    elif inv in ("hourly", "hour"):
        return "per hour"
    elif inv:
        return f"per {inv}" if not inv.startswith("per") else inv
    return ""


def clean_scientific_notation(text_val):
    if not text_val:
        return text_val
    def fix_sci(m):
        try:
            val = float(m.group(0))
            if val.is_integer():
                return f"{int(val):,}"
            return f"{val:,.2f}".rstrip("0").rstrip(".")
        except Exception:
            return m.group(0)

    res = re.sub(r"\b\d+(?:\.\d+)?[eE][+-]?\d+\b", fix_sci, str(text_val))
    res = re.sub(r"\bper\s+yearly\b", "per year", res, flags=re.IGNORECASE)
    res = re.sub(r"\bper\s+monthly\b", "per month", res, flags=re.IGNORECASE)
    return res


def salary(row):
    """Use structured salary data first, then salary details in the description."""
    low = value(row, "min_amount")
    high = value(row, "max_amount")
    currency = text(value(row, "currency"))
    interval = text(value(row, "interval"))

    try:
        if low != "" or high != "":
            if low != "" and high != "":
                amount = f"{format_salary_number(low)} - {format_salary_number(high)}"
            elif low != "":
                amount = f"{format_salary_number(low)}+"
            else:
                amount = f"Up to {format_salary_number(high)}"

            result = f"{currency} {amount}".strip()
            inv_str = format_salary_interval(interval)
            if inv_str:
                result += f" {inv_str}"
            return clean_scientific_notation(result)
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
            return clean_scientific_notation(match.group(1).strip())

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
    # User requested that every job be marked Full time, regardless of source data.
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
        jd_lines.append(f"Job Category: {module}")
    jd_lines.append("\nRoles & Responsibilities:\n")
    if jd_parts:
        jd_lines.extend(jd_parts)
    else:
        jd_lines.append(
            "The source did not clearly identify a separate responsibilities section. "
            "Refer to the original job posting."
        )
    if location:
        jd_lines.append(f"\nWork Location: {location}")
    if availability:
        jd_lines.append(f"Availability: {availability}")

    rd_lines = list(rd_parts)
    if rd_lines and (education or experience or skills or salary_value):
        rd_lines.append("")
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

    jd_result = format_description_sections("\n".join(jd_lines))
    rd_result = format_description_sections("\n".join(rd_lines))
    return jd_result, rd_result


# =========================================================
# SCRAPE — single-module or mixed-module mode
# =========================================================

def job_unique_key(job_dict):
    """Create a stable key for deduplicating the same listing across searches."""
    url = str(job_dict.get("job_url") or job_dict.get("job_url_direct") or "").strip().casefold()
    job_id = str(job_dict.get("id") or "").strip().casefold()
    if url:
        return ("url", url)
    if job_id:
        return ("id", job_id)
    return (
        "fallback",
        str(job_dict.get("title") or "").strip().casefold(),
        str(job_dict.get("company") or "").strip().casefold(),
        str(job_dict.get("location") or "").strip().casefold(),
    )


def build_search_locations(country):
    locations = [country]
    for city in get_top_it_cities(country):
        city_query = f"{city}, {country}"
        if city_query.casefold() not in {x.casefold() for x in locations}:
            locations.append(city_query)
    return locations


def job_is_in_target_country(job_location, target_country):
    """
    Strict location gate. Accept only a clear target-country name, a configured
    target-country city, or a known Malaysian state/territory when Malaysia is
    the target. Explicit foreign-country evidence always wins and rejects the
    listing. Blank/remote/ambiguous locations are rejected.
    """
    location_text = re.sub(r"\s+", " ", text(job_location)).strip().casefold()
    if not location_text:
        return False

    target_key = re.sub(r"\s+", " ", text(target_country)).strip().casefold()
    target_key = COUNTRY_ALIASES.get(target_key, target_key)

    # Catch explicit foreign-country names before accepting city/state matches.
    # This prevents a mixed or malformed location string from slipping through.
    foreign_country_names = {
        "france", "germany", "spain", "italy", "netherlands", "belgium",
        "switzerland", "austria", "portugal", "ireland", "poland", "sweden",
        "norway", "denmark", "finland", "czech republic", "romania", "greece",
        "united states", "usa", "united states of america", "canada", "mexico",
        "brazil", "argentina", "chile", "colombia", "united kingdom", "uk",
        "australia", "new zealand", "india", "pakistan", "bangladesh",
        "sri lanka", "nepal", "china", "japan", "south korea", "singapore",
        "indonesia", "thailand", "vietnam", "philippines", "taiwan",
        "hong kong", "united arab emirates", "uae", "saudi arabia", "qatar",
        "oman", "kuwait", "bahrain", "israel", "turkey", "south africa",
        "nigeria", "kenya", "egypt", "morocco",
    }
    # If target is one of these countries, do not reject its own name/alias.
    target_aliases = {target_key}
    for alias, canonical in COUNTRY_ALIASES.items():
        if canonical == target_key:
            target_aliases.add(alias)
    for country in foreign_country_names:
        if country in target_aliases:
            continue
        if re.search(r"(?<![a-z])" + re.escape(country) + r"(?![a-z])", location_text):
            return False

    # Accept an explicit target-country mention.
    for country_name in target_aliases:
        if re.search(r"(?<![a-z])" + re.escape(country_name) + r"(?![a-z])", location_text):
            return True

    # Job boards often provide only city names rather than country names.
    allowed_cities = COUNTRY_IT_CITIES.get(target_key, [])
    for city in allowed_cities:
        if re.search(r"(?<![a-z])" + re.escape(city.casefold()) + r"(?![a-z])", location_text):
            return True

    # Malaysia-specific state/territory names returned by some job boards.
    if target_key == "malaysia":
        malaysia_regions = [
            "selangor", "penang", "pulau pinang", "johor", "putrajaya",
            "sabah", "sarawak", "perak", "melaka", "malacca",
            "negeri sembilan", "pahang", "kedah", "kelantan",
            "terengganu", "perlis", "kuala lumpur", "labuan",
        ]
        for region in malaysia_regions:
            if re.search(r"(?<![a-z])" + re.escape(region) + r"(?![a-z])", location_text):
                return True

    # Do not trust generic "Remote", missing, or unrecognized location values.
    return False


def scrape_for_modules(
    module_names,
    per_module_target,
    location=None,
    sites=None,
    hours_old=None,
    max_searches_per_platform=None,
    is_cancelled=None,
    on_progress=None,
):
    """Collect up to per_module_target unique jobs for each module.

    Parameters
    ----------
    module_names : list[str]
        Categories/modules to scrape.
    per_module_target : int
        Maximum jobs to collect per module.
    location : str, optional
        Target country. Defaults to LOCATION constant.
    sites : list[str], optional
        Job platforms to query. Defaults to SITES.
    hours_old : int, optional
        Posting freshness window in hours. Defaults to HOURS_OLD.
    max_searches_per_platform : int, optional
        Per-module per-platform call cap. Defaults to MAX_SEARCHES_PER_PLATFORM.
    is_cancelled : callable, optional
        Predicate returning True if execution should be stopped immediately.
    on_progress : callable, optional
        Callback invoked as on_progress(total_collected, counts_dict, collected_list)
        whenever new jobs are collected.
    """
    _location = location if location is not None else LOCATION
    _sites = list(sites) if sites is not None else list(SITES)
    _hours_old = hours_old if hours_old is not None else HOURS_OLD
    _max_per_platform = (
        max_searches_per_platform
        if max_searches_per_platform is not None
        else MAX_SEARCHES_PER_PLATFORM
    )

    locations = build_search_locations(_location)
    collected = []
    global_seen = set()
    counts = {normalize_module_name(m): 0 for m in module_names}
    total_platform_call_counts = {site: 0 for site in _sites}
    platform_counts_by_module = {}

    print(f"Location: {_location}")
    print(f"Platforms: {', '.join(_sites)} | Lookback: {_hours_old} hours")
    print(f"Mode: {'MIXED MODULES' if MULTI_MODULE_MODE else 'SINGLE MODULE'}")
    print(f"Search locations: {', '.join(locations)}")

    for module_name in module_names:
        if is_cancelled and is_cancelled():
            print(f"Cancellation requested. Halting module {module_name} early.")
            break
        # Reset the per-platform search budget for EVERY module.
        platform_call_counts = {site: 0 for site in _sites}
        module_key = normalize_module_name(module_name)
        rule = module_rule(module_name)
        search_terms = list(dict.fromkeys(rule["search_terms"]))
        module_seen = set()
        print(f"\n{'=' * 55}\nModule: {module_name} | Target: {per_module_target}\nSearch terms: {', '.join(search_terms)}")

        # Search one module at a time. Stop searching that module once its own
        # target is met, then continue to the next module.
        attempts = [(term, loc, site) for site in _sites for loc in locations for term in search_terms]
        for attempt_number, (search_term, search_location, search_site) in enumerate(attempts, start=1):
            if is_cancelled and is_cancelled():
                print(f"Cancellation requested. Halting module {module_name} early.")
                break
            if counts[module_key] >= per_module_target:
                print(f"Target reached for {module_name}: {counts[module_key]}/{per_module_target}")
                break
            if platform_call_counts[search_site] >= _max_per_platform:
                continue

            remaining = per_module_target - counts[module_key]
            platform_call_counts[search_site] += 1
            total_platform_call_counts[search_site] += 1
            print(
                f"\n[{module_name}] Search {attempt_number}/{len(attempts)}: "
                f"platform={search_site!r} ({platform_call_counts[search_site]}/{_max_per_platform}), "
                f"term={search_term!r}, location={search_location!r}, remaining={remaining}"
            )
            try:
                attempt_jobs = scrape_jobs(
                    site_name=search_site,
                    search_term=search_term,
                    location=search_location,
                    results_wanted=min(max(remaining, 10), 25),
                    hours_old=_hours_old,
                    country_indeed=_location,
                    fetch_description=True,
                    verbose=2,
                )
            except Exception as exc:
                print(f"[{module_name}] Search batch failed: {exc}")
                continue

            if is_cancelled and is_cancelled():
                print(f"Cancellation requested right after batch completed. Halting.")
                break

            if attempt_jobs is None or attempt_jobs.empty:
                print(f"[{module_name}] This batch returned 0 jobs.")
                continue

            before_location_filter = len(attempt_jobs)
            location_col = attempt_jobs["location"] if "location" in attempt_jobs.columns else pd.Series("", index=attempt_jobs.index)
            country_mask = [job_is_in_target_country(loc, _location) for loc in location_col.fillna("")]
            attempt_jobs = attempt_jobs.loc[country_mask].copy()
            print(
                f"[{module_name}] Country filter ({_location}): kept {len(attempt_jobs)} "
                f"of {before_location_filter} jobs; rejected {before_location_filter - len(attempt_jobs)} "
                "with foreign or unverified locations."
            )
            if attempt_jobs.empty:
                continue

            before_filter = len(attempt_jobs)
            title_col = attempt_jobs["title"] if "title" in attempt_jobs.columns else pd.Series("", index=attempt_jobs.index)
            desc_col = attempt_jobs["description"] if "description" in attempt_jobs.columns else pd.Series("", index=attempt_jobs.index)
            skills_col = attempt_jobs["skills"] if "skills" in attempt_jobs.columns else pd.Series("", index=attempt_jobs.index)
            relevance_mask = [
                is_module_relevant(t, d, module_name, sk)
                for t, d, sk in zip(title_col.fillna(""), desc_col.fillna(""), skills_col.fillna(""))
            ]
            attempt_jobs = attempt_jobs.loc[relevance_mask]
            print(f"[{module_name}] Relevance filter: kept {len(attempt_jobs)} of {before_filter} jobs.")

            added = 0
            for _, job_row in attempt_jobs.iterrows():
                if is_cancelled and is_cancelled():
                    break
                job_dict = job_row.to_dict()
                key = job_unique_key(job_dict)
                if key in module_seen or key in global_seen:
                    continue
                module_seen.add(key)
                global_seen.add(key)
                job_dict["_module_assigned"] = module_name
                job_dict["_search_term_used"] = search_term
                job_dict["_search_location_used"] = search_location
                job_dict["_search_platform_used"] = search_site
                collected.append(job_dict)
                counts[module_key] += 1
                added += 1
                if on_progress:
                    try:
                        on_progress(len(collected), counts, collected)
                    except Exception as pe:
                        print(f"Progress callback warning: {pe}")
                if counts[module_key] >= per_module_target:
                    break

            print(f"[{module_name}] Added {added} new jobs; module total {counts[module_key]}/{per_module_target}; mixed total {len(collected)}.")

        platform_counts_by_module[module_name] = platform_call_counts.copy()
        print(f"[{module_name}] Platform calls this module: " + ", ".join(
            f"{site}={calls}/{_max_per_platform}"
            for site, calls in platform_call_counts.items()
        ))
        if counts[module_key] < per_module_target:
            print(f"WARNING: {module_name} shortfall: {counts[module_key]}/{per_module_target}. All platform budgets for this module were exhausted.")

    print("\nTOTAL PLATFORM SEARCH CALLS (across all modules)")
    for site, calls in total_platform_call_counts.items():
        print(f"  {site}: {calls}")
    print("\nMODULE TOTALS")
    for module_name in module_names:
        print(f"  {module_name}: {counts[normalize_module_name(module_name)]}/{per_module_target}")
    return collected, counts


# Keep the same 24-field structure/order as the original template.
# Defined at module level so scraper_wrapper can import it.
TEMPLATE_HEADERS = [
    "id", "job_title", "category", "sub", "type", "company_logo",
    "company_name", "exp", "salary", "vacancy", "availabilty", "skills",
    "j_discriptin", "r_discriptin", "email", "mobile", "company_location",
    "city", "added_on", "module", "postBy", "status", "main_status",
    "education",
]


def main():
    if MULTI_MODULE_MODE:
        ACTIVE_MODULES = MIXED_MODULES
        PER_MODULE_TARGET = JOBS_PER_MODULE
        print(f"Mixed-module mode ON: target {JOBS_PER_MODULE} jobs for each of {len(MIXED_MODULES)} modules (up to {JOBS_PER_MODULE * len(MIXED_MODULES)} total).")
    else:
        ACTIVE_MODULES = [MODULE]
        PER_MODULE_TARGET = RESULTS_WANTED
        print(f"Single-module mode: searching {MODULE}, target {RESULTS_WANTED} jobs.")

    collected_jobs, module_counts = scrape_for_modules(ACTIVE_MODULES, PER_MODULE_TARGET)

    if not collected_jobs:
        print("No jobs found after all configured search batches. Try another source or query.")
        raise SystemExit(0)

    jobs = pd.DataFrame(collected_jobs).reset_index(drop=True)
    if MULTI_MODULE_MODE:
        print(f"\nCollected {len(jobs)} unique jobs across {len(ACTIVE_MODULES)} modules; theoretical target is {JOBS_PER_MODULE * len(ACTIVE_MODULES)}.")
    else:
        jobs = jobs.head(RESULTS_WANTED).reset_index(drop=True)
        print(f"\nCollected {len(jobs)} unique jobs for {MODULE}.")
        if len(jobs) < RESULTS_WANTED:
            print(f"Target shortfall: {RESULTS_WANTED - len(jobs)} jobs. All configured search batches were attempted.")

    # Optional title-only SAP filter.
    if SAP_TITLE_ONLY:
        before_filter = len(jobs)
        title_series = jobs["title"] if "title" in jobs.columns else pd.Series("", index=jobs.index)
        jobs = jobs[title_series.fillna("").astype(str).str.contains(
            r"\bSAP\b", case=False, regex=True
        )].copy()
        print(f"SAP title filter ON: kept {len(jobs)} of {before_filter} jobs.")
    else:
        print("SAP title filter OFF: keeping jobs regardless of whether title contains SAP.")

    if jobs.empty:
        print("No jobs remain after title filtering. Set SAP_TITLE_ONLY = False or broaden the search.")
        raise SystemExit(0)

    # Assign a synthetic 0–3-year experience bucket to every scraped listing.
    # This label is for dataset grouping only; it is not the employer's verified requirement.
    jobs = jobs.copy()
    random.seed()  # Use a fresh random assignment on each run.
    jobs["_normalized_experience"] = [
        normalize_experience(
            value(job, "experience_range", "experience", "years_experience", "job_level"),
            clean_description(value(job, "description")),
        )
        for _, job in jobs.iterrows()
    ]
    print(
        f"Synthetic experience labels assigned to all {len(jobs)} jobs "
        "using random buckets from 0 to 3 years."
    )


    # =========================================================
    # MAP JOBS AND EXPORT DIRECTLY TO CSV
    # =========================================================
    today = datetime.now().strftime("%d/%m/%Y")

    output_headers = list(TEMPLATE_HEADERS)
    if INCLUDE_JOB_LINK:
        output_headers.append("job_link")

    records = []

    for index, (_, job) in enumerate(jobs.iterrows(), start=1):
        title = text(value(job, "title"))
        company = text(value(job, "company"))
        location = text(value(job, "location"))
        description = clean_description(value(job, "description"))
        raw_experience = value(
            job,
            "experience_range",
            "experience",
            "years_experience",
            "job_level",
        )
        experience = text(value(job, "_normalized_experience"))
        education = text(value(job, "education"))

        # Only change the JD if it already explicitly mentions a numeric experience duration.
        # If no such mention exists, leave the description untouched.
        description, experience_mentioned_in_jd = replace_experience_in_description(
            description, experience
        )

        job_module = text(value(job, "_module_assigned")) or MODULE
        skills = extract_skills(
            title=title,
            description=description,
            module=job_module,
            existing_skills=value(job, "skills"),
        )
        salary_value = salary(job)
        vacancy = get_vacancy(job)
        availability = "Full time"

        jd, rd = build_jd_rd(
            description=description,
            title=title,
            company=company,
            module=job_module,
            location=location,
            skills=skills,
            experience="",  # Avoid inventing a verified employer requirement.
            salary_value=salary_value,
            education=education,
            availability=availability,
        )

        # Explicitly check BOTH generated fields. Replace numeric experience phrases
        # only when a duration is already mentioned in that field. Use the same
        # random label as the exp column so the fields remain consistent.
        jd, jd_experience_changed = replace_experience_in_description(jd, experience)
        rd, rd_experience_changed = replace_experience_in_description(rd, experience)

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
            "availabilty": "Full time",
            "skills": skills,
            "j_discriptin": jd,
            "r_discriptin": rd,
            "email": text(value(job, "emails")),
            "mobile": "",
            "company_location": location,
            "city": location.split(",")[0].strip() if location else "",
            "added_on": today,
            "module": job_module,
            "postBy": "",
            "status": 1,
            "main_status": 1,
            "education": education,
        }
        if INCLUDE_JOB_LINK:
            record["job_link"] = text(value(job, "job_url", "job_url_direct"))

        # Strip characters that are invalid in Excel-compatible text fields.
        record = {
            key: ILLEGAL_CHARACTERS_RE.sub("", val) if isinstance(val, str) else val
            for key, val in record.items()
        }
        records.append(record)

    # Write CSV directly; ensure output directory exists if a folder is configured.
    df = pd.DataFrame(records, columns=output_headers)
    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUTPUT_FILE, index=False, encoding="utf-8-sig")

    print("=" * 55)
    print(f"Successfully saved {len(jobs)} jobs!")
    print(f"Output file: {OUTPUT_FILE.resolve()}")
    print(f"Mode: {'MIXED MODULES' if MULTI_MODULE_MODE else 'SINGLE MODULE'}")
    if MULTI_MODULE_MODE:
        print(f"Per-module target: {JOBS_PER_MODULE}")
        print(f"Modules: {', '.join(MIXED_MODULES)}")
    else:
        print(f"Module: {MODULE}")
    print(f"Location: {LOCATION}")
    print("Output format: CSV (no XLSX output)")
    print("Job link column: " + ("ON" if INCLUDE_JOB_LINK else "OFF"))
    print("Salary fallback: Not disclosed")
    print("Vacancy fallback: 1")
    print("Availability: Full time for every job")
    print("Experience column: random synthetic 0–3-year label for each job")
    print("JD and RD: both checked for explicit numeric experience durations")
    print("Only existing experience phrases are replaced with the same synthetic exp label")
    print("Descriptions without an explicit experience duration remain unchanged")
    print(f"Columns written: {len(output_headers)}")
    print("JD and RD processed separately.")
    print("=" * 55)


if __name__ == "__main__":
    main()

