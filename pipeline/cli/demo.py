"""Demo runner — pick a PDF and a quotation, watch every stage run.

    py demo.py                                   # uses the CHANGE ME block below
    py demo.py "Annex P Turkey.pdf"              # …or name them on the command line
    py demo.py po.pdf poquotation.csv
    py demo.py po.pdf poquotation.csv --country indonesia
    py demo.py salescontract.pdf quotation.csv --no-master --cache-only

You choose the three inputs a real user would upload: the document, the quotation
and the product master. Nothing is discovered for you — except the country, which
this runner guesses because it has no user to ask (a front end asks; see
pipeline/stages.py).

Names are resolved against the repo, so "po.pdf" and a full path both work.
The work itself is `pipeline.stages`; everything here is presentation.
"""
import sys
import time
import pathlib
import argparse

from rich.console import Console
from rich.table import Table
from rich import box

from pipeline import config, stages
from pipeline.documents import templates
from pipeline.documents.country import infer_country
from pipeline.ingestion import azure_cache
from pipeline.ingestion.inputs import known_documents
from pipeline.matching.modality import match_modality, modality_vocabulary
from pipeline.reporting.text import _translate

# ─── CHANGE ME ────────────────────────────────────────────────────────────────
TARGET_PDF = "Annex P Ireland.pdf"   # the document to run
TARGET_QUOTATION = None              # e.g. "poquotation.csv"; None = no quotation
TARGET_COUNTRY = None                # e.g. "turkey"; None = work it out from the file
TARGET_MASTER = config.MASTER_PATH   # None = run without the GE catalogue

OUT_DIR = config.REPORTS_DIR         # where the .xlsx lands
FROM_CACHE_ONLY = False              # True = never call Azure, cache or bust
# ──────────────────────────────────────────────────────────────────────────────

ROOT = config.ROOT
DOC_LABEL = {"dealer_annex": "Dealer annex",
             "purchase_order": "Purchase order",
             "sales_contract": "Sales contract"}

console = Console()
_step = 0


def step(text):
    """Announce a step and return a done() that prints how it went."""
    global _step
    _step += 1
    started = time.time()
    console.print(f"[bold cyan]{_step}.[/bold cyan] {text} …", highlight=False)

    def done(detail="", ok=True):
        mark = "[green]OK[/green]" if ok else "[yellow]--[/yellow]"
        console.print(f"   {mark} {detail}  [dim]{time.time() - started:.1f}s[/dim]",
                      highlight=False)
    return done


def fail(message, hint=""):
    console.print(f"\n[bold red]Stopped:[/bold red] {message}")
    if hint:
        console.print(f"[dim]{hint}[/dim]")
    raise SystemExit(1)


def find_pdf(name):
    hit = stages.run_input_selection(name)
    if hit:
        return hit
    fail(f"no pdf named {name!r}",
         "PDFs I can see: " + ", ".join(known_documents()))


def find_quotation(name):
    """A path, or a bare name looked for in TESTING_DOCS."""
    p = pathlib.Path(name)
    if p.is_file():
        return p.resolve()
    hit = config.TESTING_DOCS_DIR / name
    if hit.is_file():
        return hit.resolve()
    known = sorted(f.name for f in config.TESTING_DOCS_DIR.glob("*.csv"))
    fail(f"no quotation named {name!r}", "Quotations I can see: " + ", ".join(known))


def _parse(argv):
    p = argparse.ArgumentParser(
        prog="demo.py", description="Run one document through every stage.")
    p.add_argument("pdf", nargs="?", default=TARGET_PDF,
                   help="the document — a path, or a name in the repo")
    p.add_argument("quotation", nargs="?", default=TARGET_QUOTATION,
                   help="the quotation .csv — a path, or a name in TESTING_DOCS")
    p.add_argument("--country", default=TARGET_COUNTRY,
                   help="which template to apply (a front end asks the user); "
                        "omitted = work it out from the file. One of: "
                        + ", ".join(sorted(templates.TEMPLATES)))
    p.add_argument("--master", default=TARGET_MASTER,
                   help="the GE product master .xls")
    p.add_argument("--no-master", action="store_true",
                   help="run without the GE catalogue")
    p.add_argument("--out", default=OUT_DIR, help="where to write the .xlsx")
    p.add_argument("--cache-only", action="store_true", default=FROM_CACHE_ONLY,
                   help="never call Azure — use the cached OCR or stop")
    return p.parse_args(argv)


def main(argv=None):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    args = _parse(argv if argv is not None else sys.argv[1:])

    console.rule("[bold]GE document extraction — demo run")

    # 1 ── the document
    done = step(f"Locating [bold]{args.pdf}[/bold]")
    pdf = find_pdf(args.pdf)
    done(f"{pdf.relative_to(ROOT) if ROOT in pdf.parents else pdf}")

    # 2 ── which template applies (a front end asks the user; this guesses)
    done = step("Choosing the template")
    stated = {**{pathlib.Path(f).stem.lower(): c for f, c, _q in config.CORPUS_DOCUMENTS},
              **config.COUNTRY_FOR}
    if args.country:
        country, how = args.country, "you said so"
    elif pdf.stem.lower() in stated:
        country, how = stated[pdf.stem.lower()], "named in COUNTRY_FOR"
    else:
        country, how = infer_country(pdf), "read from the document"
    if not country:
        fail(f"cannot tell which country {pdf.name!r} belongs to",
             "Pass --country, or add it to COUNTRY_FOR in pipeline/config.py. "
             "Known countries: " + ", ".join(sorted(templates.TEMPLATES)))
    try:
        doc_type = stages.run_document_type(country)
    except KeyError:
        fail(f"no template for country {country!r}",
             "Known countries: " + ", ".join(sorted(templates.TEMPLATES)))
    done(f"country [bold]{country}[/bold] [dim]({how})[/dim] -> "
         f"[bold]{DOC_LABEL.get(doc_type, doc_type)}[/bold] algorithm")

    # 3 ── the companion files YOU chose
    done = step("Gathering the files you chose")
    master = None
    master_path = None if args.no_master else args.master
    if master_path and pathlib.Path(master_path).is_file():
        master = stages.run_master_data_load(master_path)
        console.print(f"   [dim]· product master: {pathlib.Path(master_path).name} "
                      f"({len(master['by_id'])} families)[/dim]")
    elif master_path:
        console.print(f"   [yellow]· product master not found at {master_path}[/yellow]")
    else:
        console.print("   [dim]· product master: not used[/dim]")
    quote = find_quotation(args.quotation) if args.quotation else None
    console.print(f"   [dim]· quotation: {quote.name if quote else 'none given'}[/dim]")
    done("ready")

    # 4 ── read the pdf
    cached = azure_cache.cache_path(pdf).is_file()
    done = step("Reading the pdf" + ("  [dim](cached Azure response)[/dim]" if cached
                                     else "  [dim](calling Azure Document Intelligence)[/dim]"))
    try:
        env = stages.run_extraction(pdf, country, from_cache_only=args.cache_only)
    except azure_cache.CacheMiss:
        fail("no cached Azure response and caching is set to cache-only",
             "Drop --cache-only (and set CACHE_ONLY = False in pipeline/config.py) "
             "to let it call Azure.")
    records = [r for g in env["groups"] for r in g["records"]]
    pages = sorted({r.get("page") for r in records if r.get("page")})
    done(f"{len(records)} rows across {len(pages)} page(s), "
         f"{len(env['diagnostics']['dropped_rows'])} dropped")

    # 5 ── match it against the quotation (the algorithm is chosen by doc_type)
    report = None
    if quote:
        done = step(f"Matching against [bold]{quote.name}[/bold]" +
                    ("  [dim]+ product master[/dim]" if master else ""))
        report = stages.run_matching(env, quote, master=master)
        if report.get("kind") == "reconciliation":
            tally = {k: sum(g["tally"].get(k, 0) for g in report["groups"])
                     for k in ("match", "mismatch", "uncertain")}
            done(f"{tally['match']} match · {tally['mismatch']} mismatch · "
                 f"{tally['uncertain']} uncertain")
        else:
            done(f"{report['lines']} quoted line(s) · {report['ok_lines']} within "
                 f"entitlement · {len(report['over_entitlements'])} over")
    elif master and doc_type == "dealer_annex":
        done = step("Checking modalities against the product master")
        vocab = modality_vocabulary(master)
        aliases = templates.get_template(country).modality_aliases
        tr = templates.get_template(country).translations
        found = miss = 0
        for r in records:
            if r.get("entity") not in ("discount_entry", "coverage_entry"):
                continue
            name = _translate(r.get("product_segment") or r.get("modality"), tr)
            if match_modality(name, vocab, aliases)[2]:
                found += 1
            else:
                miss += 1
        done(f"{found} placed in the GE catalogue, {miss} not a modality")
    else:
        console.print("[dim]   (no quotation given — nothing to match against)[/dim]")

    # 6 ── the workbook
    done = step("Writing the Excel report")
    out_dir = pathlib.Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    out = out_dir / f"{pdf.stem}.xlsx"
    stages.run_report_generation(env, report, out, master=master)
    done(f"[bold]{out.relative_to(ROOT) if ROOT in out.parents else out}[/bold]")

    _summary(env, report, pdf, country, doc_type)
    return 0


def _summary(env, report, pdf, country, doc_type):
    t = Table(box=box.ROUNDED, show_header=False, title="Summary")
    t.add_column(style="bold cyan")
    t.add_column()
    t.add_row("Document", f"{pdf.name}")
    t.add_row("Template", f"{country} / {DOC_LABEL.get(doc_type, doc_type)}")
    for name, meta in env.get("metadata", {}).items():
        value = meta.get("value") if isinstance(meta, dict) else meta
        if value:
            t.add_row(name.replace("_", " ").title(), str(value)[:70])
    conf = env["diagnostics"].get("confidence") or {}
    if conf.get("mean") is not None:
        t.add_row("OCR confidence", f"mean {conf['mean']:.3f} · "
                                    f"{conf.get('low_confidence', 0)} low rows")
    for g in env.get("groups", []):
        t.add_row(f"Rows — {g['group_id']}", str(len(g["records"])))
    if report:
        for check in report.get("price_checks", []):
            state = {"pass": "[green]PASS[/green]", "fail": "[red]FAIL[/red]"}.get(
                check["status"], "[yellow]NOT CHECKED[/yellow]")
            t.add_row(check["doc_label"], f"{check['document']:,.2f}  {state}")
        for oe in report.get("over_entitlements", []):
            t.add_row("Over entitlement",
                      f"{oe['part_number']}  {oe['quoted_discount_pct']}% > "
                      f"{oe['entitled_discount_pct']}%")
    degraded = env["diagnostics"].get("degraded") or []
    if degraded:
        t.add_row("Notes", f"{len(degraded)} degraded note(s)")
    console.print(t)
    console.rule("[green]done")


if __name__ == "__main__":
    raise SystemExit(main())
