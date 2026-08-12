"""The reconciliation sheet — the point of a PO or contract report.

One row per document line, carrying every answer in a column of its own: what the
quotation said, what the prices were judged against, and what the GE master knows
about the product. Banners keep ONE colour whatever the outcome; the per-line
Status column carries the green/amber/red signal at the row it applies to.
"""
from openpyxl.styles import Alignment, Font
from openpyxl.utils import get_column_letter

from pipeline import config
from pipeline.matching.verdicts import NO, REVIEW
from pipeline.reporting.styles import (GREEN, HEAD, NOT_CHECKED, NOT_FOUND, RED,
                                      YELLOW, _band, _fmt, _header_row, _num,
                                      _status_fill)


def _price_block(ws, row, ncols, ck, title="TOTAL / PRICE CHECK"):
    """The price check for one specification (or for the whole document), in the
    label/value form the report has always used."""
    done = ck["status"] is not None
    _band(ws, row, ncols, title, HEAD, Font(bold=True, color="FFFFFF", size=12))
    row += 1
    pairs = [(ck["doc_label"], _num(ck["document"])),
             (ck["expected_label"], _num(ck["expected"]) if done else NOT_FOUND),
             ("Difference", _num(ck["delta"]) if done else ""),
             ("Result", ("PASS" if ck["status"] == "pass" else "FAIL") if done
              else NOT_CHECKED)]
    for label, val in pairs:
        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=2)
        ws.cell(row=row, column=1, value=label).font = Font(bold=True)
        ws.merge_cells(start_row=row, start_column=3, end_row=row, end_column=ncols)
        c = ws.cell(row=row, column=3, value=val)
        if label == "Result":
            c.font = Font(bold=True)
            if done:
                c.fill = GREEN if ck["status"] == "pass" else RED
        row += 1
    return row + 1


def _sheet_reconcile(wb, report, has_master=False):
    ws = wb.create_sheet("Reconciliation")
    # Columns: Doc Part, Quote Part, Desc, Qty, OCR conf, Desc% (+ Status verdict).
    master = (report.get("master") or {}).get("bundles") if has_master else None
    priced = report.get("has_prices")       # a sales contract prices no line
    cols = ["Status", "Doc Part#", "Quote Part#", "Description", "Qty",
            "OCR conf", "Desc % match"]
    if priced:
        cols += ["PDF price", "Quote price", "Price matches?"]
    n_own = len(cols)                       # columns proven from the document/quote
    # Widths chosen so every header sits on one line and cell text is visible.
    widths = [12, 16, 16, 50, 6, 10, 13] + ([18, 18, 15] if priced else []) \
        + ([24, 22, 16, 18] if master else [])
    if master:
        # …the rest are the GE master's answer for this line: the product it
        # belongs to, and one column per question the master can answer
        cols += ["GE Product", "GE Department", "Product matches?",
                 "Department matches?"]
    ncols = len(cols)
    title_font = Font(bold=True, color="FFFFFF", size=15)
    dark13 = Font(bold=True, color="000000", size=12)   # readable on light banners

    _band(ws, 1, ncols, "Summary", HEAD, title_font)

    # Overall counts (the one summary line kept).
    tot = {"match": 0, "mismatch": 0, "uncertain": 0, "items": 0, "no_quote": 0}
    for g in report["groups"]:
        t = g.get("tally") or {}
        for k in ("match", "mismatch", "uncertain"):
            tot[k] += t.get(k, 0)
        tot["items"] += g["items"]
        if g["verdict"] != "reconciled":
            tot["no_quote"] += g["items"]
    # Banners keep ONE colour whatever the outcome — a full-width red or green
    # header shouts a verdict over the whole sheet. The per-line Status column
    # still carries the green/amber/red signal, at the row it actually applies to.
    extra = f"      ·      {tot['no_quote']} NO QUOTE" if tot["no_quote"] else ""
    _band(ws, 2, ncols,
          f"{tot['match']} MATCH      ·      {tot['mismatch']} MISMATCH      "
          f"·      {tot['uncertain']} UNCERTAIN{extra}        (of {tot['items']} line items)",
          YELLOW, Font(bold=True, size=13))
    row = 4
    multi = len(report["groups"]) > 1
    for g in report["groups"]:
        if g["verdict"] != "reconciled":
            _band(ws, row, ncols, f"{g['group_id']} — {g['verdict'].upper()}", YELLOW, dark13)
            row += 2
            continue
        # Only label groups when there is more than one (a lone "all" needs none).
        if multi:
            _band(ws, row, ncols, str(g["group_id"]), YELLOW, dark13)
            row += 1
        if master:
            # a tab over the last two columns, so nobody mistakes them for
            # something read off the document itself
            ws.merge_cells(start_row=row, start_column=n_own + 1,
                           end_row=row, end_column=ncols)
            tab = ws.cell(row=row, column=n_own + 1, value="FROM GE PRODUCT MASTER")
            tab.fill = HEAD
            tab.font = Font(bold=True, color="FFFFFF", size=9)
            tab.alignment = Alignment(horizontal="center", vertical="center")
            row += 1
        _header_row(ws, cols, row)
        row += 1
        for ln in g["lines"]:
            mc = ln.get("min_confidence")
            ds = ln.get("desc_score")
            # No quotation line matched this part: say so in both quote-derived
            # columns, rather than leaving blanks that read as "not checked".
            quoted = ln.get("matched_csv_part")
            pct = f"{ds:.0f}%" if isinstance(ds, (int, float)) else (
                "" if quoted else NOT_FOUND)
            vals = [ln["status"].upper(), ln["part_number"], quoted or NOT_FOUND,
                    ln["description"], ln["quantity"],
                    round(mc, 2) if isinstance(mc, float) else mc, pct]
            if priced:
                vals += [ln.get("pdf_price"), ln.get("quote_price"),
                         ln.get("check_price") or NOT_CHECKED]
            if master:
                # inherited from the quoted bundle this line belongs to; with no
                # quote line there is no bundle, so nothing can be said about it
                vals += [ln.get("master_product") or NOT_FOUND,
                         ln.get("master_department") or NOT_FOUND,
                         ln.get("check_real") or NOT_CHECKED,
                         ln.get("check_department") or NOT_CHECKED]
            fill = _status_fill(ln["status"])
            money_cols = (8, 9) if priced else ()
            for c, v in enumerate(vals, 1):
                cell = ws.cell(row=row, column=c,
                               value=v if c in money_cols else _fmt(v))
                if c in money_cols and isinstance(v, (int, float)):
                    cell.number_format = "#,##0.00"
                # EVERY cell aligns top: when the description wraps to two lines,
                # bottom-aligned neighbours (Excel's default) sink to the foot of
                # the tall row and read as if they belonged to the next line.
                cell.alignment = Alignment(vertical="top",
                                           wrap_text=c in (4, n_own + 1, n_own + 2))
                if c == 7 and isinstance(ds, (int, float)) and ds < config.REPORT_DESC_REVIEW:
                    cell.fill = YELLOW                      # low description agreement → review
                if v in (NO, REVIEW) and c >= 8:
                    cell.fill = YELLOW                      # a check that did not pass
                if c in (n_own + 1, n_own + 2) and ln.get("check_fits") == NO:
                    # this line's product/department is the odd one out in the
                    # order — no column of its own, it shows on the evidence
                    cell.fill = YELLOW
                if c == 1:
                    cell.font = Font(bold=True)
                    if fill:
                        cell.fill = fill
            row += 1
        row += 1
        # this specification's own price check, directly under its lines
        for ck in report.get("price_checks", []):
            if ck["group_id"] == g["group_id"]:
                row = _price_block(ws, row, ncols, ck,
                                   "SPECIFICATION TOTAL / PRICE CHECK")

    # ── document-wide price checks, after everything ──────────────────────────
    for ck in report.get("price_checks", []):
        if ck["group_id"] is None:
            row = _price_block(ws, row, ncols, ck)

    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
