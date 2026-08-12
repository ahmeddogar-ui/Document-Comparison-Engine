"""Tables an annex prints that belong to no entity — kept exactly as they are.

A service-responsibility matrix has its own unique columns, so no DocSpec entity
claims it. Rather than lose it or fold it into another table's schema, extraction
surfaces it raw and this module renders it: translated, cleaned, empty columns
dropped, and the two-level header Azure flattened put back.
"""
import math

from openpyxl.styles import Alignment, Font
from openpyxl.utils import get_column_letter

from pipeline.reporting.styles import (HEAD, HEAD_FONT, NOT_FOUND, SYS_CELL, SYS_HEAD,
                                      _band, _fit_row_height, _header_row,
                                      _wrapped_lines)
from pipeline.reporting.text import _clean_ocr, _translate

_SYS_HEADERS = ("Modality Found?", "GE Modality")


def _extra_table_title(headers):
    blob = " ".join(headers).lower()
    if any(k in blob for k in ("service", "warranty", "responsibility")):
        return "Service"
    if "hcat" in blob or "transfer price" in blob:
        return "Price List"
    if "product name" in blob:
        return "Coverage"
    return "Table"


def _common_words(a, b):
    n = 0
    for x, y in zip(a, b):
        if x != y:
            break
        n += 1
    return n


def _header_groups(headers):
    """Azure flattens a two-level header ("GROUP LEAF") into one long string per
    column, e.g. "SERVICE REPAIR & PREVENTIVE MAINTENANCE RESPONSIBILITY STANDARD
    WARRANTY PERIOD (YES /NO)". Recover the two levels — a run of adjacent columns
    sharing a multi-word prefix is one group — so the leaf labels stay short enough
    to read in a sane column width. Returns (group_per_col, leaf_per_col)."""
    words = [str(h or "").split() for h in headers]
    groups = [None] * len(headers)
    leaves = [str(h or "") for h in headers]
    i = 0
    while i < len(headers):
        j = i + 1
        while j < len(headers) and _common_words(words[i], words[j]) >= 2:
            j += 1
        if j - i >= 2:
            n = min(_common_words(words[i], words[k]) for k in range(i + 1, j))
            if n >= 2:
                for k in range(i, j):
                    groups[k] = " ".join(words[k][:n])
                    leaves[k] = " ".join(words[k][n:]) or " ".join(words[k][:n])
            i = j
            continue
        i += 1
    return groups, leaves


def _extra_widths(leaves, rows):
    """Width from the CONTENT, not the header blob: a header wraps over several
    lines, so it only needs to fit its longest word, while a cell must fit its
    text. Keeps a 'Yes' column narrow and a remarks column wide."""
    widths = []
    for j, h in enumerate(leaves):
        longest_word = max((len(w) for w in str(h).split()), default=8)
        data = max((len(str(r[j] or "")) for r in rows), default=0)
        widths.append(min(max(data, longest_word + 2, 14), 30))
    return widths


def _header_block_lines(groups, leaves, widths):
    """Lines needed by the group row and by the leaf row. A column with no group
    is merged across both rows, so its text shares the two heights."""
    grp, leaf, c = 1, 1, 0
    while c < len(leaves):
        if groups[c] is None:
            half = math.ceil(_wrapped_lines(leaves[c], widths[c]) / 2)
            grp, leaf = max(grp, half), max(leaf, half)
            c += 1
            continue
        end = c
        while end + 1 < len(leaves) and groups[end + 1] == groups[c]:
            end += 1
        grp = max(grp, _wrapped_lines(groups[c], sum(widths[c:end + 1])))
        for k in range(c, end + 1):
            leaf = max(leaf, _wrapped_lines(leaves[k], widths[k]))
        c = end + 1
    return grp, leaf


def _group_header_row(ws, groups, row):
    c = 0
    while c < len(groups):
        end = c
        while end + 1 < len(groups) and groups[end + 1] == groups[c] and groups[c]:
            end += 1
        cell = ws.cell(row=row, column=c + 1, value=groups[c])
        cell.font = HEAD_FONT
        cell.alignment = Alignment(vertical="center", horizontal="center", wrap_text=True)
        for k in range(c + 1, end + 2):
            ws.cell(row=row, column=k).fill = HEAD
        if end > c:
            ws.merge_cells(start_row=row, start_column=c + 1, end_row=row, end_column=end + 1)
        c = end + 1


def _annex_extra_table(ws, start_row, tbl, tr, matcher=None):
    """A table with its own unique columns (a service-responsibility matrix) kept
    exactly as it is — translated, cleaned, empty columns dropped, nothing merged
    into another table's schema — placed under the annex's own table."""
    headers = [_translate(_clean_ocr(h), tr) for h in tbl["headers"]]
    rows = [[_translate(_clean_ocr(c), tr) for c in row] for row in tbl["rows"]]
    keep = [j for j in range(len(headers))
            if str(headers[j] or "").strip() or any(str(r[j] or "").strip() for r in rows)]
    headers = [headers[j] for j in keep]
    rows = [[r[j] for j in keep] for r in rows]
    # this table names modalities of its own, so it gets the same lookup
    mod_at = next((j for j, h in enumerate(headers)
                   if "MODALITY" in str(h).upper()), None)
    if matcher and mod_at is not None:
        headers += list(_SYS_HEADERS)
        for row in rows:
            term, _portfolio, verdict = matcher(row[mod_at])
            row += ["YES" if verdict else "NO", term or NOT_FOUND]
    ncols = len(headers)
    if not ncols:
        return start_row

    groups, leaves = _header_groups(headers)
    # Claim the column widths FIRST: the row heights below depend on how wide each
    # column ends up, which may be wider than this table asked for (a table above
    # on the same sheet already claimed it).
    for i, w in enumerate(_extra_widths(leaves, rows), 1):
        col = ws.column_dimensions[get_column_letter(i)]
        col.width = max(col.width or 0, w)
    widths = [ws.column_dimensions[get_column_letter(i)].width for i in range(1, ncols + 1)]

    _band(ws, start_row, ncols, f"{_extra_table_title(headers).upper()} — {len(rows)} rows",
          HEAD, Font(bold=True, color="FFFFFF", size=12))
    r = start_row + 1
    if any(groups):
        grp_row, hdr_row = r, r + 1
        grp_lines, leaf_lines = _header_block_lines(groups, leaves, widths)
        _fit_row_height(ws, grp_row, grp_lines)
        _fit_row_height(ws, hdr_row, leaf_lines)
        _group_header_row(ws, groups, grp_row)
        for c, leaf in enumerate(leaves, 1):
            # a column with no group spans both header rows, as it does in print
            top = groups[c - 1] is None
            cell = ws.cell(row=grp_row if top else hdr_row, column=c, value=leaf)
            cell.fill = HEAD
            cell.font = HEAD_FONT
            cell.alignment = Alignment(vertical="center", horizontal="center",
                                       wrap_text=True)
            if top:
                ws.cell(row=hdr_row, column=c).fill = HEAD
                ws.merge_cells(start_row=grp_row, start_column=c,
                               end_row=hdr_row, end_column=c)
        r = hdr_row + 1
    else:
        _header_row(ws, leaves, r)
        _fit_row_height(ws, r, max(_wrapped_lines(h, w) for h, w in zip(leaves, widths)))
        r += 1
    # a column of short flags (Yes/No) reads best centred, like the printed table
    centred = {c for c in range(1, ncols + 1)
               if max((len(str(row[c - 1] or "")) for row in rows), default=0) <= 6}
    sys_cols = {c for c in range(1, ncols + 1) if leaves[c - 1] in _SYS_HEADERS}
    for c in sys_cols:                      # looked up, not read off the document
        # an ungrouped column is merged across BOTH header rows, so colour both
        for hr in ({grp_row, hdr_row} if any(groups) else {r - 1}):
            ws.cell(row=hr, column=c).fill = SYS_HEAD
    for vals in rows:
        for c, v in enumerate(vals, 1):
            cell = ws.cell(row=r, column=c, value=v)
            if c in sys_cols and v in ("NO", NOT_FOUND):
                cell.fill = SYS_CELL        # the lookup found nothing
            cell.alignment = Alignment(wrap_text=True, vertical="top",
                                       horizontal="center" if c in centred else None)
        _fit_row_height(ws, r, max(_wrapped_lines(v, w) for v, w in zip(vals, widths)))
        r += 1
    return r + 1
