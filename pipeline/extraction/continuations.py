"""Stage 5 — putting back together what the page break took apart.

Azure sees a printed page, not a document: a table continued overleaf arrives as a
second table, and a row that straddles the break arrives as two rows. Both are
repaired here, before any table is assigned to an entity.

    merge_continuations(tables, doc_type)          tables split across pages
    stitch_split_rows(tables, doc_type, template)  rows split across pages

See OPUS_BRIEF.md step 6 / UNIFIED_PIPELINE.md.
"""
from pipeline import config
from pipeline.extraction.tables import _join_fragment, _min_conf


# ── stage 5: merge continuations ──────────────────────────────────────────────
def _resembles_header(a_hdr, b_hdr):
    """True if b's row is (a variant of) a's header — used to tell a repeated
    header from a mis-tagged data row on a continuation table."""
    a_set = {str(h).strip().lower() for h in a_hdr if str(h).strip()}
    b_cells = [str(h).strip().lower() for h in b_hdr if str(h).strip()]
    if not b_cells:
        return False
    return sum(1 for c in b_cells if c in a_set) / len(b_cells) >= config.HEADER_RESEMBLANCE


def merge_continuations(tables, doc_type=None):
    """Merge continuation tables into the preceding table. For PO/SC this is
    conservative (fallback- or identical-header only). For a dealer_annex — one
    discount/coverage table Azure split across pages, often mis-tagging a data row
    as a header — merging is aggressive: same width + adjacent page merges, and a
    "header" that doesn't resemble the real header is demoted to a data row
    (repeated headers are dropped). Different tables have different column counts,
    so this won't glue an annex's price list onto its discount table."""
    aggressive = (doc_type == "dealer_annex")
    result, merges = [], []
    for b in tables:
        if not result:
            result.append(b)
            continue
        a = result[-1]
        same_width = a.n_cols == b.n_cols
        # Adjacency is measured from the LAST page a currently spans, not from the
        # page it started on — otherwise a table already carrying a continuation
        # (pages 1-2) rejects the next one (page 3) and the tail of a multi-page
        # table is silently orphaned.
        a_last_page = max((p for p in a.row_pages if p is not None), default=a.page)
        page_ok = (b.page is not None and a_last_page is not None
                   and b.page in (a_last_page, a_last_page + 1))
        a_hdr = [str(h).strip().lower() for h in a.header]
        b_hdr = [str(h).strip().lower() for h in b.header]
        identical = (not a.header_is_fallback and not b.header_is_fallback and a_hdr == b_hdr)
        safe = same_width and page_ok and (b.header_is_fallback or identical)
        annex = (aggressive and same_width and page_ok and not safe
                 and not a.header_is_fallback)
        if safe or annex:
            if annex and not b.header_is_fallback and not _resembles_header(a.header, b.header):
                # Azure mis-tagged a data row as the header — demote it to data.
                a.rows.append(list(b.header))
                # give it a real offset (its position in the doc) so grouping keeps it
                a.row_offsets.append(b.row_offsets[0] if b.row_offsets
                                     else (a.row_offsets[-1] if a.row_offsets else None))
                a.row_pages.append(b.page)
                a.row_confs.append([None] * b.n_cols)
                merges.append(f"t{b.index}: demoted mis-tagged header row to data")
            a.rows.extend(b.rows)
            a.row_offsets.extend(b.row_offsets)
            a.row_pages.extend(b.row_pages)
            a.row_confs.extend(b.row_confs)
            a.notes.append(f"merged continuation table t{b.index} ({len(b.rows)} rows)")
            merges.append(f"t{b.index} -> t{a.index}: {len(b.rows)} rows")
        else:
            result.append(b)
    return result, merges


# ── stage 5b: rejoin rows one printed row was split into ──────────────────────
def _is_fragment(row):
    """A row with no identity (first column) but content elsewhere: never a record
    on its own, always the other half of a row split by a page break."""
    return bool(row) and not str(row[0]).strip() and any(str(v).strip() for v in row[1:])


def _join_row(first, second):
    return [_join_fragment(a, b) for a, b in zip(first, second)]


def _join_confs(first, second):
    return [_min_conf(a, b) for a, b in zip(first, second)]


def stitch_split_rows(tables, doc_type=None, template=None):
    """Rejoin the two halves of a printed row an annex's page break cut in two.

    A row straddling a page break reaches us as two rows: one carries the identity
    column (the modality), the other only the cells that spilled over. The
    identity-less half is not a record — left alone it is dropped for a missing
    required field, taking real cell content (a sales target, a product list) with
    it. Each half is joined with its neighbour ACROSS the page break: backwards
    when the fragment opens a page, forwards when it closes one. A fragment whose
    neighbours both sit on its own page is ambiguous and is left untouched.

    Templates that declare wrapped_rows also get the rows Azure invents inside one
    unruled row rejoined (see Template.wrapped_rows)."""
    if doc_type != "dealer_annex":
        return tables, []
    notes = []
    for t in tables:
        if t.n_cols < 3:
            continue
        _stitch_page_breaks(t, notes)
        if template is not None and template.wrapped_rows:
            _merge_wrapped_rows(t, notes)
    return tables, notes


def _stitch_page_breaks(t, notes):
    src = list(zip(t.rows, t.row_offsets, t.row_pages, t.row_confs))
    rows, offs, pgs, confs = [], [], [], []
    i = 0
    while i < len(src):
        row, off, pg, conf = src[i]
        if _is_fragment(row):
            if (rows and pg is not None and pgs[-1] is not None and pgs[-1] != pg
                    and not _is_fragment(rows[-1])):
                rows[-1] = _join_row(rows[-1], row)
                confs[-1] = _join_confs(confs[-1], conf)
                notes.append(f"t{t.index}: joined page-break fragment into the previous row")
                i += 1
                continue
            if i + 1 < len(src):
                n_row, n_off, n_pg, n_conf = src[i + 1]
                if (pg is not None and n_pg is not None and n_pg != pg
                        and not _is_fragment(n_row)):
                    # the row starts here, so it keeps this half's offset/page
                    src[i + 1] = (_join_row(row, n_row), off, pg,
                                  _join_confs(conf, n_conf))
                    notes.append(f"t{t.index}: joined page-break fragment into the next row")
                    i += 1
                    continue
        rows.append(list(row)); offs.append(off); pgs.append(pg); confs.append(list(conf))
        i += 1
    t.rows, t.row_offsets, t.row_pages, t.row_confs = rows, offs, pgs, confs


def _merge_wrapped_rows(t, notes):
    """Two consecutive rows identical but for ONE column: every other column was a
    merged cell filled down, so the pair is one printed row whose text ran onto a
    second line. Join the column that differs."""
    rows, offs, pgs, confs = [], [], [], []
    for row, off, pg, conf in zip(t.rows, t.row_offsets, t.row_pages, t.row_confs):
        prev = rows[-1] if rows else None
        if prev is not None and str(prev[0]).strip() and str(prev[0]).strip() == str(row[0]).strip():
            diff = [c for c in range(t.n_cols)
                    if str(prev[c]).strip() != str(row[c]).strip()]
            if len(diff) == 1:                      # one wrapped cell, rest filled down
                c = diff[0]
                prev[c] = _join_fragment(prev[c], row[c])
                confs[-1][c] = _min_conf(confs[-1][c], conf[c])
                notes.append(f"t{t.index}: rejoined a row wrapped onto a second line (col {c})")
                continue
        rows.append(list(row)); offs.append(off); pgs.append(pg); confs.append(list(conf))
    t.rows, t.row_offsets, t.row_pages, t.row_confs = rows, offs, pgs, confs
