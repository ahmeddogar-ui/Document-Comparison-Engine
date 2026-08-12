"""Turning an extracted value into the words the report prints.

Extraction stays faithful to the document; only the presentation is cleaned and
translated. Every rule here is deliberately conservative — a cell that says more
than a number keeps its own words, because reducing "SW: 25% ITPS: 0%" to a list
of numbers loses exactly what it was saying.
"""
import re

from pipeline.documents import templates
from pipeline.reporting.styles import _fmt

_BARE_PCT_RE = re.compile(r"\d+(?:[.,]\d+)?\s*%")
# a cell that is only a number (with an optional currency symbol/punctuation)
_BARE_AMOUNT_RE = re.compile(r"\W*\d[\d.,\s]*\W*")

# A superscript footnote marker is glued onto the last word by OCR ("U/S Service4",
# "... separately to Distributor3"), so it can only be spotted by shape. Require a
# SINGLE digit directly after >=3 letters: that keeps every model number in the
# corpus intact — "Venue R4" and "AISYS CS2" have a one/two-letter stem, "bk5000"
# and "Centricity 360" end in several digits — while catching every real marker.
_FOOTNOTE_MARK = re.compile(r"(?<=[A-Za-z]{3})\d\s*$")


def _fmt_field(v):
    """Human-readable rendering of a record field (no raw JSON)."""
    if v is None or v == "":
        return ""
    if isinstance(v, dict):
        if "amount" in v:                                   # money
            return f"{v['amount']:,.2f} {v.get('currency') or ''}".strip() \
                if isinstance(v.get("amount"), (int, float)) else _fmt(v.get("raw"))
        if "base_pct" in v:                                 # pct_struct (discount)
            raw = (v.get("raw") or "").strip()
            # A cell holding nothing but a rate is normalised ("30 %" -> "30%").
            # Anything else keeps its own words: "SW: 25% ITPS: 0% Hardware: 0%"
            # and "45% / 20% for VScan" say WHICH rate applies to what, and
            # reducing them to a list of numbers loses exactly that.
            if v.get("base_pct") is not None and _BARE_PCT_RE.fullmatch(raw):
                return f"{v['base_pct']:g}%"
            return raw or ("negotiated" if v.get("negotiated") else "")
        if v and all(isinstance(x, (int, float)) for x in v.values()):  # prices {GBP:..}
            return "  ·  ".join(f"{k} {x:,.2f}" for k, x in v.items())
        return _fmt(v)
    return v


def _clean_ocr(v):
    """Strip OCR noise a human would ignore: Azure selection marks, stray
    newlines, and trailing footnote markers (e.g. 'price list3}', 'Service4')."""
    if not v:
        return v
    s = re.sub(r":(?:un)?selected:", "", str(v))
    s = re.sub(r"\s*\n\s*", " ", s)
    s = re.sub(r"\s*\d+\s*[\}\)\]]\s*$", "", s)   # footnote ref like '3}' / '1)'
    s = _FOOTNOTE_MARK.sub("", s)                 # …or bare, glued on: 'Service4'
    return s.strip()


def _translate(value, tr):
    """Non-English -> English for the report: whole-cell match first, then a
    longest-first word/phrase substitution. Passes English through unchanged."""
    value = _clean_ocr(value)
    if not value or not tr:
        return value
    s = str(value)
    if s in tr:
        return tr[s]
    for k in sorted(tr, key=len, reverse=True):
        s = re.sub(r"(?<!\w)" + re.escape(k) + r"(?!\w)", tr[k], s)
    return s


def _country_translations(env):
    try:
        return templates.get_template(env.get("country") or "").translations
    except Exception:
        return {}


def _meta_val(env, key):
    v = env.get("metadata", {}).get(key)
    return v.get("value") if isinstance(v, dict) else v
