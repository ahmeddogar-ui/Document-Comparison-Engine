"""Stages 6-7 — deciding what each table is, and what each of its columns holds.

    assign_tables(tables, spec, template)          table -> entity (or None)
    map_columns(table, entity, fields, template)   canonical field -> column index

Both are deterministic: the country template states the header wording, and a
keyword fallback is only accepted when the column's own values validate for the
field's type. There is no all-tables fallback — that was the bug that turned an
annex into fake line items.
"""
import re
import unicodedata


# ── stage 6: assign tables to entities (deterministic, template-aware) ─────────
def assign_tables(tables, spec, template):
    """Assign each table to the entity whose REQUIRED fields all have a matching
    header (via the country template's exact column map, or a validated keyword).
    If several entities qualify, the one with the most field matches wins. Tables
    matching nothing (notes, totals, contact blocks) get None. No all-tables
    fallback — that was the bug that turned an annex into fake line items."""
    assignment = {}
    for t in tables:
        candidates = [en for en, fields in spec.entities.items()
                      if _entity_required_present(t, en, fields, template)]
        if len(candidates) == 1:
            assignment[t.index] = candidates[0]
        elif candidates:
            assignment[t.index] = max(
                candidates, key=lambda en: _entity_field_score(t, en, spec.entities[en], template))
        else:
            assignment[t.index] = None
    return assignment


def _entity_required_present(table, entity_name, fields, template):
    tmap = (template.column_map.get(entity_name, {}) if template else {})
    cols = _columns(table)
    for fn, f in fields.items():
        if not f.required:
            continue
        pats = tmap.get(fn)
        if pats and _template_col(table.header, pats) is not None:
            continue
        if _keyword_col(table.header, cols, f) is not None:
            continue
        return False
    return True


def _entity_field_score(table, entity_name, fields, template):
    tmap = (template.column_map.get(entity_name, {}) if template else {})
    cols = _columns(table)
    score = 0
    for fn, f in fields.items():
        pats = tmap.get(fn)
        if (pats and _template_col(table.header, pats) is not None) or \
                _keyword_col(table.header, cols, f) is not None:
            score += 1
    return score


# ── stage 7: map columns ──────────────────────────────────────────────────────
def _columns(table):
    """Return {col_index: [values]} for the table's data rows."""
    cols = {c: [row[c] if c < len(row) else "" for row in table.rows]
            for c in range(table.n_cols)}
    return cols


def map_columns(table, entity_name, entity_fields, template):
    """Deterministically map each canonical field to a column, header-first via the
    country template's exact column map, then a validated keyword fallback. The
    template map is authoritative (a template author states which column is which),
    so a template-mapped column is kept even if the type validator can't confirm it
    (a foreign-language discount like "Proje bazında..."); such cases are flagged
    degraded. Keyword-mapped columns must validate. Returns (colmap, degraded)."""
    degraded = []
    cols = _columns(table)
    header = table.header
    tmap = (template.column_map.get(entity_name, {}) if template else {})
    result = {}
    used = set()

    for fn, f in entity_fields.items():
        pats = tmap.get(fn)
        if f.ftype in ("money_multi", "targets"):
            idxs = _template_cols(header, pats, used) if pats else []
            if not idxs:
                idxs = [c for c in _keyword_multi_cols(header, cols, f) if c not in used]
            if idxs:
                result[fn] = [{"header": header[c], "col": c, "currency": None} for c in idxs]
                used.update(idxs)
            elif f.required:
                degraded.append(f"t{table.index}.{fn}: REQUIRED field unmapped")
            continue

        col = None
        if pats:
            col = _template_col(header, pats, used)
            if col is not None and f.ftype in ("code", "int", "money") and not _col_ok(cols, col, f):
                degraded.append(f"t{table.index}.{fn}: template column {col} failed "
                                f"{f.ftype} validation (kept per template)")
        if col is None:
            kc = _keyword_col(header, cols, f, used)
            if kc is not None:
                col = kc
                if not pats:
                    degraded.append(f"t{table.index}.{fn}: keyword-mapped (no template rule)")
        if col is None:
            if f.required:
                degraded.append(f"t{table.index}.{fn}: REQUIRED field unmapped")
            continue
        used.add(col)
        entry = {"header": header[col], "col": col}
        if f.ftype == "money":
            entry["currency"] = None
        result[fn] = entry

    # Last resort for a REQUIRED soft field still unmapped: take the lowest unused
    # column (a template-known discount column whose header wording we missed).
    for fn, f in entity_fields.items():
        if fn in result or not f.required or f.ftype not in ("text", "pct_struct", "enum"):
            continue
        leftover = [c for c in range(table.n_cols) if c not in used]
        if leftover:
            used.add(leftover[0])
            result[fn] = {"header": header[leftover[0]], "col": leftover[0]}
            degraded.append(f"t{table.index}.{fn}: assigned leftover column {leftover[0]}")
    return result, degraded


def _template_col(header, patterns, exclude=()):
    for pat in patterns:
        for c, h in enumerate(header):
            if c not in exclude and _kw_match(str(h), pat):
                return c
    return None


def _template_cols(header, patterns, exclude=()):
    out = []
    for c, h in enumerate(header):
        if c not in exclude and any(_kw_match(str(h), p) for p in (patterns or [])):
            out.append(c)
    return out


def _col_ok(cols, col, f):
    if col is None or col not in cols:
        return False
    return f.validator(cols[col])


# keyword fallback (word-boundary, fixes count-in-DISCOUNT and amount-as-qty) ----
def _norm_text(s):
    """Lowercase and strip diacritics so header matching is language-robust — the
    Turkish 'İ' (which lowercases to 'i̇' = i + combining dot) and French accents
    (é, ü, …) match their plain-ASCII patterns."""
    s = unicodedata.normalize("NFKD", str(s))
    s = "".join(c for c in s if not unicodedata.combining(c))
    return s.lower()


def _kw_match(header_text, keyword):
    h = _norm_text(header_text)
    kw = _norm_text(keyword)
    return re.search(r"(?<![a-z])" + re.escape(kw) + r"(?![a-z])", h) is not None


def _keyword_col(header, cols, f, exclude=()):
    for kw in f.keywords:
        for c, h in enumerate(header):
            if c not in exclude and _kw_match(str(h), kw) and f.validator(cols[c]):
                return c
    # last resort: any column that validates for required-ish typed fields
    if f.ftype in ("code", "int"):
        for c in cols:
            if c not in exclude and f.validator(cols[c]):
                return c
    return None


def _keyword_multi_cols(header, cols, f):
    return [c for c, h in enumerate(header)
            if any(_kw_match(str(h), kw) for kw in f.keywords)]
