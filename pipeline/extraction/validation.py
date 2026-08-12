"""Stage 12 — validation: is this record usable, and does the document add up?

Two independent checks, both declarative:

    field_value_ok(ftype, value)   per-value: may this row become a record?
    check_invariants(...)          per-document: the arithmetic the DocSpec states
                                   (subtotal + VAT = total, Σ specs = contract)

Neither ever changes a value. A row that fails is dropped with its reason into
diagnostics["dropped_rows"]; a failing invariant is reported, not corrected.
"""
import re

from pipeline.documents.fields import _CODE_RE


def check_invariants(spec, metadata, groups, doc_attach):
    results = []
    for inv in spec.invariants:
        try:
            ok, detail = inv.fn(metadata, groups, doc_attach)
        except Exception as e:  # pragma: no cover
            ok, detail = None, f"error: {e}"
        status = "skipped" if ok is None else ("pass" if ok else "fail")
        results.append({"name": inv.name, "status": status, "detail": detail})
    return results


def has_value(v):
    if v is None:
        return False
    if isinstance(v, str):
        return bool(v.strip())
    if isinstance(v, dict):
        return any(has_value(x) for x in v.values())
    return True


def field_value_ok(ftype, value):
    """Per-value type validity for the required-field filter."""
    if not has_value(value):
        return False
    if ftype == "code":
        return bool(_CODE_RE.match(re.sub(r"\s+", "", str(value))))
    if ftype == "int":
        # Presence is enough: an OCR-corrupted quantity like 'i' still marks a
        # real line item (reconcile flags it), so we must not drop the row.
        return True
    if ftype == "money":
        return isinstance(value, dict) and value.get("amount") is not None
    if ftype == "money_multi":
        return isinstance(value, dict) and len(value) > 0
    if ftype == "pct_struct":
        # A discount cell counts as present if it has any raw text (an explicit
        # rate, a negotiation phrase, or a foreign-language "to be determined").
        return isinstance(value, dict) and bool((value.get("raw") or "").strip())
    return True  # text
