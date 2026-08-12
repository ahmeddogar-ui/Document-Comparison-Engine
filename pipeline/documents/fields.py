"""The field vocabulary a DocSpec is written in.

A Field says what a canonical field looks like (its type), how to recognise a
column that could hold it (its validator and keyword hints), and whether a record
is worthless without it (required). Nothing here knows about any particular
document — `specs.py` composes these into the three document specifications.

See OPUS_BRIEF.md step 5 / UNIFIED_PIPELINE.md "What a DocSpec looks like".
"""
import re
from dataclasses import dataclass
from typing import Callable

from pipeline import config
from pipeline.shared.money import parse_amount

def approx(a, b, tol=config.MONEY_TOL):
    """True when two amounts agree within the money tolerance."""
    if a is None or b is None:
        return False
    return abs(a - b) <= tol


# ── Field types ───────────────────────────────────────────────────────────────
_CODE_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9\-_/\.]{2,}$")


def _nonempty(values):
    return [str(v).strip() for v in values if str(v).strip()]


def _frac_conform(values, pred):
    vals = _nonempty(values)
    if not vals:
        return 0.0
    return sum(1 for v in vals if pred(v)) / len(vals)


def _validate_code(values):
    vals = _nonempty(values)
    if not vals:
        return False
    # A code has no internal whitespace; multi-word descriptions must fail here.
    conform = _frac_conform(vals, lambda v: bool(_CODE_RE.match(v)))
    unique = len(set(vals)) / len(vals)
    return conform >= config.VALIDATOR_CONFORMANCE and unique >= config.VALIDATOR_UNIQUENESS


def _is_int(v):
    v = re.sub(r"[\s,]", "", v)
    return bool(re.fullmatch(r"-?\d+", v))


def _validate_int(values):
    return _frac_conform(values, _is_int) >= config.VALIDATOR_CONFORMANCE


def _validate_money(values):
    return _frac_conform(values, lambda v: parse_amount(v) is not None) \
        >= config.VALIDATOR_CONFORMANCE


def _validate_text(values):
    return True


_DISCOUNTISH = re.compile(
    r"%|negotiat|case by case|to be|price list|refer to|see attached|discount",
    re.IGNORECASE)


def _validate_pct_struct(values):
    """A discount/rate column: most cells carry a %, a negotiation phrase, or a
    'refer to price list' reference. Requiring an explicit discount signal (not
    merely a small number) keeps a plain item-index column from masquerading as a
    discount, so entity assignment stays unambiguous."""
    return _frac_conform(values, lambda v: bool(_DISCOUNTISH.search(v))) \
        >= config.DISCOUNT_CONFORMANCE


@dataclass
class Field:
    ftype: str
    required: bool = False
    validator: Callable = _validate_text
    keywords: tuple = ()    # keyword-fallback hints for column mapping


def code(req=False, keywords=("catalog", "part", "cat number", "hcat", "item no",
                              "product no", "part no", "article", "material", "code",
                              "ref", "номер", "артикул", "кат")):
    return Field("code", req, _validate_code, keywords=keywords)


def int_(req=False, keywords=("qty", "quantity", "q-ty", "q'ty", "pcs", "units",
                              "menge", "adet", "кол")):
    return Field("int", req, _validate_int, keywords=keywords)


def money(req=False, keywords=("price", "total", "amount", "cost", "цена", "стоим")):
    return Field("money", req, _validate_money, keywords=keywords)


def money_multi(req=False, keywords=("price", "transfer price", "gbp", "eur", "euros", "usd")):
    return Field("money_multi", req, _validate_text, keywords=keywords)


def pct_struct(req=False, keywords=("discount", "rate", "disc", "price")):
    return Field("pct_struct", req, _validate_pct_struct, keywords=keywords)


def text(req=False, keywords=()):
    return Field("text", req, _validate_text, keywords=keywords)


def targets(req=False, keywords=("sales target", "service target", "orders target",
                                 "objectif", "target")):
    """A money field that may span SEVERAL columns (e.g. Sales Target 2023 / 2024 /
    2025), materialised as {year-or-label: amount}."""
    return Field("targets", req, _validate_text, keywords=keywords)


def enum(values, req=False, keywords=("delivery", "terms", "incoterm")):
    def _validate_enum(vals):
        low = {v.lower() for v in values}
        return _frac_conform(vals, lambda v: any(x in v.lower() for x in low)) \
            >= config.VALIDATOR_CONFORMANCE
    return Field("enum", req, _validate_enum, keywords=keywords)


INCOTERMS = ("EXW", "FCA", "CPT", "CIP", "DAP", "DPU", "DDP", "FAS", "FOB",
             "CFR", "CIF")
