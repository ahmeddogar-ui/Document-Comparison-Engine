"""The stage API — one entry function per business capability.

This is the whole pipeline as a front end will want to call it. Each stage takes
what it needs, returns a structured result, and keeps no state between calls, so
they can be run one at a time (upload now, extract when the user picks a country,
match when they pick a quotation) or straight through:

    from pipeline import stages

    country  = "turkey"                                  # ← THE USER PICKS THIS
    envelope = stages.run_extraction(uploaded_pdf, country)
    master   = stages.run_master_data_load(uploaded_master)
    report   = stages.run_matching(envelope, uploaded_quotation, master)
    path     = stages.run_report_generation(envelope, report, out, master)

The three files a user uploads — the document, the quotation and the master data
— are the only inputs. Nothing is discovered, guessed or looked up on their
behalf.

THE COUNTRY IS AN INPUT, NOT A DECISION. The front end asks the user which
country the document is from; that choice selects the template, which fixes the
document type, the column map and every rule applied downstream. Nothing in this
pipeline inspects a document to decide what it is — that is the whole design.

(`documents.country.infer_country` exists only so the demo runner and the corpus
runner can sweep the annex PDFs in this repo without a country being typed for
each one. It is a developer convenience, not a step of the product flow.)

Nothing here decides anything on its own: every function is the composition its
callers already used, so the stages behave exactly as the pipeline always has.
The helpers each stage delegates to stay public in their own modules — this is a
front door, not a wall.
"""
from pipeline import config
from pipeline.analysis.discounts import check as _check_discounts
from pipeline.documents.templates import get_template
from pipeline.extraction.pipeline import extract
from pipeline.ingestion.inputs import locate_document
from pipeline.matching.master import load_sfdc
from pipeline.matching.quotation import line_item_groups, load_quotation
from pipeline.matching.reconcile import reconcile
from pipeline.reporting.workbook import write_workbook


# ── stage 1: input ────────────────────────────────────────────────────────────
def run_input_selection(name, search_dirs=None):
    """Locate the document the caller named. Returns a Path, or None."""
    return locate_document(name, search_dirs)

# ── stage 2: the user's country choice ────────────────────────────────────────
def run_document_type(country):
    """The document type the user's country choice implies — purchase_order,
    sales_contract or dealer_annex. A lookup in that country's template, not an
    inspection of the document."""
    return get_template(country).doc_type

# ── stage 3-4: extraction and validation ──────────────────────────────────────
def run_extraction(pdf_path, country, from_cache_only=False):
    """The unified envelope: metadata, groups of records, attachments, and the
    diagnostics (dropped rows, invariants, OCR confidence) that validate it."""
    return extract(str(pdf_path), country, from_cache_only=from_cache_only)


# ── stage 5: matching ─────────────────────────────────────────────────────────
def run_master_data_load(path=None):
    """The GE product master, or None when it is not present."""
    path = config.MASTER_PATH if path is None else path
    return load_sfdc(str(path))


def run_matching(envelope, quotation_path, master=None):
    """Compare the document against the quotation the user uploaded.

    The quotation may be a .csv, an .xlsx, or the HTML-table-named-.xls that SFDC
    exports — the format is worked out from the file, not stated by the caller.

    ONE entry point for every document type. The envelope already knows what it
    is, so this reads `envelope["doc_type"]` and runs the algorithm that document
    type calls for — the caller never says "this is an annex".

        purchase_order / sales_contract -> reconciliation
            every document line paired with a quotation line and judged
            MATCH / MISMATCH / UNCERTAIN, plus the price and total checks.

        dealer_annex -> entitlement check
            the annex IS the rulebook, so there is nothing to reconcile. The
            quotation's discounts are checked against what the annex entitles
            the dealer to.

    Both reports carry `doc_type` and a `kind` saying which of the two you got.
    """
    doc_type = envelope.get("doc_type")

    if doc_type == "dealer_annex":
        report = _check_discounts(envelope, str(quotation_path))
        report["doc_type"] = doc_type
        report["kind"] = "entitlement"
        return report

    _env, groups = line_item_groups(envelope)
    lines, bundles = load_quotation(str(quotation_path))
    report = reconcile(envelope, groups, lines, bundles, master=master)
    report["kind"] = "reconciliation"
    return report


# ── stage 6: report generation and export ─────────────────────────────────────
def run_report_generation(envelope, report=None, out_path=None, master=None):
    """Write the workbook and return where it landed.

    Takes what the pipeline produced — the envelope and the report from
    run_matching — and works out the rest itself. Which sheets appear is decided
    from `envelope["doc_type"]`; nobody has to say "this one is an annex".

    `master` is still passed because an annex's sheet looks modality names up in
    it live. For a purchase order or contract the master's findings are already
    inside the report, so passing it there only confirms the columns belong.
    """
    # An entitlement report is not a reconciliation and has no sheet of its own;
    # the annex's own tables are drawn from the envelope.
    sheet_report = report if (report or {}).get("kind") == "reconciliation" else None
    write_workbook(envelope, str(out_path), sheet_report,
                   has_master=master is not None, master=master)
    return out_path
