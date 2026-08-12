"""CLI: any PDF in, one JSON envelope out.

    py -m pipeline.cli.extract <pdf> --country <country> [--out <json>]
                              [--from-cache-only]

The country selects the template, which fixes the document type and the column
map — there is no classifier and no model.

Exit codes: 0 ok, 1 usage/IO error, 2 unknown country. See OPUS_BRIEF.md step 7.
"""
import sys
import json
import argparse
import pathlib

from rich.console import Console
from rich.table import Table as RTable
from rich import box

from pipeline.documents.templates import TEMPLATES
from pipeline.extraction.pipeline import extract


def _summary(env, console):
    meta = env.get("metadata", {})
    mt = RTable(title=f"Extraction — {env['doc_type']}", box=box.ROUNDED, show_header=False)
    mt.add_column("Field", style="bold cyan")
    mt.add_column("Value", style="white")
    for k, v in meta.items():
        if isinstance(v, dict) and "value" in v:
            v = v["value"]
        mt.add_row(k, str(v) if v else "[dim]—[/dim]")
    for k, v in env.get("document_attachments", {}).items():
        mt.add_row(f"[attach] {k}", f"{v.get('amount')} {v.get('currency') or ''}")
    console.print(mt)

    for g in env.get("groups", []):
        gt = RTable(title=f"Group {g['group_id']} — {len(g['records'])} record(s)",
                    box=box.ROUNDED, header_style="bold magenta")
        for att, v in g.get("attachments", {}).items():
            gt.caption = (gt.caption or "") + f"  {att}={v.get('amount')} {v.get('currency') or ''}"
        cols = _record_columns(g["records"])
        for c in cols:
            gt.add_column(c, style="white", overflow="fold")
        for r in g["records"][:60]:
            gt.add_row(*[_fmt(r.get(c)) for c in cols])
        console.print(gt)

    diag = env.get("diagnostics", {})
    inv = diag.get("invariants", [])
    if inv:
        it = RTable(title="Invariants", box=box.ROUNDED, header_style="bold cyan")
        it.add_column("Name"); it.add_column("Status"); it.add_column("Detail")
        for i in inv:
            color = {"pass": "green", "fail": "bold red", "skipped": "yellow"}[i["status"]]
            it.add_row(i["name"], f"[{color}]{i['status']}[/{color}]", i["detail"])
        console.print(it)
    if diag.get("degraded"):
        console.print(f"[yellow]degraded:[/yellow] {len(diag['degraded'])} note(s)")
        for d in diag["degraded"]:
            console.print(f"  [dim]- {d}[/dim]")


def _record_columns(records):
    cols = []
    for r in records:
        for k in r:
            if k not in cols and k != "entity":
                cols.append(k)
    return ["entity"] + cols if records else []


def _fmt(v):
    if v is None:
        return "[dim]—[/dim]"
    if isinstance(v, dict):
        if "amount" in v:
            return f"{v.get('amount')} {v.get('currency') or ''}".strip()
        return json.dumps(v, ensure_ascii=False)
    return str(v)


def main(argv=None):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    p = argparse.ArgumentParser(description="Extract a PDF to the unified envelope.")
    p.add_argument("pdf")
    p.add_argument("--country", required=True,
                   help="country/template selected by the front end, e.g. "
                        + ", ".join(sorted(TEMPLATES)))
    p.add_argument("--out")
    p.add_argument("--from-cache-only", action="store_true")
    args = p.parse_args(argv)

    path = pathlib.Path(args.pdf)
    if not path.exists() or path.suffix.lower() != ".pdf":
        print(f"error: not a PDF file: {args.pdf}", file=sys.stderr)
        return 1

    console = Console()
    try:
        env = extract(str(path), args.country, from_cache_only=args.from_cache_only)
    except KeyError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2

    out_path = args.out or (path.stem + ".json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(env, f, ensure_ascii=False, indent=2)
    _summary(env, console)
    console.print(f"\n[green]wrote[/green] {out_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
