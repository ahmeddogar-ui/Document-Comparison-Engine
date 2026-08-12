# Document Reconciliation Engine

A production pipeline that reads scanned commercial documents — purchase orders,
sales contracts and dealer annexes — and checks every line against the quotation
that was issued and the seller's product master, then writes an Excel report
flagging each discrepancy for a human to sign off.

The problem it solves is mundane and expensive: a distributor sends back a PO as
a scan, and somebody has to confirm, line by line, that the part numbers exist,
the quantities match the quote, the discounts are within the agreed band and the
totals add up. Across several countries, each with its own document layout,
language and currency. This does that pass automatically and reports what it
could not reconcile, rather than guessing.

## How it works

```
PDF ──► Azure Document Intelligence (prebuilt-layout)
          │
          ▼
      extraction ──► envelope  { metadata, line items, attachments, diagnostics }
          │
          ▼
       matching  ──► report    { per-line verdict, discount checks, exceptions }
          │
          ▼
      reporting  ──► .xlsx     one sheet per document, every column of the original
```

Each stage is independent and has a single entry function, all collected in
[pipeline/stages.py](pipeline/stages.py):

```python
from pipeline import stages

envelope = stages.run_extraction(pdf, country)
master   = stages.run_master_data_load(master_file)
report   = stages.run_matching(envelope, quotation, master)
path     = stages.run_report_generation(envelope, report, out, master)
```

**The country is an input, not an inference.** The user picks it; that choice
selects the template, which fixes the document type, the column map and every
rule applied downstream. Nothing inspects a document to decide what it is — that
is deliberate. A wrong guess on a contract is worse than a question.

### Design notes worth calling out

- **Table reconstruction, not naive OCR.** Azure returns cells with geometry, not
  a table. [pipeline/extraction/](pipeline/extraction/) rebuilds column bands
  from x-positions, stitches rows that continue across a page break, groups
  bundle parents with their child components, and reports what it could not
  place instead of dropping it.
- **Fuzzy matching with a hard grain rule.** Part numbers and descriptions are
  matched with `rapidfuzz`, but the product master is indexed by product
  *family*, so a lookup can answer "which family" and never "is this exact part
  real". That distinction is enforced in the code rather than left to a comment.
- **Deterministic and offline.** No model in the loop at match time. The same
  document produces the same report, which is the only way a finance team will
  accept it.
- **Every verdict is traceable.** A flagged line carries the raw text it came
  from, the page it was on, and the rule that fired.

## Layout

| Path | What lives there |
| --- | --- |
| [pipeline/ingestion/](pipeline/ingestion/) | Azure Document Intelligence calls and the on-disk OCR cache |
| [pipeline/extraction/](pipeline/extraction/) | Layout, table, column, continuation and metadata reconstruction |
| [pipeline/documents/](pipeline/documents/) | Per-country templates, field specs, column maps |
| [pipeline/matching/](pipeline/matching/) | Line matching, product master lookup, modality rules, verdicts |
| [pipeline/analysis/](pipeline/analysis/) | Discount band checks |
| [pipeline/reporting/](pipeline/reporting/) | `openpyxl` workbook generation |
| [pipeline/api/](pipeline/api/) | Flask API — upload, job, results, report download |
| [pipeline/cli/](pipeline/cli/) | `extract`, `reconcile`, `discounts`, `reports`, `demo` |
| [frontend/](frontend/) | React + Vite + MUI client (upload, country select, results, RBAC) |
| [db/](db/) | Postgres schema |

## Running it

```bash
py -m venv .venv
.venv\Scripts\activate            # Windows;  source .venv/bin/activate elsewhere
pip install -r requirements.txt

cd frontend && npm install && cd ..
```

Copy `.env.example` to `.env` and fill in your Azure Document Intelligence
endpoint and key, then:

```bash
py run.py                         # Flask API on :5000, Vite on :5173, one window
```

Or drive it from the command line:

```bash
py -m pipeline.cli.extract    document.pdf --country turkey
py -m pipeline.cli.reconcile  document.json quotation.csv
py -m pipeline.cli.discounts  annex.json quotation.csv
py -m pipeline.cli.reports    --corpus
```

Every command takes `--help`.

### API

| Method | Route | |
| --- | --- | --- |
| `GET` | `/api/health` | liveness |
| `GET` | `/api/countries` | templates available to the country picker |
| `POST` | `/api/process` | upload document + quotation + master, returns a job id |
| `GET` | `/api/jobs/<id>` | job status |
| `GET` | `/api/jobs/<id>/results` | the structured report |
| `GET` | `/api/jobs/<id>/report` | the generated `.xlsx` |

## A note on the sample data

This repository is code only. The documents this pipeline was built against —
purchase orders, sales contracts, dealer annexes, price lists and the product
master — are commercial-in-confidence and are not published here, nor are the
cached OCR responses, the generated reports, or the test fixtures derived from
them. Brand marks and frontend imagery are omitted for the same reason, so
building the frontend from a clone means supplying your own artwork under
`frontend/src/assets/`. Point the CLI at your own documents to see it run.

## Stack

Python 3.13 · Azure Document Intelligence · Flask · pandas · rapidfuzz ·
openpyxl · PyMuPDF · React 19 · Vite · MUI · Redux Toolkit
