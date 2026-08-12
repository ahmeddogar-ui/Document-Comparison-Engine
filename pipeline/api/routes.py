"""The URLs, and nothing else.

    GET  /api/health                 is the service up
    GET  /api/countries              the dropdown the user picks from
    POST /api/process                the three files + the country; starts a job
    GET  /api/jobs/<id>              progress — the step log, while it runs
    GET  /api/jobs/<id>/results      the line items, bucketed by verdict
    GET  /api/jobs/<id>/report       the generated .xlsx

The flow a page follows:

    POST /api/process                     -> 202 {"job_id": "…"}
    GET  /api/jobs/<id>   every ~1s       -> events to render; status "running"
    …until status is "done"               -> then
    GET  /api/jobs/<id>/results           -> what to show
    GET  /api/jobs/<id>/report            -> the workbook, if they want it

Validation here is about the request — a missing file, a country that has no
template. Anything about the document itself is the pipeline's to say, and comes
back as a failed job with a reason.
"""
import pathlib

from flask import Blueprint, jsonify, request, send_file, url_for
from werkzeug.exceptions import BadRequest, Conflict, NotFound
from werkzeug.utils import secure_filename

from pipeline import config
from pipeline.api import demo_runner, runner
from pipeline.api.jobs import DONE, ERROR, JOBS
from pipeline.api.results import DOC_LABEL
from pipeline.documents.templates import TEMPLATES

api = Blueprint("api", __name__)

# What each upload field will accept. The quotation may be a .csv, an .xlsx or
# the HTML-table-named-.xls that SFDC exports — matching works the format out
# from the file itself.
DOCUMENT_SUFFIXES = (".pdf",)
QUOTATION_SUFFIXES = (".csv", ".xlsx", ".xls")
MASTER_SUFFIXES = (".xls", ".xlsx")


# ── what the upload form needs to know ────────────────────────────────────────
@api.get("/health")
def health():
    return jsonify({"status": "ok", "demo": config.DEMO_MODE})


@api.get("/countries")
def countries():
    """Every template, with the document type it implies.

    The country is an input, not a decision: it selects the template, which fixes
    the document type, the column map and every rule applied downstream. The page
    asks for it before the user can press process.

    A country and nothing else. The document type it implies is the pipeline's
    business, not something to put in front of whoever is picking from the list —
    they know which country their document came from, and that is all they are
    being asked. It comes back on the results, where it is a finding rather than
    a label on a menu.

    Which countries appear is config.API_COUNTRY_DOC_TYPES — see the note there.
    That is the menu, not the gate: POST /process still accepts every template,
    so nothing the pipeline supports has stopped working.
    """
    offered = config.API_COUNTRY_DOC_TYPES
    # doc_type rides along so the upload form can name the thing it is asking
    # for ("Sales contract" rather than "Document"). The dropdown still shows
    # the country alone — this is data for the page, not another menu column.
    return jsonify([{"country": name, "label": name.title(),
                     "doc_type": template.doc_type,
                     "doc_type_label": DOC_LABEL.get(template.doc_type,
                                                     template.doc_type)}
                    for name, template in sorted(TEMPLATES.items())
                    if offered is None or template.doc_type in offered])


# ── the run ───────────────────────────────────────────────────────────────────
@api.post("/process")
def process():
    """Accept the upload and start the run. Returns at once — it does not wait.

    multipart/form-data:
        country     required   one of GET /api/countries
        document    required   the purchase order or sales contract, .pdf
        quotation   required   what it is checked against, .csv / .xlsx / .xls
        master      optional   the GE product master, .xls / .xlsx
    """
    country = (request.form.get("country") or "").strip().lower()
    if not country:
        raise BadRequest("country is required — the user picks it before processing")
    if country not in TEMPLATES:
        raise BadRequest(f"unknown country {country!r}. Known countries: "
                         + ", ".join(sorted(TEMPLATES)))

    # Every upload is checked before anything is created, so a rejected request
    # leaves no job behind and no directory on disk.
    uploads = [_checked("document", DOCUMENT_SUFFIXES, required=True),
               _checked("quotation", QUOTATION_SUFFIXES, required=True),
               _checked("master", MASTER_SUFFIXES, required=False)]

    job = JOBS.create()
    job.workdir = pathlib.Path(config.UPLOADS_DIR) / job.id
    job.workdir.mkdir(parents=True, exist_ok=True)
    # Each file is stored under a name that is safe on disk, and remembered under
    # the name the user recognises — the two differ whenever secure_filename has
    # to strip something, which a Cyrillic or Turkish file name always does.
    submission = {"country": country, "names": {}}
    for field, upload, name in uploads:
        submission[field] = _save(upload, job.workdir, name) if upload else None
        submission["names"][field] = upload.filename if upload else None

    # demo mode swaps the source of the data, never the steps or the shape
    work = demo_runner.run if config.DEMO_MODE else runner.run
    JOBS.start(job, lambda j: work(j, submission))
    return jsonify({"job_id": job.id,
                    "status": job.status,
                    "poll": url_for(".job", job_id=job.id)}), 202


# ── watching it run ───────────────────────────────────────────────────────────
@api.get("/jobs/<job_id>")
def job(job_id):
    """Where the run has got to: every step so far, and how each one went."""
    return jsonify(_job(job_id).snapshot())


@api.get("/jobs/<job_id>/results")
def results(job_id):
    """The finished results. 202 while the job is still running."""
    found = _job(job_id)
    if found.status == ERROR:
        raise Conflict(found.error or "the run failed")
    if found.status != DONE or found.results is None:
        return jsonify({"job_id": found.id, "status": found.status}), 202
    return jsonify(found.results)


@api.get("/jobs/<job_id>/report")
def report(job_id):
    """The Excel workbook this run produced."""
    found = _job(job_id)
    if not found.report_path or not pathlib.Path(found.report_path).is_file():
        raise NotFound(f"job {job_id} has no report"
                       + ("" if found.status == DONE else f" yet ({found.status})"))
    return send_file(found.report_path, as_attachment=True,
                     download_name=pathlib.Path(found.report_path).name)


# ── helpers ───────────────────────────────────────────────────────────────────
def _job(job_id):
    found = JOBS.get(job_id)
    if found is None:
        raise NotFound(f"no job {job_id!r}")
    return found


def _checked(field, suffixes, required):
    """One upload field, validated. Returns (field, upload, name to store it under).

    `upload` is None when an optional field was left empty; a required one that is
    empty, or any file of the wrong kind, is refused here and never reaches a job.
    """
    upload = request.files.get(field)
    if upload is None or not upload.filename:
        if required:
            raise BadRequest(f"{field} is required")
        return field, None, None

    # Judge the kind of file on the name the user sent. secure_filename() strips
    # anything non-Latin, so a Russian contract or a Turkish annex can sanitise
    # down to bare ".pdf" — a perfectly good PDF that must not be refused for it.
    suffix = pathlib.Path(upload.filename).suffix.lower()
    if suffix not in suffixes:
        raise BadRequest(f"{field} must be a {' / '.join(suffixes)} file, "
                         f"got {upload.filename!r}")

    name = secure_filename(upload.filename)
    if pathlib.Path(name).suffix.lower() != suffix:   # nothing usable survived
        name = field + suffix
    return field, upload, name


def _save(upload, workdir, name):
    """Store one upload under this job's directory and return where it landed."""
    path = workdir / name
    upload.save(path)
    return path
