"""The stage sequence one job runs, reported step by step.

This is `cli/demo.py`'s main() with the printing taken out and `job.step()` put
in: the same stages, in the same order, with the same wording, so the web page
shows what the terminal shows. The work itself is `pipeline.stages` — nothing
here interprets a document.

The one difference from the demo runner is the country. The demo has no user, so
it guesses; a front end asks, and the answer arrives with the upload.
"""
import pathlib

from pipeline import config, stages
from pipeline.api.jobs import JobError
from pipeline.api.results import build_results
from pipeline.documents.templates import TEMPLATES
from pipeline.ingestion import azure_cache


def run(job, submission):
    """Take one submission through every stage, recording progress on the job.

    `submission` is what the route saved: the three uploaded paths (the master
    may be None) and the country the user chose.
    """
    country = submission["country"]

    def shown(field):
        """What the user called a file. It is stored under a sanitised name — a
        Cyrillic or Turkish one can sanitise away entirely — but every word they
        read here says what they uploaded."""
        path = submission[field]
        return (submission.get("names") or {}).get(field) or (path and path.name)

    # 1 ── the document
    done = job.step(f"Locating {shown('document')}")
    pdf = stages.run_input_selection(str(submission["document"]))
    if not pdf:
        raise JobError(f"the uploaded document could not be read: {shown('document')}")
    done(shown("document"))

    # Which template applies. Not a step of its own — the user already chose the
    # country, so this is a lookup, not work, and announcing it only pads the log.
    if country not in TEMPLATES:
        raise JobError(f"no template for country {country!r}. Known countries: "
                       + ", ".join(sorted(TEMPLATES)))
    doc_type = stages.run_document_type(country)

    # 2 ── the companion files the user uploaded
    done = job.step("Gathering the files you chose")
    master = None
    if submission["master"]:
        master = stages.run_master_data_load(submission["master"])
        job.note(f"product master: {shown('master')} "
                 f"({len(master['by_id'])} families)")
    else:
        job.note("product master: not used")
    quotation = submission["quotation"]
    job.note(f"quotation: {shown('quotation')}")
    done("ready")

    # 3 ── read the pdf. A cached answer on disk is only going to be used if
    # caching is actually on, so the label has to ask both questions — otherwise
    # it claims "cached" while the run quietly bills an Azure call.
    cached = config.CACHE_ENABLED and azure_cache.cache_path(pdf).is_file()
    done = job.step("Reading the pdf" + (" (cached Azure response)" if cached else
                                         " (calling Azure Document Intelligence)"))
    try:
        envelope = stages.run_extraction(pdf, country)
    except azure_cache.CacheMiss as exc:
        raise JobError("this document has not been read before and caching is set "
                       "to cache-only — set CACHE_ONLY = False in pipeline/config.py "
                       "to let it call Azure") from exc
    records = [r for g in envelope["groups"] for r in g["records"]]
    pages = {r.get("page") for r in records if r.get("page")}
    done(f"{len(records)} rows across {len(pages)} page(s), "
         f"{len(envelope['diagnostics']['dropped_rows'])} dropped")

    # 4 ── match it against the quotation (stages picks the algorithm from doc_type)
    done = job.step(f"Matching against {quotation.name}"
                    + (" + product master" if master else ""))
    report = stages.run_matching(envelope, quotation, master=master)
    if report.get("kind") == "reconciliation":
        tally = {k: sum(g["tally"].get(k, 0) for g in report["groups"])
                 for k in ("match", "mismatch", "uncertain")}
        done(f"{tally['match']} match · {tally['mismatch']} mismatch · "
             f"{tally['uncertain']} uncertain")
    else:
        done(f"{report['lines']} quoted line(s) · {report['ok_lines']} within "
             f"entitlement · {len(report['over_entitlements'])} over")

    # 5 ── the workbook. The results screen reads the JSON below, but the report
    # is written anyway and stays downloadable — one directory per job, so two
    # runs of the same document cannot overwrite each other.
    done = job.step("Writing the Excel report")
    out_dir = pathlib.Path(config.REPORTS_DIR) / job.id
    out_dir.mkdir(parents=True, exist_ok=True)
    out = out_dir / f"{pdf.stem}.xlsx"
    stages.run_report_generation(envelope, report, out, master=master)
    job.report_path = out
    done(out.name)

    # 6 ── what the results screen will show
    done = job.step("Preparing the results")
    job.results = build_results(envelope, report, pdf, country, doc_type,
                                shown("document"))
    summary = job.results.get("summary")
    done(f"{summary['lines']} line(s)" if summary else "ready")
