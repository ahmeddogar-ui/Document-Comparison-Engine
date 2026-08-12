"""Reading an Azure layout dict as text.

The tables come from `tables.py`; this is everything else — the flat run of lines
that attachment resolution and the metadata rules read.
"""


def content_lines(layout):
    """Return list of (offset, text, page) for every line across pages."""
    out = []
    for pg in layout.get("pages", []):
        page_no = pg.get("pageNumber")
        for line in pg.get("lines", []):
            spans = line.get("spans") or []
            off = spans[0].get("offset") if spans else None
            out.append((off, line.get("content", ""), page_no))
    return out
