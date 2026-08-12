"""Making two spellings of the same thing comparable.

Part numbers are punctuated differently on every document; quantities arrive with
units attached; CSV numbers are raw machine floats rather than formatted money.
Nothing here decides anything — it only removes the differences that are not
differences.
"""
import re

from pipeline.shared.money import parse_amount

# OCR-confusable folding: collapse look-alike glyphs to one canonical form so an
# OCR slip like H446672LT vs H46672LT is a distance-1 match, not a mismatch.
_CONFUSE = str.maketrans({"A": "4", "O": "0", "I": "1", "L": "1", "S": "5", "B": "8"})


def norm_part(p):
    return re.sub(r"[\s\-_/\.]", "", str(p or "")).upper()


def fold(p):
    return norm_part(p).translate(_CONFUSE)


def csv_num(s):
    """Parse a CSV numeric cell. These are raw machine floats (e.g. 14209.74915,
    with 5 decimals), NOT formatted currency — so a plain float parse, falling
    back to the locale-aware money parser only for formatted strings."""
    s = (s or "").strip()
    if not s:
        return None
    if re.fullmatch(r"-?\d+(?:\.\d+)?", s):
        return float(s)
    p = parse_amount(s)
    return p[0] if p else None


def coerce_qty(q):
    if q is None:
        return None
    m = re.sub(r"[^\d.]", "", str(q))
    try:
        return float(m) if m else None
    except ValueError:
        return None
