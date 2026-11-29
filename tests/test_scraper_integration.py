"""tests/test_scraper_integration.py
=====================================
Integration tests for the refactored JobSpy scraper.

Run with:   python3 -m unittest tests/test_scraper_integration.py

None of these tests perform live network scraping.
"""

import inspect
import sys
import threading
import types
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

# Ensure current working directory is on sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

# ---------------------------------------------------------------------------
# Helpers — synthetic job row factory
# ---------------------------------------------------------------------------
FAKE_JOB = {
    "id": "job-001",
    "title": "SAP FICO Consultant",
    "company": "Acme Corp",
    "location": "Bengaluru, India",
    "description": (
        "We need an SAP FICO expert with 10 years of experience in "
        "General Ledger and Accounts Payable."
    ),
    "skills": "SAP FICO, SAP FI, General Ledger",
    "min_amount": None,
    "max_amount": None,
    "currency": None,
    "interval": None,
    "emails": None,
    "job_url": "https://example.com/job/001",
    "job_url_direct": None,
    "education": "Bachelor's in Finance",
    "_module_assigned": "SAP FICO",
    "_search_term_used": "SAP FICO",
    "_search_location_used": "India",
    "_search_platform_used": "linkedin",
    "_normalized_experience": "1-3 years",
}


def _make_fake_df():
    """Return a one-row DataFrame that looks like a JobSpy result."""
    import pandas as pd
    return pd.DataFrame([FAKE_JOB])


# ---------------------------------------------------------------------------
# Test 1 — Importing the scraper does NOT trigger scraping
# ---------------------------------------------------------------------------
class TestImportSafety(unittest.TestCase):
    def test_import_does_not_call_scrape_jobs(self):
        """Importing the scraper module must not invoke scrape_jobs."""
        scrape_called = []

        mock_scrape = MagicMock(side_effect=lambda **kw: scrape_called.append(kw))

        orig_jobspy = sys.modules.get("jobspy")
        fake_jobspy = types.ModuleType("jobspy")
        fake_jobspy.scrape_jobs = mock_scrape  # type: ignore
        sys.modules["jobspy"] = fake_jobspy

        saved_modules = {k: v for k, v in sys.modules.items() if "jobspy_skills_based" in k}
        try:
            for mod_name in list(saved_modules):
                del sys.modules[mod_name]

            import jobspy_skills_based_module_filter_country_strict_fixed as scraper  # noqa: F401

            self.assertEqual(
                scrape_called, [],
                "scrape_jobs was called during module import — import is NOT safe!",
            )
        finally:
            if orig_jobspy is not None:
                sys.modules["jobspy"] = orig_jobspy
            else:
                sys.modules.pop("jobspy", None)
            sys.modules.update(saved_modules)

    def test_template_headers_accessible_at_module_level(self):
        """TEMPLATE_HEADERS must be importable without triggering execution."""
        import jobspy_skills_based_module_filter_country_strict_fixed as scraper
        self.assertIsInstance(scraper.TEMPLATE_HEADERS, list)
        self.assertIn("job_title", scraper.TEMPLATE_HEADERS)
        self.assertIn("j_discriptin", scraper.TEMPLATE_HEADERS)
        self.assertEqual(len(scraper.TEMPLATE_HEADERS), 24)

    def test_main_function_exists(self):
        """main() must exist and be callable."""
        import jobspy_skills_based_module_filter_country_strict_fixed as scraper
        self.assertTrue(callable(scraper.main))

    def test_scrape_for_modules_is_callable(self):
        """scrape_for_modules must be callable and accept explicit kwargs."""
        import jobspy_skills_based_module_filter_country_strict_fixed as scraper
        sig = inspect.signature(scraper.scrape_for_modules)
        params = set(sig.parameters)
        for expected in ("location", "sites", "hours_old", "max_searches_per_platform"):
            self.assertIn(expected, params, f"Missing explicit param: {expected}")


# ---------------------------------------------------------------------------
# Test 2 — scrape_for_modules accepts explicit params (no network needed)
# ---------------------------------------------------------------------------
class TestScrapeForModulesParams(unittest.TestCase):
    @patch("jobspy_skills_based_module_filter_country_strict_fixed.scrape_jobs")
    def test_explicit_params_override_globals(self, mock_scrape_jobs):
        """scrape_for_modules must use explicit location/sites/hours_old kwargs."""
        import jobspy_skills_based_module_filter_country_strict_fixed as scraper

        mock_scrape_jobs.return_value = _make_fake_df()

        custom_location = "Singapore"
        custom_sites = ["linkedin"]
        custom_hours = 48

        scraper.scrape_for_modules(
            module_names=["SAP FICO"],
            per_module_target=1,
            location=custom_location,
            sites=custom_sites,
            hours_old=custom_hours,
        )

        self.assertTrue(mock_scrape_jobs.called, "scrape_jobs was never called.")
        call_kwargs = mock_scrape_jobs.call_args.kwargs

        self.assertEqual(call_kwargs.get("country_indeed"), custom_location)
        self.assertEqual(call_kwargs.get("hours_old"), custom_hours)
        self.assertEqual(call_kwargs.get("site_name"), custom_sites[0])


# ---------------------------------------------------------------------------
# Test 3 — CSV output columns match TEMPLATE_HEADERS
# ---------------------------------------------------------------------------
class TestCSVOutputColumns(unittest.TestCase):
    @patch("jobspy_skills_based_module_filter_country_strict_fixed.scrape_jobs")
    def test_csv_has_correct_24_columns(self, mock_scrape_jobs):
        """Output CSV must contain exactly the 24 TEMPLATE_HEADERS columns."""
        import tempfile
        import pandas as pd
        import jobspy_skills_based_module_filter_country_strict_fixed as scraper
        from scraper_wrapper import run_scraper

        mock_scrape_jobs.return_value = _make_fake_df()

        with tempfile.TemporaryDirectory() as tmpdir:
            out = Path(tmpdir) / "test_out.csv"
            run_scraper(
                modules=["SAP FICO"],
                location="India",
                jobs_per_module=1,
                output_file=out,
                include_job_link=False,
            )
            df = pd.read_csv(out, encoding="utf-8-sig")

        self.assertEqual(set(df.columns), set(scraper.TEMPLATE_HEADERS))
        self.assertEqual(len(df.columns), 24)

    @patch("jobspy_skills_based_module_filter_country_strict_fixed.scrape_jobs")
    def test_csv_has_25_columns_with_job_link(self, mock_scrape_jobs):
        """When include_job_link=True, CSV must have 25 columns."""
        import tempfile
        import pandas as pd
        from scraper_wrapper import run_scraper

        mock_scrape_jobs.return_value = _make_fake_df()

        with tempfile.TemporaryDirectory() as tmpdir:
            out = Path(tmpdir) / "test_out_link.csv"
            run_scraper(
                modules=["SAP FICO"],
                location="India",
                jobs_per_module=1,
                output_file=out,
                include_job_link=True,
            )
            df = pd.read_csv(out, encoding="utf-8-sig")

        self.assertIn("job_link", df.columns)
        self.assertEqual(len(df.columns), 25)


# ---------------------------------------------------------------------------
# Test 4 — Concurrent runs do not share config or overwrite each other's files
# ---------------------------------------------------------------------------
class TestConcurrencyIsolation(unittest.TestCase):
    @patch("jobspy_skills_based_module_filter_country_strict_fixed.scrape_jobs")
    def test_concurrent_runs_use_separate_output_files(self, mock_scrape_jobs):
        """Two concurrent run_scraper() calls must write to different files."""
        import tempfile
        from scraper_wrapper import run_scraper

        def dynamic_fake_df(*args, **kwargs):
            loc = kwargs.get("country_indeed", "India")
            term = kwargs.get("search_term", "SAP FICO")
            loc_str = "Singapore, Singapore" if loc == "Singapore" else "Bengaluru, India"
            job = dict(FAKE_JOB)
            job["location"] = loc_str
            job["title"] = f"{term} Consultant"
            job["description"] = f"We need a {term} expert with 10 years experience."
            job["skills"] = f"{term}, SAP"
            import pandas as pd
            return pd.DataFrame([job])

        mock_scrape_jobs.side_effect = dynamic_fake_df

        results = {}
        errors = {}

        def worker(name, output_file, modules, location):
            try:
                results[name] = run_scraper(
                    modules=modules,
                    location=location,
                    jobs_per_module=1,
                    output_file=output_file,
                )
            except Exception as exc:
                errors[name] = exc

        with tempfile.TemporaryDirectory() as tmpdir:
            path_a = Path(tmpdir) / "run_a.csv"
            path_b = Path(tmpdir) / "run_b.csv"

            t1 = threading.Thread(target=worker, args=("a", path_a, ["SAP FICO"], "India"))
            t2 = threading.Thread(target=worker, args=("b", path_b, ["SAP MM"], "Singapore"))
            t1.start()
            t2.start()
            t1.join()
            t2.join()

            if errors:
                self.fail(f"Worker raised: {errors}")

            self.assertTrue(path_a.exists(), "run_a.csv was not created")
            self.assertTrue(path_b.exists(), "run_b.csv was not created")


# ---------------------------------------------------------------------------
# Test 5 — TEMPLATE_HEADERS module-level list is never mutated
# ---------------------------------------------------------------------------
class TestHeaderImmutability(unittest.TestCase):
    @patch("jobspy_skills_based_module_filter_country_strict_fixed.scrape_jobs")
    def test_template_headers_not_mutated_by_run(self, mock_scrape_jobs):
        """run_scraper(include_job_link=True) must not append to TEMPLATE_HEADERS."""
        import tempfile
        import jobspy_skills_based_module_filter_country_strict_fixed as scraper
        from scraper_wrapper import BASE_TEMPLATE_HEADERS, run_scraper

        mock_scrape_jobs.return_value = _make_fake_df()
        original_len = len(scraper.TEMPLATE_HEADERS)

        with tempfile.TemporaryDirectory() as tmpdir:
            out = Path(tmpdir) / "mut_test.csv"
            run_scraper(
                modules=["SAP FICO"],
                location="India",
                jobs_per_module=1,
                output_file=out,
                include_job_link=True,
            )

        self.assertEqual(
            len(scraper.TEMPLATE_HEADERS), original_len,
            "TEMPLATE_HEADERS was mutated by run_scraper()!",
        )
        self.assertEqual(
            len(BASE_TEMPLATE_HEADERS), original_len,
            "BASE_TEMPLATE_HEADERS in wrapper was mutated!",
        )


# ---------------------------------------------------------------------------
# Test 6 — Wrapper raises ValueError on bad inputs, not SystemExit
# ---------------------------------------------------------------------------
class TestWrapperValidation(unittest.TestCase):
    def test_empty_modules_raises_value_error(self):
        from scraper_wrapper import run_scraper
        with self.assertRaises(ValueError):
            run_scraper(modules=[], location="India")

    def test_unsupported_location_raises_value_error(self):
        from scraper_wrapper import run_scraper
        with self.assertRaises(ValueError):
            run_scraper(modules=["SAP FICO"], location="Mars")


# ---------------------------------------------------------------------------
# Test 7 — Pure helper functions produce correct output without network
# ---------------------------------------------------------------------------
class TestPureHelpers(unittest.TestCase):
    def test_text_handles_none_nan_and_string(self):
        from jobspy_skills_based_module_filter_country_strict_fixed import text
        import math
        self.assertEqual(text(None), "")
        self.assertEqual(text(math.nan), "")
        self.assertEqual(text("  hello  "), "hello")
        self.assertEqual(text(42), "42")

    def test_clean_description_strips_markdown(self):
        from jobspy_skills_based_module_filter_country_strict_fixed import clean_description
        self.assertEqual(clean_description("**bold** and __underline__"), "bold and underline")
        raw_escaped = r"Consultant\-L2 with Incident \& Service Management, C\+\+ and * Bullet item"
        expected = "Consultant-L2 with Incident & Service Management, C++ and\n* Bullet item"
        self.assertEqual(clean_description(raw_escaped), expected)

    def test_salary_formatting_avoids_scientific_notation(self):
        from jobspy_skills_based_module_filter_country_strict_fixed import salary
        res1 = salary({"max_amount": 1200000, "currency": "INR", "interval": "yearly"})
        self.assertEqual(res1, "INR Up to 1,200,000 per year")

        res2 = salary({"min_amount": 1000000, "max_amount": 2300000, "currency": "INR", "interval": "yearly"})
        self.assertEqual(res2, "INR 1,000,000 - 2,300,000 per year")

        res3 = salary({"min_amount": 50000, "currency": "INR", "interval": "monthly"})
        self.assertEqual(res3, "INR 50,000+ per month")

        res4 = salary({"max_amount": "1.2e+06", "currency": "INR", "interval": "yearly"})
        self.assertEqual(res4, "INR Up to 1,200,000 per year")

    def test_normalize_experience_returns_valid_bucket(self):
        from jobspy_skills_based_module_filter_country_strict_fixed import (
            normalize_experience, EXPERIENCE_BUCKETS,
        )
        for _ in range(20):
            result = normalize_experience()
            self.assertIn(result, EXPERIENCE_BUCKETS)

    def test_replace_experience_modifies_text(self):
        from jobspy_skills_based_module_filter_country_strict_fixed import (
            replace_experience_in_description,
        )
        jd = "We require 8 years of experience in SAP."
        result, changed = replace_experience_in_description(jd, "1-2 years")
        self.assertTrue(changed)
        self.assertIn("1-2 years", result)

    def test_replace_experience_leaves_untouched_text(self):
        from jobspy_skills_based_module_filter_country_strict_fixed import (
            replace_experience_in_description,
        )
        jd = "We need an SAP FICO consultant."
        result, changed = replace_experience_in_description(jd, "1-2 years")
        self.assertFalse(changed)
        self.assertEqual(result, jd)

    def test_job_is_in_target_country_india(self):
        from jobspy_skills_based_module_filter_country_strict_fixed import (
            job_is_in_target_country,
        )
        self.assertTrue(job_is_in_target_country("Bengaluru, India", "India"))
        self.assertTrue(job_is_in_target_country("Hyderabad", "India"))
        self.assertFalse(job_is_in_target_country("London, UK", "India"))
        self.assertFalse(job_is_in_target_country("", "India"))

    def test_module_rule_returns_expected_keys(self):
        from jobspy_skills_based_module_filter_country_strict_fixed import module_rule
        rule = module_rule("SAP FICO")
        self.assertIn("search_terms", rule)
        self.assertIn("include", rule)
        self.assertIn("skills", rule)

    def test_is_module_relevant_positive(self):
        from jobspy_skills_based_module_filter_country_strict_fixed import is_module_relevant
        self.assertTrue(
            is_module_relevant(
                "SAP FICO Consultant",
                "Experience in SAP FICO General Ledger required.",
                "SAP FICO",
            )
        )

    def test_is_module_relevant_negative(self):
        from jobspy_skills_based_module_filter_country_strict_fixed import is_module_relevant
        self.assertFalse(
            is_module_relevant(
                "Python Developer",
                "Django, REST API, PostgreSQL required.",
                "SAP FICO",
            )
        )


# ---------------------------------------------------------------------------
# Test 8 — Location Normalization (State Abbreviation Expansion)
# ---------------------------------------------------------------------------
class TestLocationNormalization(unittest.TestCase):
    def test_state_abbreviation_expansion_all_required(self):
        from scraper_wrapper import normalize_location

        cases = [
            ("KA, India", "Karnataka, India"),
            ("MH, India", "Maharashtra, India"),
            ("TS, India", "Telangana, India"),
            ("UP, India", "Uttar Pradesh, India"),
            ("TN, India", "Tamil Nadu, India"),
            ("AP, India", "Andhra Pradesh, India"),
            ("DL, India", "Delhi, India"),
            ("GJ, India", "Gujarat, India"),
            ("RJ, India", "Rajasthan, India"),
            ("HR, India", "Haryana, India"),
            ("PB, India", "Punjab, India"),
            ("WB, India", "West Bengal, India"),
            ("KL, India", "Kerala, India"),
            ("MP, India", "Madhya Pradesh, India"),
            ("BR, India", "Bihar, India"),
            ("OD, India", "Odisha, India"),
            ("OR, India", "Odisha, India"),
            ("JH, India", "Jharkhand, India"),
            ("CG, India", "Chhattisgarh, India"),
            ("UK, India", "Uttarakhand, India"),
            ("HP, India", "Himachal Pradesh, India"),
            ("GA, India", "Goa, India"),
        ]
        for input_loc, expected in cases:
            with self.subTest(input_loc=input_loc):
                self.assertEqual(normalize_location(input_loc), expected)

    def test_city_preservation(self):
        from scraper_wrapper import normalize_location

        cases = [
            ("Bengaluru, KA, India", "Bengaluru, Karnataka, India"),
            ("Mumbai, MH, India", "Mumbai, Maharashtra, India"),
            ("Hyderabad, TS, India", "Hyderabad, Telangana, India"),
            ("Noida, UP, India", "Noida, Uttar Pradesh, India"),
            ("Chennai, TN, India", "Chennai, Tamil Nadu, India"),
            ("Gurugram, HR, India", "Gurugram, Haryana, India"),
            ("Dehradun, UK, India", "Dehradun, Uttarakhand, India"),
            ("Panaji, GA, India", "Panaji, Goa, India"),
        ]
        for input_loc, expected in cases:
            with self.subTest(input_loc=input_loc):
                self.assertEqual(normalize_location(input_loc), expected)

    def test_state_only_without_inventing_city(self):
        from scraper_wrapper import normalize_location

        self.assertEqual(normalize_location("KA, India"), "Karnataka, India")
        self.assertEqual(normalize_location("MH, India"), "Maharashtra, India")
        self.assertEqual(normalize_location("TS, India"), "Telangana, India")
        self.assertEqual(normalize_location("UP, India"), "Uttar Pradesh, India")
        self.assertEqual(normalize_location("KA"), "Karnataka")
        self.assertEqual(normalize_location("MH"), "Maharashtra")

    def test_missing_and_unrecognized_locations(self):
        from scraper_wrapper import normalize_location

        self.assertEqual(normalize_location(None), "")
        self.assertEqual(normalize_location(""), "")
        self.assertEqual(normalize_location("   "), "")
        self.assertEqual(normalize_location("Unknown Location"), "Unknown Location")

    def test_international_locations_preserved(self):
        from scraper_wrapper import normalize_location

        self.assertEqual(normalize_location("London, UK"), "London, UK")
        self.assertEqual(normalize_location("Bristol, UK"), "Bristol, UK")
        self.assertEqual(normalize_location("Atlanta, GA, USA"), "Atlanta, GA, USA")
        self.assertEqual(normalize_location("Portland, OR, USA"), "Portland, OR, USA")
        self.assertEqual(normalize_location("Singapore, Singapore"), "Singapore, Singapore")
        self.assertEqual(normalize_location("Toronto, Canada"), "Toronto, Canada")
        self.assertEqual(normalize_location("Paris, France"), "Paris, France")
        self.assertEqual(normalize_location("Sydney, Australia"), "Sydney, Australia")

    def test_idempotent_normalization(self):
        from scraper_wrapper import normalize_location

        self.assertEqual(
            normalize_location("Bengaluru, Karnataka, India"),
            "Bengaluru, Karnataka, India",
        )
        self.assertEqual(
            normalize_location("Karnataka, India"),
            "Karnataka, India",
        )

    @patch("jobspy_skills_based_module_filter_country_strict_fixed.scrape_jobs")
    def test_run_scraper_writes_normalized_location_and_no_invented_city(self, mock_scrape_jobs):
        import tempfile
        import pandas as pd
        from scraper_wrapper import run_scraper

        # Synthetic job with abbreviated state and no city
        job_state_only = dict(FAKE_JOB)
        job_state_only["location"] = "KA, India"

        # Synthetic job with city and abbreviated state
        job_with_city = dict(FAKE_JOB)
        job_with_city["id"] = "job-002"
        job_with_city["job_url"] = "https://example.com/job/002"
        job_with_city["location"] = "Bengaluru, KA, India"

        mock_scrape_jobs.return_value = pd.DataFrame([job_state_only, job_with_city])

        with tempfile.TemporaryDirectory() as tmpdir:
            out = Path(tmpdir) / "location_test.csv"
            run_scraper(
                modules=["SAP FICO"],
                location="India",
                jobs_per_module=2,
                output_file=out,
            )
            df = pd.read_csv(out, encoding="utf-8-sig")

        # Row 1: KA, India -> Karnataka, India, city should not be invented
        self.assertEqual(df.iloc[0]["company_location"], "Karnataka, India")
        self.assertTrue(pd.isna(df.iloc[0]["city"]) or df.iloc[0]["city"] == "")

        # Row 2: Bengaluru, KA, India -> Bengaluru, Karnataka, India, city is preserved
        self.assertEqual(df.iloc[1]["company_location"], "Bengaluru, Karnataka, India")
        self.assertEqual(df.iloc[1]["city"], "Bengaluru")



if __name__ == "__main__":
    unittest.main(verbosity=2)
