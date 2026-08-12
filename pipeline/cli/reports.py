"""CLI: Excel reports for the built-in corpus, or for any files you name.

    py -m pipeline.cli.reports [--out <dir>]     # whole corpus -> one .xlsx per doc
    py -m pipeline.cli.reports <doc.pdf|envelope.json> [quote.csv] [--master <xls>]
                              [--country <country>] [--out <dir>]

Documents (.pdf/.json), the quotation (.csv) and the master data (.xls/.xlsx) are
told apart automatically by file type. PDFs need --country (the front-end
selection).
"""
import sys
import json
import pathlib
import argparse

from pipeline import config
from pipeline.documents.country import infer_country
from pipeline.extraction.pipeline import extract
from pipeline.matching.master import load_sfdc
from pipeline.matching.quotation import line_item_groups, load_quotation
from pipeline.matching.reconcile import reconcile
from pipeline.reporting.workbook import write_workbook


def _safe(name):
    return pathlib.Path(str(name)).stem.strip()   # keep the PDF's own name (spaces incl.)


def run_corpus(out_dir):
    out_dir = pathlib.Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    master = load_sfdc(str(config.MASTER_PATH)) if config.MASTER_PATH.exists() else None

    for pdf_rel, country, quote in config.CORPUS_DOCUMENTS:
        pdf = config.ROOT / pdf_rel
        print(f"  {pdf_rel} [{country}] ...", end="", flush=True)
        env = extract(str(pdf), country, from_cache_only=True)
        _, groups = line_item_groups(env)
        lines, bundles = load_quotation(str(config.TESTING_DOCS_DIR / quote))
        report = reconcile(env, groups, lines, bundles, master=master)
        out = out_dir / f"{_safe(pdf_rel)}.xlsx"
        write_workbook(env, out, report, has_master=master is not None, master=master)
        print(f" -> {out.name}")

    for pdf in sorted(config.CORPUS_DIR.glob("Annex*.pdf")):
        country = infer_country(pdf)
        print(f"  {pdf.name} [{country}] ...", end="", flush=True)
        if not country:
            print(" SKIPPED (could not infer country)"); continue
        env = extract(str(pdf), country, from_cache_only=True)
        out = out_dir / f"{_safe(pdf)}.xlsx"      # report name matches the PDF name
        write_workbook(env, out, master=master)
        print(f" -> {out.name}")


def _load_any(path, country, from_cache_only):
    """A .pdf is extracted with the given country template; a .json is an envelope."""
    path = str(path)
    if path.lower().endswith(".json"):
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    return extract(path, country, from_cache_only=from_cache_only)


def main(argv=None):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    p = argparse.ArgumentParser(
        description="Excel reports for any files. Documents (.pdf/.json), the "
                    "quotation (.csv) and the master data (.xls/.xlsx) are told "
                    "apart automatically by file type. PDFs need --country.")
    p.add_argument("inputs", nargs="*", help="any mix of PDF/JSON documents, a "
                                             "quotation .csv, and a master-data .xls")
    p.add_argument("--country", help="template for PDF inputs (front-end selection)")
    p.add_argument("--from-cache-only", action="store_true")
    p.add_argument("--corpus", action="store_true", help="regenerate the built-in test corpus")
    p.add_argument("--out", default=str(config.REPORTS_DIR))
    args = p.parse_args(argv)

    if args.corpus or not args.inputs:
        print(f"Generating Excel reports for the corpus -> {args.out}")
        run_corpus(args.out)
        print("done.")
        return 0

    # Classify inputs by type â€” no need to tell us which is which.
    docs, quote_path, master_path = [], None, None
    for inp in args.inputs:
        low = inp.lower()
        if low.endswith((".pdf", ".json")):
            docs.append(inp)
        elif low.endswith(".csv"):
            quote_path = inp
        elif low.endswith((".xls", ".xlsx")):
            master_path = inp
    if quote_path:
        print(f"  quotation : {pathlib.Path(quote_path).name}")
    if master_path:
        print(f"  master    : {pathlib.Path(master_path).name}")

    pdf_inputs = [d for d in docs if d.lower().endswith(".pdf")]
    if pdf_inputs and not args.country:
        print("error: PDF inputs need --country (the front-end selection).", file=sys.stderr)
        return 1

    out_dir = pathlib.Path(args.out); out_dir.mkdir(parents=True, exist_ok=True)
    master = load_sfdc(master_path) if master_path else None
    for inp in docs:
        print(f"  {pathlib.Path(inp).name} ...", end="", flush=True)
        env = _load_any(inp, args.country, args.from_cache_only)
        dt = env.get("doc_type")
        report = None
        if dt in ("purchase_order", "sales_contract"):
            if not quote_path:
                print(" (needs a quotation .csv for reconciliation)", end="")
            else:
                _, groups = line_item_groups(env)
                lines, bundles = load_quotation(quote_path)
                report = reconcile(env, groups, lines, bundles, master=master)
        out = out_dir / f"{_safe(inp)}.xlsx"
        write_workbook(env, out, report, has_master=master is not None, master=master)
        print(f" -> {out.name}  [{dt}]")
    print("done.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
