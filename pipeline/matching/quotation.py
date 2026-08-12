"""The two inputs reconciliation compares: the quotation, and the document.

    quotation_rows(path)       every row of a quotation, whatever its file format
    load_quotation(path)       …split into line items and their bundles
    line_item_groups(env)      an in-memory envelope, as match inputs
    load_envelope(path)        …the same, read from an envelope.json

A quotation may arrive as a .csv, a real .xlsx, or the HTML-table-named-.xls that
SFDC exports (the product master is one of those). `quotation_rows` hides the
difference: whatever the format, every stage above it sees the same list of
{column heading: text} rows, with values as TEXT exactly as a CSV would give them.
That is deliberate — the parsers downstream (money, quantities, levels) are built
for the messy strings a document really contains, and must not be handed a
spreadsheet's guess at a type.

The document side is deliberately narrowed here to the fields matching uses, so
reconciliation never reaches back into the raw envelope.
"""
import csv
import json
import pathlib

from pipeline.matching.normalize import csv_num

_EXCEL_SUFFIXES = (".xlsx", ".xlsm", ".xltx", ".xltm")


def quotation_rows(path):
    """Every row of a quotation as {column heading: text}.

    .csv                     read as text, as it always was
    .xlsx / .xlsm            read with openpyxl
    .xls                     SFDC exports an HTML table under this name, so it is
                             read as HTML; a true binary .xls is rejected clearly
    """
    p = pathlib.Path(path)
    suffix = p.suffix.lower()
    if suffix in _EXCEL_SUFFIXES:
        return _rows_from_xlsx(p)
    if suffix == ".xls":
        return _rows_from_html(p)
    with open(p, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def _cell_text(v):
    """A spreadsheet cell as the text a CSV would have held.

    Excel stores every number as a float, so a Level of 0 arrives as 0.0 and a
    quantity of 1 as 1.0. Written back out naively those become "0.0" and "1.0",
    which int() then refuses and the row is silently dropped. Whole numbers are
    therefore rendered without their fractional part, and nothing is rounded.
    """
    if v is None:
        return ""
    if isinstance(v, bool):
        return "TRUE" if v else "FALSE"
    if isinstance(v, float):
        if v.is_integer():
            return str(int(v))
        return repr(v)          # 14209.74915, never 1.420974915e+04
    return str(v)


def _rows_from_xlsx(path):
    from openpyxl import load_workbook
    wb = load_workbook(path, read_only=True, data_only=True)
    ws = wb.worksheets[0]
    rows = ws.iter_rows(values_only=True)
    try:
        header = [_cell_text(h).strip() for h in next(rows)]
    except StopIteration:
        return []
    out = []
    for row in rows:
        if not any(v is not None and str(v).strip() for v in row):
            continue
        out.append({h: _cell_text(v) for h, v in zip(header, row) if h})
    wb.close()
    return out


def _rows_from_html(path):
    """SFDC exports an HTML <table> and names it .xls — the product master is one.

    CAVEAT, and it is the format's, not ours: HTML collapses a run of spaces to
    one, so a description written "O2 hose,  3 m" in the .csv reads back as
    "O2 hose, 3 m" here. Values are otherwise identical. It costs a point or two
    of description similarity and never changes a part number, a quantity or a
    price. Nothing normalises it away, because doing so would silently rewrite
    what a .csv or .xlsx really said.

    A genuine binary .xls would need an extra dependency (xlrd), so it is refused
    with an explanation rather than mis-parsed."""
    import pandas as pd
    try:
        frames = pd.read_html(str(path))
    except Exception as e:      # ValueError for "no tables", ImportError for a
        raise ValueError(       # binary file no HTML parser can make sense of
            f"{path.name} is not an HTML-style .xls export (a real binary .xls "
            f"is not supported). Save it as .xlsx or .csv and try again "
            f"— original error: {e}") from e
    if not frames:
        raise ValueError(f"{path.name} contains no table")
    df = frames[0].fillna("")
    header = [str(c).strip() for c in df.columns]
    return [{h: _cell_text(v) for h, v in zip(header, row)}
            for row in df.itertuples(index=False, name=None)]


def load_quotation(path):
    """Return (line_items level>=1, bundles level==0).

    Rows are in document order, so every level>=1 line belongs to the level-0
    bundle above it. That parent link is what lets the SFDC master — which is
    written at bundle grain — say anything about a catalog-part line."""
    lines, bundles = [], []
    parent = None
    for row in quotation_rows(path):
        level = (row.get("Level") or "").strip()
        part = (row.get("Part Number") or "").strip()
        if not level:
            continue
        try:
            lvl = int(level)
        except ValueError:
            continue
        if lvl == 0:
            parent = part
        rec = {
            "bundle": part if lvl == 0 else parent,
            "part_number": part,
            "description": (row.get("Description") or "").strip(),
            "quantity": (row.get("Extended Quantity") or "").strip(),
            # what one costs before discount, and what the line comes to after
            # it. Only the second is comparable with a document's line total; the
            # first is shown so a reader can see the unit the quantity multiplies.
            "unit_base_price": csv_num(row.get("Unit Base Price") or ""),
            "total_sp": csv_num(row.get("Total SP * Quantity") or ""),
            "total_sp_tax": csv_num(row.get("Total SP with Tax * Quantity") or ""),
            "currency": (row.get("Currency") or "").strip(),
            "modality": (row.get("Modality -") or "").strip(),
            "level": lvl,
        }
        (bundles if lvl == 0 else lines).append(rec)
    return lines, bundles


# The name this had when quotations were only ever CSVs. Kept because the golden
# tests and the deprecated flat `reconcile` module both call it.
load_csv = load_quotation


def line_item_groups(env):
    """(envelope, groups) — the envelope's line items in the shape matching wants."""
    groups = []
    for g in env.get("groups", []):
        items = []
        for r in g.get("records", []):
            if r.get("entity") not in ("line_item", "price_list_item"):
                continue
            items.append({
                "part_number": r.get("part_number", ""),
                "description": r.get("description", ""),
                "quantity": r.get("quantity", ""),
                "unit_price": _amt(r.get("unit_price")),
                "line_total": _amt(r.get("line_total")),
                "min_confidence": r.get("min_confidence"),
                "confidence": r.get("confidence", {}),
                # kept so a reader can be pointed back at the page this came from,
                # and so a figure is never shown without saying what currency it is
                "page": r.get("page"),
                "currency": (r.get("unit_price") or r.get("line_total")
                             or {}).get("currency"),
            })
        groups.append({
            "group_id": g.get("group_id", "all"),
            "spec_price": _amt(g.get("attachments", {}).get("spec_price")),
            "items": items,
        })
    return env, groups


def load_envelope(path):
    """line_item_groups() for an envelope that is still on disk."""
    with open(path, encoding="utf-8") as f:
        env = json.load(f)
    return line_item_groups(env)


def _amt(v):
    if isinstance(v, dict):
        return v.get("amount")
    return None
