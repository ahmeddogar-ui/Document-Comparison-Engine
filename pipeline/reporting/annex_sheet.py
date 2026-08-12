"""The annex sheet: one annex, one sheet.

A dealer annex carries its own entitlements rather than being reconciled against
anything, so its report is the annex's own table — discounts or coverage — with
its price list and any table of its own below it, in the order they are printed.
"""
import re

from openpyxl.styles import Alignment, Font
from openpyxl.utils import get_column_letter

from pipeline.documents import templates
from pipeline.matching.modality import match_modality, modality_vocabulary
from pipeline.reporting.extra_tables import _SYS_HEADERS, _annex_extra_table
from pipeline.reporting.styles import (HEAD, NOT_FOUND, SYS_CELL, SYS_HEAD,
                                      _band, _header_row)
from pipeline.reporting.text import (_BARE_AMOUNT_RE, _country_translations,
                                    _fmt_field, _meta_val, _translate)


def _annex_header(ws, env, ncols, country):
    _band(ws, 1, ncols, "DEALER ANNEX", HEAD,
          Font(bold=True, color="FFFFFF", size=15))
    row = 2
    # Country/Territory intentionally omitted from output.
    fields = [("Agreement no", _meta_val(env, "agreement_number")),
              ("Effective years", _meta_val(env, "effective_years")),
              ("Payment terms", _meta_val(env, "payment_terms"))]
    for label, val in fields:
        if not val:
            continue
        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=2)
        ws.cell(row=row, column=1, value=label).font = Font(bold=True)
        ws.merge_cells(start_row=row, start_column=3, end_row=row, end_column=ncols)
        c = ws.cell(row=row, column=3, value=str(val))
        c.alignment = Alignment(wrap_text=True, vertical="center")
        row += 1
    return row + 1


def _annex_table(ws, start_row, title, headers, rows, widths, wrap_cols=(), num_cols=(),
                 sys_cols=()):
    ncols = len(headers)
    _band(ws, start_row, ncols, title, HEAD, Font(bold=True, color="FFFFFF", size=12))
    r = start_row + 1
    _header_row(ws, headers, r)
    for c in num_cols:                    # a numeric header sits over its figures
        ws.cell(row=r, column=c).alignment = Alignment(
            horizontal="right", vertical="center", wrap_text=True)
    for c in sys_cols:                    # looked up, not read off the document
        ws.cell(row=r, column=c).fill = SYS_HEAD
    r += 1
    for vals in rows:
        for c, v in enumerate(vals, 1):
            cell = ws.cell(row=r, column=c, value=v)
            numeric = c in num_cols and isinstance(v, (int, float))
            if numeric:
                cell.number_format = "#,##0.00"      # a real number, so it can be summed
            if c in sys_cols and v in ("NO", NOT_FOUND):
                cell.fill = SYS_CELL                 # the lookup found nothing
            # every cell aligns to the TOP: when one column wraps to two lines, a
            # bottom-aligned neighbour (Excel's default) drops out of line with it.
            cell.alignment = Alignment(wrap_text=c in wrap_cols, vertical="top",
                                       horizontal="right" if numeric else None)
        r += 1
    for i, w in enumerate(widths, 1):
        col = ws.column_dimensions[get_column_letter(i)]
        # Tables stacked on one sheet share their columns: widen, never shrink,
        # so neither table ends up with clipped cells.
        col.width = max(col.width or 0, w)
    return r + 1


def _annex_typed_table(ws, start_row, title, defs, records, tr):
    """defs = list of (Header, getter(record)->value, width, wrap). Columns empty
    for every row are dropped, so each annex shows only the columns it has."""
    built = [[_translate(g(r), tr) for (_h, g, _w, _wr) in defs] for r in records]
    keep = [j for j in range(len(defs)) if any(str(b[j] or "").strip() for b in built)]
    headers = [defs[j][0] for j in keep]
    rows = [[b[j] for j in keep] for b in built]
    widths = [defs[j][2] for j in keep]
    wrap_cols = tuple(i + 1 for i, j in enumerate(keep) if defs[j][3])
    sys_cols = tuple(i + 1 for i, j in enumerate(keep) if defs[j][0] in _SYS_HEADERS)
    return _annex_table(ws, start_row, title, headers, rows, widths,
                        wrap_cols=wrap_cols, sys_cols=sys_cols)


def _target_getter(key):
    def _g(r):
        tv = (r.get("sales_target") or {}).get(key)
        if not isinstance(tv, dict):
            return ""
        raw = (tv.get("raw") or "").strip()
        # Only a cell that is purely an amount is reformatted. A target split by
        # kind ("Commandes :300k€ Ventes :300k€") or qualified ("... minimum
        # 1.000.000€ annuel") would otherwise be reported as a single number,
        # silently dropping the other figures and the condition attached to them.
        if tv.get("amount") is not None and _BARE_AMOUNT_RE.fullmatch(raw):
            return f"{tv['amount']:,.2f} {tv.get('currency') or ''}".strip()
        return raw     # e.g. "TBD"
    return _g


def _modality_matcher(env, master):
    """name -> (master term, portfolio, verdict), or None when there is no master."""
    if not master:
        return None
    vocab = modality_vocabulary(master)
    try:
        aliases = templates.get_template(env.get("country") or "").modality_aliases
    except Exception:
        aliases = {}
    cache = {}

    def _match(name, claimed=None):
        key = (name or "", claimed)
        if key not in cache:
            cache[key] = match_modality(key[0], vocab, aliases, claimed=claimed)
        return cache[key]
    return _match


def _modality_cols(env, master, tr):
    """Two columns answering, for each annex row, whether the modality it names is
    one the GE master lists — and under which of the master's own terms."""
    matcher = _modality_matcher(env, master)
    if not matcher:
        return []

    def _match(r):
        # a coverage table names the portfolio in "modality" and the actual
        # modality in "product segment": match the segment, but tell the lookup
        # which portfolio the row already declared so it cannot wander out of it
        segment = _translate(r.get("product_segment"), tr)
        modality = _translate(r.get("modality"), tr)
        if segment:
            return matcher(segment, claimed=matcher(modality)[1])
        return matcher(modality)

    return [("Modality Found?", lambda r: "YES" if _match(r)[2] else "NO", 16, False),
            ("GE Modality", lambda r: _match(r)[0] or NOT_FOUND, 22, True)]


def _sheet_annex(wb, env, master=None):
    country = (env.get("country") or "").title()
    tr = _country_translations(env)
    by = lambda e: [r for g in env["groups"] for r in g["records"] if r["entity"] == e]  # noqa: E731
    discs, covers, prices = by("discount_entry"), by("coverage_entry"), by("price_list_item")

    ws = wb.create_sheet("Discounts" if discs else ("Coverage" if covers else "Annex"))
    row = _annex_header(ws, env, 5, country)
    if discs:
        # dynamic Sales Target columns — one per year/label actually present.
        tkeys = []
        for r in discs:
            for k in (r.get("sales_target") or {}):
                if k not in tkeys:
                    tkeys.append(k)
        tkeys.sort()
        defs = [
            ("Area", lambda r: r.get("area"), 26, True),
            ("Modality", lambda r: r.get("modality"), 30, True),
            ("Products", lambda r: _fmt_field(r.get("products")), 46, True),
            ("Discount", lambda r: _fmt_field(r.get("discount")), 30, True),
        ]
        for k in tkeys:
            hdr = f"Sales Target {k}" if re.fullmatch(r"20\d{2}", k) else k
            defs.append((hdr, _target_getter(k), 30, True))
        defs.append(("Delivery Terms", lambda r: r.get("delivery_terms"), 26, False))
        defs += _modality_cols(env, master, tr)
        row = _annex_typed_table(ws, row, "DISCOUNTS BY MODALITY", defs, discs, tr)
    elif covers:
        row = _annex_typed_table(ws, row, "PRODUCT COVERAGE", [
            # wide enough for the longest value, so no row gains a phantom line
            ("Modality", lambda r: r.get("modality"), 27, True),
            ("Segment", lambda r: r.get("product_segment"), 35, True),
            ("Product", lambda r: r.get("product_name"), 30, True),
            ("Territory", lambda r: r.get("territory"), 25, True),
        ] + _modality_cols(env, master, tr), covers, tr)
    else:
        ws.cell(row=row, column=1,
                value="No discount or coverage rows were extracted from this annex.").font = \
            Font(italic=True, color="808080")
        row += 2

    # The multi-currency price list continues on the SAME sheet, below the
    # discounts it prices — one annex, one sheet.
    if prices:
        currencies = sorted({c for r in prices for c in (r.get("prices") or {})})
        headers = ["Part #", "Description"] + [f"Price ({c})" for c in currencies]
        rows = []
        for r in prices:
            pr = r.get("prices") or {}
            rows.append([r.get("part_number"), r.get("description")]
                        + [pr.get(c) for c in currencies])
        row = _annex_table(ws, row, f"PRICE LIST — {len(prices)} catalogue items",
                           headers, rows, [16, 50] + [14] * len(currencies),
                           wrap_cols=(2,), num_cols=tuple(range(3, 3 + len(currencies))))

    # Tables with their own unique columns (a service-responsibility matrix)
    # follow on the same sheet, each kept as its own table.
    for tbl in env.get("extra_tables", []):
        row = _annex_extra_table(ws, row, tbl, tr, _modality_matcher(env, master))
