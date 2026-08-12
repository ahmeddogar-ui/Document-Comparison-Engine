"""Every path, threshold and tolerance the pipeline uses, in one place.

Values are exactly those the modules carried before; this file only gathers them
so a reader can see the whole tuning surface at once and a caller can override a
path without editing logic. Structural constants that only make sense next to the
code that reads them (regexes, vocabularies, column keywords) deliberately stay
with that code.
"""
import os
import pathlib

# ── paths ─────────────────────────────────────────────────────────────────────
ROOT = pathlib.Path(__file__).resolve().parent.parent

AZURE_CACHE_DIR = ROOT / "azure_cache"       # cached OCR responses, keyed by hash
TESTING_DOCS_DIR = ROOT / "TESTING_DOCS"     # quotations + the SFDC master
REPORTS_DIR = ROOT / "reportsnew"               # generated workbooks
CORPUS_DIR = ROOT / "stable_algorithms"      # where the annex PDFs live
UPLOADS_DIR = ROOT / "uploads"               # what the API receives, one dir per job
MASTER_PATH = TESTING_DOCS_DIR / "SFDC Product Master Report.xls"

# Where a document may be found, in search order.
SEARCH_DIRS = [ROOT, CORPUS_DIR, TESTING_DOCS_DIR]

# ── the built-in corpus ───────────────────────────────────────────────────────
# (pdf, country, quotation) — country is what the front end would select.
# PO / SC are fixed; annexes are auto-discovered by filename.
CORPUS_DOCUMENTS = [("po.pdf", "indonesia", "poquotation.csv"),
                    ("salescontract.pdf", "russia", "quotation.csv")]

# Annexes announce their country in the file name or their own text; a PO or a
# contract does not, so name it here (by file stem) when adding one.
COUNTRY_FOR = {"po": "indonesia", "salescontract": "russia"}

# ── OCR and its cache ─────────────────────────────────────────────────────────
# Azure Document Intelligence is the only network call in the program, and the
# only part that costs money. Its answer for a given PDF never changes, so it is
# cached under AZURE_CACHE_DIR, keyed by the SHA-256 of the file's bytes.
#
#   CACHE_ENABLED = True   read a cached answer if there is one, and save any
#                          fresh answer for next time.        ← normal
#   CACHE_ENABLED = False  ignore the cache: always call Azure, never save. Use
#                          while you suspect cached answers are stale. EVERY run
#                          then costs an Azure call and needs credentials.
#
#   CACHE_ONLY = False     call Azure when a document has not been seen before.
#   CACHE_ONLY = True      NEVER call Azure. A document with no cached answer
#                          raises CacheMiss instead.          ← offline / tests
#
# A caller that explicitly asks for cached data — run_extraction(...,
# from_cache_only=True), or `--cache-only` — reads the cache EVEN WHEN
# CACHE_ENABLED is off. That is deliberate: switching caching off is about not
# trusting stale answers in real work, and must not break the offline test suite
# or a deliberate replay of a known document.
CACHE_ENABLED = False   # True = free, instant reruns of a document already read
CACHE_ONLY = False

RASTERIZE_DPI = 200          # re-render a broken text layer at this dpi and re-OCR

# ── extraction ────────────────────────────────────────────────────────────────
VALIDATOR_CONFORMANCE = 0.70   # fraction of a column's cells that must fit a type
VALIDATOR_UNIQUENESS = 0.50    # …and how distinct a code column's values must be
DISCOUNT_CONFORMANCE = 0.60    # fraction of cells carrying a discount signal
HEADER_RESEMBLANCE = 0.50      # cell overlap before a row counts as a repeated header
TABLE_DEDUPE_SIMILARITY = 0.90 # row overlap before a table is a duplicate layer
LOW_CONFIDENCE = 0.60          # OCR confidence below this is "low" in the rollup
MONEY_TOL = 0.01               # money comparison tolerance for invariants

# ── matching ──────────────────────────────────────────────────────────────────
SFDC_FUZZY_FLOOR = 85       # min similarity to claim a family-grain SFDC match
SCOPE_COVERAGE_GATE = 0.50  # min SFDC coverage before emitting scope verdicts
CONF_HIGH = 0.80            # >= this OCR confidence is trusted
CONF_LOW = 0.60             # < this OCR confidence needs human eyes
DESC_MATCH_MIN = 80         # < this description similarity -> route to a human
DESC_FLOOR = 60             # min description similarity for an OCR-tolerant part match
FUZZY_FLOOR = 75            # min description similarity for the no-part-number tier

PRICE_SUM_TOL = 0.01        # bundle prices must sum to the quoted total within this
SPEC_TOTAL_TOL = 0.01       # specification price vs quotation bundle sum
PO_TOTAL_TOL = 1.0          # PO document total vs quotation bundle sum

# A line's department is only the "odd one out" once the order HAS a dominant one.
MASTER_DOMINANCE_MIN_ROWS = 3
MASTER_DOMINANCE_FRACTION = 0.6

# ── reporting ─────────────────────────────────────────────────────────────────
REPORT_CONF_GREEN = 0.80    # OCR confidence at or above this colours a row green
REPORT_CONF_YELLOW = 0.60   # …amber down to here, red below it
REPORT_DESC_REVIEW = 60     # description agreement below this is highlighted

# ── the HTTP API (pipeline/api) ───────────────────────────────────────────────
MAX_UPLOAD_MB = 64          # largest request body the API accepts, all files together

# Screenshot mode. With GE_DEMO_MODE=1 the API ignores the uploaded files and
# serves an invented document instead (pipeline/api/demo_data.py), so the
# interface can be photographed for a deck without a customer's paperwork on a
# slide. Off unless the environment says otherwise — it can never switch itself
# on, and a normal run is unaffected.
DEMO_MODE = os.getenv("GE_DEMO_MODE", "") == "1"

# Which document types the country dropdown offers. The demo covers purchase
# orders and sales contracts, so those are the templates GET /countries lists.
#
# This narrows what is OFFERED, not what works: the pipeline still supports every
# template and POST /process still accepts any country in TEMPLATES, so a dealer
# annex runs exactly as before if a caller names one. Set this to None to list
# every template again.
API_COUNTRY_DOC_TYPES = ("purchase_order", "sales_contract")

# Which origins a browser may call the API from — a front end on its own dev
# server is a different origin, and the browser blocks it unless we say otherwise.
# The usual dev ports are here; add the real one when the front end is deployed.
#
# This cannot affect a page served by this same app (the demo_ui one): a
# same-origin request is not subject to CORS at all. If that page stops working,
# look at the server, not at this list.
#
# "*" anywhere in the list allows every origin — acceptable while the API has no
# authentication and nothing to protect, and the line to revisit when it does.
API_ALLOWED_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173",   # vite
                       "http://localhost:3000", "http://127.0.0.1:3000",   # next / cra
                       "http://localhost:8080", "http://127.0.0.1:8080",
                       "http://localhost:5000", "http://127.0.0.1:5000"]   # this app
