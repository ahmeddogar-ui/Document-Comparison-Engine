"""CLI: reconcile an envelope against a quotation.

    py -m pipeline.cli.reconcile <envelope.json> [quotation.csv]
                                [--master <SFDC.xls>] [--out reconcile_report.json]

Emits reconcile_report.json alongside a Rich rendering.
"""
import sys
import json
import argparse

from rich.console import Console
from rich.table import Table
from rich import box

from pipeline import config
from pipeline.matching.master import load_sfdc
from pipeline.matching.quotation import load_envelope, load_quotation
from pipeline.matching.reconcile import reconcile


# â”€â”€ rendering â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
def render(report, console):
    console.print(f"[bold]Reconciliation â€” {report['doc_type']}[/bold]")
    for g in report["groups"]:
        console.print(f"\n[cyan]Group {g['group_id']}[/cyan]: {g['matched']}/{g['items']} "
                      f"matched â€” [bold]{g['verdict']}[/bold]")
        if g["verdict"] != "reconciled":
            continue
        tally = g.get("tally", {})
        console.print(f"  [green]{tally.get('match', 0)} match[/green] Â· "
                      f"[bold red]{tally.get('mismatch', 0)} mismatch[/bold red] Â· "
                      f"[yellow]{tally.get('uncertain', 0)} uncertain[/yellow]")
        t = Table(box=box.SIMPLE, header_style="bold")
        t.add_column("Status"); t.add_column("Doc Part#"); t.add_column("Tier")
        t.add_column("CSV Part#"); t.add_column("Conf", justify="right")
        t.add_column("Reason / issues", style="yellow")
        _mk = {"match": "[green]MATCH[/green]", "mismatch": "[bold red]MISMATCH[/bold red]",
               "uncertain": "[yellow]UNCERTAIN[/yellow]"}
        for ln in g["lines"]:
            tier = ln["match_tier"] or "â€”"
            mc = ln.get("min_confidence")
            conf = f"{mc:.2f}" if mc is not None else "â€”"
            detail = ln.get("status_reason") or ("; ".join(ln["issues"]) if ln["issues"] else "")
            t.add_row(_mk.get(ln["status"], ln["status"]), ln["part_number"], tier,
                      ln["matched_csv_part"] or "â€”", conf, detail or "[green]ok[/green]")
        console.print(t)
        cov = g.get("master_coverage")
        if cov:
            console.print(f"  [dim]Master data (family-grain): {cov['family_id']} by-id + "
                          f"{cov['family_fuzzy']} fuzzy of {cov['total']} "
                          f"= {cov['coverage']*100:.0f}% coverage[/dim]")
            sc = g.get("master_scope")
            if sc:
                console.print(f"  [dim]dominant modality: {sc['dominant_modality']} "
                              f"{sc['modalities']}[/dim]")
            elif cov["coverage"] < config.SCOPE_COVERAGE_GATE:
                console.print("  [dim]scope analysis skipped â€” insufficient master-data "
                              f"coverage ({cov['coverage']*100:.0f}% < "
                              f"{config.SCOPE_COVERAGE_GATE*100:.0f}%)[/dim]")
    if report.get("totals"):
        tt = report["totals"]
        color = "green" if tt.get("status") == "pass" else "red"
        console.print(f"\n[bold]Totals[/bold] ({tt['basis']}): "
                      f"delta [{color}]{tt.get('delta')}[/{color}] â†’ {tt.get('status')}")
    if report.get("unmatched_csv"):
        console.print(f"\n[yellow]{len(report['unmatched_csv'])} CSV line(s) with no doc match[/yellow]")


def main(argv=None):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    p = argparse.ArgumentParser()
    p.add_argument("envelope")
    p.add_argument("csv", nargs="?", help="quotation CSV (required for PO/SC)")
    p.add_argument("--master", help="SFDC master .xls (optional, PO/SC only)")
    p.add_argument("--out", default="reconcile_report.json")
    args = p.parse_args(argv)

    console = Console()
    with open(args.envelope, encoding="utf-8") as f:
        doc_type = json.load(f).get("doc_type")

    # A dealer_annex reconciles against nothing â€” it carries its own entitlements.
    if doc_type == "dealer_annex":
        console.print("[yellow]dealer_annex[/yellow]: no quotation/master expected. "
                      "Use [bold]check_discounts.py[/bold] to compare quoted discounts "
                      "against this annex's entitlements.")
        return 0
    if doc_type not in ("purchase_order", "sales_contract"):
        console.print(f"[red]Unsupported doc_type for reconciliation: {doc_type}[/red]")
        return 1
    if not args.csv:
        console.print(f"[red]{doc_type} requires a quotation CSV.[/red] "
                      "Usage: reconcile.py <envelope.json> <quotation.csv> [--master <xls>]")
        return 1

    env, groups = load_envelope(args.envelope)
    csv_lines, csv_bundles = load_quotation(args.csv)
    master = load_sfdc(args.master) if args.master else None
    if args.master and master is None:
        console.print(f"[yellow]master not found: {args.master}[/yellow]")
    report = reconcile(env, groups, csv_lines, csv_bundles, master=master)

    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    render(report, console)
    print(f"\nwrote {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
