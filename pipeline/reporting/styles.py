"""How every sheet looks: the palette, and the primitives that draw with it.

Nothing here knows what a document is — these are the shapes a report is built
from (a banner, a header row, a colour for a confidence, a fitted row height).
"""
import json
import textwrap

from openpyxl.styles import Alignment, Font, PatternFill

from pipeline import config

GREEN = PatternFill("solid", fgColor="C6EFCE")
YELLOW = PatternFill("solid", fgColor="FFEB9C")
RED = PatternFill("solid", fgColor="FFC7CE")
HEAD = PatternFill("solid", fgColor="305496")
# Columns the system adds by looking a value up, rather than reading it off the
# document: orange header, so nobody mistakes one for something the PDF said.
SYS_HEAD = PatternFill("solid", fgColor="ED7D31")
SYS_CELL = PatternFill("solid", fgColor="FCE4D6")   # …and the lookup found nothing
HEAD_FONT = Font(bold=True, color="FFFFFF")
NOT_FOUND = "NOT FOUND"       # the quotation had no matching line
NOT_CHECKED = "NOT CHECKED"   # …so a check that depends on it could not run


def _fmt(v):
    if v is None:
        return ""
    if isinstance(v, dict):
        if "amount" in v:
            return f"{v.get('amount')} {v.get('currency') or ''}".strip()
        return json.dumps(v, ensure_ascii=False)
    return v


def _num(v):
    return f"{v:,.2f}" if isinstance(v, (int, float)) else _fmt(v)


def _conf_fill(mc):
    if mc is None:
        return None
    if mc >= config.REPORT_CONF_GREEN:
        return GREEN
    if mc >= config.REPORT_CONF_YELLOW:
        return YELLOW
    return RED


def _status_fill(status):
    return {"match": GREEN, "uncertain": YELLOW, "mismatch": RED}.get(status)


def _header_row(ws, headers, row=1):
    for c, h in enumerate(headers, 1):
        cell = ws.cell(row=row, column=c, value=h)
        cell.fill = HEAD
        cell.font = HEAD_FONT
        cell.alignment = Alignment(vertical="center", wrap_text=True)


def _band(ws, row, ncols, text, fill, font):
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=ncols)
    c = ws.cell(row=row, column=1, value=text)
    c.fill = fill
    c.font = font
    c.alignment = Alignment(vertical="center", horizontal="left", indent=1)
    ws.row_dimensions[row].height = 26


def _wrapped_lines(text, width_chars):
    """How many lines this text needs at that column width (word wrap).

    A column width is measured in '0'-glyph widths, but the font is proportional:
    ALL-CAPS header text runs ~25% wider per character, so it must be wrapped
    against a narrower effective width or the row is sized too short and clips."""
    s = str(text or "")
    if not s.strip():
        return 1
    letters = [c for c in s if c.isalpha()]
    caps = letters and sum(1 for c in letters if c.isupper()) / len(letters) > 0.7
    usable = max(4, int(width_chars * (0.80 if caps else 0.95)))
    return max(1, len(textwrap.wrap(s, usable)))


def _fit_row_height(ws, row, lines):
    """Excel does NOT auto-fit the height of a row containing merged cells, so a
    wrapped two-level header silently clips. Size those rows ourselves."""
    ws.row_dimensions[row].height = max(15, lines * 15 + 3)
