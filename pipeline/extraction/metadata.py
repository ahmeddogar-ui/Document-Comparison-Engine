"""Stage 11 — the document's own header facts, read by the country's template.

Each template lists (name, rule) pairs; a rule is a plain function of the layout
(a regex over the content, a label lookup in a table). Every value then passes the
guard below, which nulls out the definitional prose a document writes about a
field instead of the field's value ("Delivery Time means the period between …").
"""
import re

from pipeline.documents import templates
from pipeline.extraction.layout import content_lines


def extract_metadata(layout, template, tables, diagnostics):
    ctx = templates.Ctx(layout.get("content", ""), tables, content_lines(layout))
    meta = {}
    for name, fn in template.metadata:
        try:
            value = fn(ctx)
        except Exception as e:  # pragma: no cover - defensive
            value = None
            diagnostics["degraded"].append(f"metadata {name}: rule error ({e})")
        value = _guard_metadata(name, value, diagnostics)
        if value is None:
            diagnostics["degraded"].append(f"metadata {name}: not found by template rule")
        meta[name] = {"value": value}
    return meta


_DEFN_RE = re.compile(r"\bmeans\b|\bshall mean\b|\bis defined\b|\brefers to\b|"
                      r"\bthe period between\b|означает|定义", re.IGNORECASE)
_SHORT_META = {"order_number", "contract_number", "order_date", "contract_date",
               "agreement_number", "territory", "effective_years"}
_MAXLEN = {"delivery_time": 200}


def _reject_reason(name, v):
    v = v.strip()
    if not v:
        return "empty"
    if _DEFN_RE.search(v):
        return "definitional/explanatory text, not an operative value"
    cap = 80 if name in _SHORT_META else _MAXLEN.get(name)
    if cap and len(v) > cap:
        return f"too long for field ({len(v)} chars)"
    return None


def _guard_metadata(name, value, diagnostics):
    """Null out definitional/garbage values (strings, or per-key in a dict)."""
    if isinstance(value, str):
        why = _reject_reason(name, value)
        if why:
            diagnostics["degraded"].append(f"metadata {name}: rejected — {why}")
            return None
        return value
    if isinstance(value, dict):
        out = {}
        for k, v in value.items():
            if isinstance(v, str) and _reject_reason(f"{name}.{k}", v):
                diagnostics["degraded"].append(f"metadata {name}.{k}: rejected definitional/long value")
                out[k] = None
            else:
                out[k] = v
        return out
    return value
