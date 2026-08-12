"""Guessing a country for a file nobody has told us about.

NOT part of the product flow. In the real flow the front end asks the user which
country the document is from, and that answer goes straight into
`stages.run_extraction(pdf, country)` — see pipeline/stages.py.

This exists for the two runners in this repo that have no user to ask: `cli/demo.py`
and the `--corpus` sweep in `cli/reports.py`, which walk a folder of annex PDFs
unattended. It guesses from the document's language first (French and Turkish are
unambiguous) and its file name second, and returns None when it cannot tell.
"""
import re
import pathlib

from pipeline.ingestion import azure_cache

# keyword in filename (or its parenthetical) -> template country
_COUNTRY_KW = {"ireland": "ireland", "laos": "laos", "turkey": "turkey",
               "uk": "turkey", "romania": "romania", "latvia": "laos",
               "france": "france", "french": "france", "polynesia": "france",
               "pacific": "france", "russia": "russia", "indonesia": "indonesia"}


def infer_country(pdf_path):
    """Pick the template country for an annex file: language of the content first
    (French / Turkish are unambiguous), then a '(Country)' annotation, then the
    base filename."""
    try:
        content = azure_cache.analyze(str(pdf_path), from_cache_only=True).get("content", "")
        if "MODALITÉ" in content or "Gamme complète" in content:
            return "france"
        if "ÜRÜNLER" in content or "ISKONTO" in content:
            return "turkey"
    except Exception:
        pass
    name = pathlib.Path(str(pdf_path)).stem.lower()
    m = re.search(r"\(([^)]+)\)", name)
    for scope in ([m.group(1)] if m else []) + [name]:
        for kw, c in _COUNTRY_KW.items():
            if kw in scope:
                return c
    return None
