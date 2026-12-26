# Document Reconciliation Engine

Reads scanned purchase orders, sales contracts and dealer annexes, checks every
line against the quotation and the product master, and writes an Excel report of
what matched and what needs a human to look at.

![Uploading a purchase order and quotation, watching it process, and reviewing the flagged lines](docs/demo.gif)

*The web app in demo mode. Every name, number and product shown is invented.*

## Highlights

- **7 document templates.** One purchase order (Indonesia), one sales contract
  (Russia) and five dealer annexes (France, Ireland, Laos, Romania, Turkey),
  including French- and Turkish-language layouts. See
  [pipeline/documents/templates.py](pipeline/documents/templates.py).
- **Tables rebuilt from OCR geometry.** Azure Document Intelligence returns
  cells and coordinates. The extraction stage rebuilds the columns, joins rows
  split across page breaks, and records what it could not place. See
  [pipeline/extraction/](pipeline/extraction/).
- **Catches OCR misreads, then asks a human.** A part number one confusable
  character off (`AX330140T` vs `AX30140T`) still matches if the descriptions
  agree, and the line goes to review with the reason and its OCR confidence.
  Matching is rule-based, with no language model, so the same input always gives
  the same report. See [pipeline/matching/lines.py](pipeline/matching/lines.py).
- **Runs without Azure or real documents.** `python run.py --demo` serves
  invented sample documents through the same six-step job the real pipeline uses.

## Screenshots

**Upload and processing.** Pick the country, attach the document and the
quotation, and follow each step of the run.

![The upload form, the six processing steps and the extracted purchase order metadata](docs/ui-upload.png)

**Results.** Every line lands in matched, uncertain or mismatched, and rolls up
by product so a reviewer sees which products are fully matched.

![Outcome counts, review sections and per-product progress for a sales contract](docs/ui-results.png)

**A line routed to review.** The purchase order's part number was misread by OCR;
the engine still found the quotation line and shows why it needs a person.

![An uncertain line expanded, comparing purchase order and quotation field by field](docs/line-review.png)

## Features

**Reviewers (web app)**
- Pick the country, then upload the document, the quotation and, optionally, the product master.
- Watch each processing step as it runs.
- See every line sorted into matched, uncertain and mismatched, with the document's metadata.
- Open a flagged line to compare the document and the quotation field by field, then accept or decline it.
- Download the Excel report.

**Developers (command line)**
- `extract`: PDF to a structured JSON "envelope" (metadata, line items, diagnostics).
- `reconcile`: compare an envelope with a quotation and the product master.
- `discounts`: check dealer-annex discounts against a quotation.
- `reports`: build Excel reports from any mix of PDFs, envelopes, quotations and master data.

**Integrators (HTTP API)**
- Submit a job, poll its progress, and fetch the results as JSON or `.xlsx`.

## Tech stack

- **OCR:** Azure Document Intelligence (`prebuilt-layout`), PyMuPDF
- **Pipeline:** Python 3.13, pandas, rapidfuzz, pycountry
- **Reports:** openpyxl
- **API:** Flask
- **Frontend:** React 19, Vite, MUI, Tailwind CSS

## Run it locally

Needs Python 3.13 and Node.js 20 or later. On Windows, run these in Git Bash and
use `py` wherever `python` is not on your PATH.

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
(cd frontend && npm ci)
python run.py --demo               # API on :5000, web app on http://localhost:5173
```

`--demo` needs no credentials. To process real documents, copy `.env.example`
to `.env`, add your Azure Document Intelligence endpoint and key, and run
`python run.py`.

The stages also run from the command line, and each command takes `--help`:

```bash
python -m pipeline.cli.extract   document.pdf --country turkey --out document.json
python -m pipeline.cli.reconcile document.json quotation.csv --master master.xls
python -m pipeline.cli.reports   document.pdf quotation.csv --country indonesia
```

## Architecture

```
PDF ─► Azure Document Intelligence ─► extraction ─► matching ─► reporting
         (cached on disk)             envelope     verdicts    .xlsx
```

The user chooses the country. That choice selects the template, which fixes the
document type, the column map and the matching rules, so nothing has to guess
what kind of document it is reading. Each stage has one entry function in
[pipeline/stages.py](pipeline/stages.py).

| Path | Contents |
| --- | --- |
| [pipeline/ingestion/](pipeline/ingestion/) | Azure calls and the on-disk OCR cache |
| [pipeline/extraction/](pipeline/extraction/) | Table, column, continuation and metadata reconstruction |
| [pipeline/documents/](pipeline/documents/) | Per-country templates and field specs |
| [pipeline/matching/](pipeline/matching/) | Line matching, product master lookup, verdicts |
| [pipeline/analysis/](pipeline/analysis/) | Discount checks for dealer annexes |
| [pipeline/reporting/](pipeline/reporting/) | Excel workbook generation |
| [pipeline/api/](pipeline/api/) | Flask API and background jobs |
| [pipeline/cli/](pipeline/cli/) | Command-line entry points |
| [frontend/](frontend/) | React web app |
| [db/](db/) | Proposed MySQL schema for storing report data (not yet used by the code) |

API routes, all under `/api`: `GET /health`, `GET /countries`, `POST /process`,
`GET /jobs/<id>`, `GET /jobs/<id>/results`, `GET /jobs/<id>/report`.

## Testing

There are no automated tests in this repository. The pipeline was developed
against golden tests built from real customer documents, which are confidential
and not published. Tests built on synthetic documents are the next step.

## Known limitations

- Only the seven layouts above are supported. A new layout needs a new template.
- The web app offers purchase orders and sales contracts. Dealer annexes run from the command line.
- No authentication or user accounts. The web app is a single-user tool meant to run locally.
- Jobs are kept in memory and are lost when the API restarts.
- The API runs on Flask's development server.
- The sample documents, OCR cache and reports the pipeline was built against are
  confidential and not included.

## License

[MIT](LICENSE)
