"""Stage 1 — locating the document the caller named.

Pure lookup: it finds files and reports what it can see, and never prints or
exits. The caller decides what to do when nothing is found.
"""
import pathlib

from pipeline import config


def locate_document(name, search_dirs=None):
    """The file `name` refers to, or None.

    An exact path wins; otherwise each search directory is tried by exact name and
    then by a prefix match on the stem, so a partial name finds its PDF.
    """
    search_dirs = list(search_dirs if search_dirs is not None else config.SEARCH_DIRS)
    p = pathlib.Path(name)
    if p.is_file():
        return p.resolve()
    for d in search_dirs:
        hit = d / name
        if hit.is_file():
            return hit.resolve()
        matches = sorted(d.glob(f"{pathlib.Path(name).stem}*.pdf"))
        if matches:
            return matches[0].resolve()
    return None


def known_documents(search_dirs=None):
    """Every PDF the search directories hold, for a 'did you mean' message."""
    search_dirs = list(search_dirs if search_dirs is not None else config.SEARCH_DIRS)
    return sorted({f.name for d in search_dirs if d.is_dir() for f in d.glob("*.pdf")})
