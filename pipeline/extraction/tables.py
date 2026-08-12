"""Reconstruct tables from an Azure prebuilt-layout dict.

build_tables(layout) -> list[Table]

Grid comes from cell rowIndex/columnIndex; rowSpan/columnSpan are filled down by
copying content into every spanned position (the merged-cell fill-down the Annex P
discount/target tables require). NO polygon/y-center geometry is used (the old
wrap_ratio approach is deleted). A narrow, geometry-free de-wrap pass rejoins
cells Azure split across adjacent rowIndex values (e.g. a part number that wrapped
onto two physical lines) — every such merge is recorded on Table.notes.

Each data row also carries its source character offset (into layout["content"])
and page, so downstream grouping can split records at heading offsets even after
continuation tables are merged.

See OPUS_BRIEF.md step 3 / AUDIT_REPORT §3-B.
"""
import bisect
from dataclasses import dataclass, field

from pipeline import config


@dataclass
class Table:
    index: int
    page: int
    n_cols: int
    header: list                     # list[str]
    rows: list                       # list[list[str]]
    header_is_fallback: bool
    row_offsets: list = field(default_factory=list)   # parallel to rows
    row_pages: list = field(default_factory=list)     # parallel to rows
    row_confs: list = field(default_factory=list)     # parallel to rows: list[list[float|None]]
    notes: list = field(default_factory=list)


def build_word_index(layout):
    """Return (starts, ends, confs) sorted by start offset, from every OCR word.
    Lets any character span be mapped to the min confidence of the words it covers."""
    triples = []
    for pg in layout.get("pages", []):
        for w in pg.get("words", []):
            sp = w.get("span") or {}
            off = sp.get("offset")
            ln = sp.get("length")
            conf = w.get("confidence")
            if off is not None and ln:
                triples.append((off, off + ln, conf))
    triples.sort()
    starts = [t[0] for t in triples]
    ends = [t[1] for t in triples]
    confs = [t[2] for t in triples]
    return starts, ends, confs


def _span_conf(spans, word_index):
    """Min confidence of the words overlapping any of a cell's spans, or None."""
    starts, ends, confs = word_index
    if not starts:
        return None
    best = None
    for sp in spans or []:
        o = sp.get("offset")
        ln = sp.get("length")
        if o is None or not ln:
            continue
        hi = o + ln
        # words with start < hi; scan from the first candidate.
        i = bisect.bisect_left(starts, o) - 2
        i = max(i, 0)
        while i < len(starts) and starts[i] < hi:
            if ends[i] > o and confs[i] is not None:  # overlap
                best = confs[i] if best is None else min(best, confs[i])
            i += 1
    return best


def _cell_page(cell, table):
    br = cell.get("boundingRegions") or []
    if br:
        return br[0].get("pageNumber")
    tbr = table.get("boundingRegions") or []
    return tbr[0].get("pageNumber") if tbr else None


def _cell_offset(cell):
    spans = cell.get("spans") or []
    if spans:
        return spans[0].get("offset")
    return None


def _join_fragment(existing, fragment):
    existing = (existing or "").strip()
    fragment = (fragment or "").strip()
    if existing and fragment:
        return f"{existing} {fragment}"
    return existing or fragment


def _build_grid(table, word_index):
    """Return (content_grid, offset_grid, page_grid, conf_grid, header_rows, n_rows, n_cols)."""
    n_rows = table.get("rowCount", 0)
    n_cols = table.get("columnCount", 0)
    grid = {}
    offsets = {}
    pages = {}
    confs = {}
    header_cells = {}
    total_cells = {}

    for cell in table.get("cells", []):
        r0 = cell.get("rowIndex", 0)
        c0 = cell.get("columnIndex", 0)
        rs = cell.get("rowSpan") or 1
        cs = cell.get("columnSpan") or 1
        content = (cell.get("content") or "").strip()
        off = _cell_offset(cell)
        pg = _cell_page(cell, table)
        conf = _span_conf(cell.get("spans"), word_index) if content else None
        for dr in range(rs):
            for dc in range(cs):
                r, c = r0 + dr, c0 + dc
                if r >= n_rows or c >= n_cols:
                    continue
                if (r, c) in grid and grid[(r, c)] and content and grid[(r, c)] != content:
                    grid[(r, c)] = _join_fragment(grid[(r, c)], content)
                    if conf is not None:
                        confs[(r, c)] = min(confs.get((r, c), conf), conf)
                else:
                    grid[(r, c)] = grid.get((r, c)) or content
                    if conf is not None and (r, c) not in confs:
                        confs[(r, c)] = conf
                if off is not None and (r, c) not in offsets:
                    offsets[(r, c)] = off
                if pg is not None and (r, c) not in pages:
                    pages[(r, c)] = pg
        total_cells[r0] = total_cells.get(r0, 0) + 1
        if cell.get("kind") == "columnHeader":
            header_cells[r0] = header_cells.get(r0, 0) + 1

    header_rows = {
        r for r, tot in total_cells.items()
        if tot > 0 and header_cells.get(r, 0) == tot
    }
    return grid, offsets, pages, confs, header_rows, n_rows, n_cols


def _row_values(grid, r, n_cols):
    return [grid.get((r, c), "") for c in range(n_cols)]


def _dewrap(rows, offs, pgs, confs):
    """Rejoin rows Azure split across adjacent rowIndex (see module docstring)."""
    notes = []
    out_rows, out_offs, out_pgs, out_confs = [], [], [], []
    for row, off, pg, conf in zip(rows, offs, pgs, confs):
        if not out_rows:
            out_rows.append(list(row)); out_offs.append(off)
            out_pgs.append(pg); out_confs.append(list(conf))
            continue
        prev = out_rows[-1]
        pconf = out_confs[-1]
        nb = [i for i, v in enumerate(row) if str(v).strip()]
        na = [i for i, v in enumerate(prev) if str(v).strip()]
        shared = [i for i in nb if i in na]
        b_only = [i for i in nb if i not in na]
        if len(shared) == 1 and all(i not in na for i in b_only) and nb:
            col = shared[0]
            a_val = str(prev[col]).strip()
            b_val = str(row[col]).strip()
            if " " not in a_val and " " not in b_val:
                prev[col] = a_val + b_val
            else:
                prev[col] = f"{a_val} {b_val}"
            pconf[col] = _min_conf(pconf[col], conf[col])
            for i in b_only:
                prev[i] = row[i]
                pconf[i] = conf[i]
            notes.append(f"dewrap: merged wrapped row into prior row (col {col})")
        else:
            out_rows.append(list(row)); out_offs.append(off)
            out_pgs.append(pg); out_confs.append(list(conf))
    return out_rows, out_offs, out_pgs, out_confs, notes


def _min_conf(a, b):
    vals = [x for x in (a, b) if x is not None]
    return min(vals) if vals else None


def build_tables(layout):
    word_index = build_word_index(layout)
    tables = []
    for idx, raw in enumerate(layout.get("tables", [])):
        grid, offsets, pages, confs, header_rows, n_rows, n_cols = _build_grid(raw, word_index)
        if n_cols == 0:
            continue
        page = None
        for cell in raw.get("cells", []):
            page = _cell_page(cell, raw)
            if page:
                break

        def _is_banner(r):
            vals = [grid.get((r, c), "") for c in range(n_cols)]
            filled = [v for v in vals if str(v).strip()]
            return len(filled) == n_cols and len(set(filled)) == 1

        real_hdr_rows = sorted(r for r in header_rows if not _is_banner(r))
        if real_hdr_rows:
            header = []
            for c in range(n_cols):
                parts = []
                for r in real_hdr_rows:
                    v = str(grid.get((r, c), "")).strip()
                    if v and v not in parts:
                        parts.append(v)
                header.append(" ".join(parts))
            header_is_fallback = False
        else:
            header = [f"col_{c}" for c in range(n_cols)]
            header_is_fallback = True

        header_norm = [str(h).strip().lower() for h in header]

        data_rows, data_offs, data_pgs, data_confs = [], [], [], []
        for r in range(n_rows):
            if r in header_rows:
                continue
            vals = _row_values(grid, r, n_cols)
            if not header_is_fallback and \
                    [str(v).strip().lower() for v in vals] == header_norm:
                continue
            if not any(str(v).strip() for v in vals):
                continue
            row_off = min((offsets[(r, c)] for c in range(n_cols)
                           if (r, c) in offsets and str(vals[c]).strip()),
                          default=None)
            row_pg = next((pages[(r, c)] for c in range(n_cols)
                           if (r, c) in pages and str(vals[c]).strip()), page)
            row_conf = [confs.get((r, c)) for c in range(n_cols)]
            data_rows.append(vals)
            data_offs.append(row_off)
            data_pgs.append(row_pg)
            data_confs.append(row_conf)

        data_rows, data_offs, data_pgs, data_confs, dnotes = _dewrap(
            data_rows, data_offs, data_pgs, data_confs)

        tables.append(Table(
            index=idx, page=page, n_cols=n_cols,
            header=header, rows=data_rows,
            header_is_fallback=header_is_fallback,
            row_offsets=data_offs, row_pages=data_pgs, row_confs=data_confs,
            notes=list(dnotes),
        ))
    return tables


def _row_similarity(rows_a, rows_b):
    if not rows_b:
        return 1.0
    set_a = {tuple(str(v).strip() for v in r) for r in rows_a}
    hits = sum(1 for r in rows_b if tuple(str(v).strip() for v in r) in set_a)
    return hits / len(rows_b)


def dedupe_tables(tables):
    """Remove table B when some earlier table A has identical header and >=90%
    identical rows (handles the Romania-style double text layer)."""
    kept = []
    dropped = []
    for b in tables:
        b_hdr = [str(h).strip().lower() for h in b.header]
        is_dupe = False
        for a in kept:
            a_hdr = [str(h).strip().lower() for h in a.header]
            if a_hdr == b_hdr and a.n_cols == b.n_cols:
                if _row_similarity(a.rows, b.rows) >= config.TABLE_DEDUPE_SIMILARITY \
                        and len(b.rows) > 0:
                    is_dupe = True
                    dropped.append(b.index)
                    break
        if not is_dupe:
            kept.append(b)
    return kept, dropped
