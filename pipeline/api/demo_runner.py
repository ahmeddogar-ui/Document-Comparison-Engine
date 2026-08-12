"""The stage sequence, run against fabricated data instead of a real document.

Same steps, same wording, same results payload as `runner.py` — only the source
of the data differs. Whatever the user uploads is ignored; the country they chose
picks which invented document stands in for it.

The pauses are deliberate. A real run takes long enough to photograph the
progress log part-way through; without them the screen would jump straight to
the results and that step of the story could not be captured.
"""
import time
import pathlib

from openpyxl import Workbook

from pipeline import config, stages
from pipeline.api.demo_data import fixture
from pipeline.api.jobs import JobError
from pipeline.api.results import build_results
from pipeline.documents.templates import TEMPLATES


def run(job, submission):
    country = submission["country"]
    if country not in TEMPLATES:
        raise JobError(f"no template for country {country!r}")
    doc_type = stages.run_document_type(country)
    demo = fixture(doc_type)
    envelope, report = demo["envelope"], demo["report"]
    shown, quotation = demo["display_name"], demo["quotation_name"]
    records = [r for g in envelope["groups"] for r in g["records"]]
    pages = {r.get("page") for r in records if r.get("page")}

    done = job.step(f"Locating {shown}")
    time.sleep(0.7)
    done(shown)

    done = job.step("Gathering the files you chose")
    job.note("product master: contoso-product-master.xls (2,681 families)")
    job.note(f"quotation: {quotation}")
    time.sleep(1.1)
    done("ready")

    done = job.step("Reading the pdf  (calling Azure Document Intelligence)")
    time.sleep(2.4)
    done(f"{len(records)} rows across {len(pages)} page(s), "
         f"{len(envelope['diagnostics']['dropped_rows'])} dropped")

    done = job.step(f"Matching against {quotation}  + product master")
    time.sleep(1.3)
    tally = {k: sum(g["tally"].get(k, 0) for g in report["groups"])
             for k in ("match", "mismatch", "uncertain")}
    done(f"{tally['match']} match · {tally['mismatch']} mismatch · "
         f"{tally['uncertain']} uncertain")

    done = job.step("Writing the Excel report")
    out_dir = pathlib.Path(config.REPORTS_DIR) / job.id
    out_dir.mkdir(parents=True, exist_ok=True)
    out = out_dir / f"{pathlib.Path(shown).stem}.xlsx"
    _workbook(report, out)
    job.report_path = out
    time.sleep(0.6)
    done(out.name)

    done = job.step("Preparing the results")
    job.results = build_results(envelope, report, pathlib.Path(shown), country,
                                doc_type, shown)
    time.sleep(0.4)
    done(f"{job.results['summary']['lines']} line(s)")


def _workbook(report, path):
    """A downloadable workbook, so the download button works in a screenshot."""
    wb = Workbook()
    ws = wb.active
    ws.title = "Reconciliation"
    headers = ["Section", "Page", "Part number", "Description", "Qty",
               "Quotation part", "Desc %", "Document price", "Quotation price",
               "Catalogue", "Status", "Why"]
    ws.append(headers)
    for cell in ws[1]:
        cell.font = cell.font.copy(bold=True)
    for group in report["groups"]:
        for ln in group["lines"]:
            ws.append([group["group_id"], ln.get("page"), ln.get("part_number"),
                       ln.get("description"), ln.get("quantity"),
                       ln.get("matched_csv_part"), ln.get("desc_score"),
                       ln.get("pdf_price"), ln.get("quote_price"),
                       ln.get("check_real"), ln.get("status"),
                       ln.get("status_reason")])
    for column, width in zip("ABCDEFGHIJKL", (16, 6, 14, 42, 6, 14, 8, 16, 16, 11, 12, 52)):
        ws.column_dimensions[column].width = width
    wb.save(path)
