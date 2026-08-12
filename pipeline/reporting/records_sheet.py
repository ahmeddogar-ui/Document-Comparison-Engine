"""The Records sheet — every extracted row exactly as the envelope holds it.

One row per extracted record, one column per field any record carries, with the
OCR confidence colour-coded at the end. A purchase order or contract gets this
after its Reconciliation sheet; an annex has its own sheet instead.
"""
from openpyxl.styles import Alignment
from openpyxl.utils import get_column_letter

from pipeline.reporting.styles import _conf_fill, _header_row
from pipeline.reporting.text import _fmt_field


def _sheet_records(wb, env):
    ws = wb.create_sheet("Records")
    recs = [r for g in env.get("groups", []) for r in g["records"]]
    if not recs:
        ws["A1"] = "No records extracted."
        return
    skip = {"entity", "page", "confidence", "min_confidence"}
    fields = []
    for r in recs:
        for k in r:
            if k not in skip and k not in fields:
                fields.append(k)
    headers = ["group", "entity"] + fields + ["page", "OCR conf"]
    _header_row(ws, headers)
    gid_by_rec = {id(r): g["group_id"] for g in env["groups"] for r in g["records"]}
    rownum = 2
    for r in recs:
        mc = r.get("min_confidence")
        vals = [gid_by_rec.get(id(r), ""), r.get("entity")]
        vals += [_fmt_field(r.get(f)) for f in fields]
        vals += [r.get("page"), round(mc, 2) if isinstance(mc, float) else mc]
        for c, v in enumerate(vals, 1):
            cell = ws.cell(row=rownum, column=c, value=v)
            cell.alignment = Alignment(vertical="top", wrap_text=True)
            if c == len(vals):                       # colour the confidence cell
                fill = _conf_fill(mc)
                if fill:
                    cell.fill = fill
        rownum += 1
    ws.freeze_panes = "B2"
    # sensible fixed widths (autosize makes wrapped columns absurdly wide)
    wmap = {"group": 14, "entity": 14, "part_number": 16, "description": 46,
            "modality": 26, "products": 40, "discount": 18, "sales_target": 15,
            "delivery_terms": 16, "prices": 30, "quantity": 7, "unit_price": 16,
            "line_total": 16, "page": 6, "OCR conf": 9}
    for i, h in enumerate(headers, 1):
        ws.column_dimensions[get_column_letter(i)].width = wmap.get(h, 18)
