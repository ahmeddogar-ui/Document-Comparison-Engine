"""The fixed extraction pipeline (identical for every document type).

extract(pdf_path, country) -> envelope dict

No model is involved. The front end states the country, templates.get_template()
turns that into a document type and an exact column map, and deterministic code
does the rest: every decision is a rule you can read, and every value is MOVED
rather than generated. materialize() asserts the part-number multiset is
unchanged from source grid to output, so a wrong rule is detectable by the
validators but nothing can silently mutate a part number.

The stages themselves live beside this file — tables, continuations, columns,
grouping, attachments, metadata, validation, diagnostics. Only the orchestration
and the materialisation step (stage 8) are here, because materialize() and its
_coerce() helper are one unit: coercion is the single point where a cell's text
becomes a typed value, and the anti-mutation assert immediately below it is what
proves that step moved data rather than inventing it.

(An earlier design used an LLM for classification and column mapping. It was
removed in favour of per-country templates.) See OPUS_BRIEF.md step 6 /
UNIFIED_PIPELINE.md.
"""
import re
import json

from pipeline.documents import templates
from pipeline.documents.specs import DOC_SPECS
from pipeline.extraction.attachments import resolve_attachments
from pipeline.extraction.columns import _norm_text, assign_tables, map_columns
from pipeline.extraction.continuations import merge_continuations, stitch_split_rows
from pipeline.extraction.diagnostics import clean_records, confidence_summary
from pipeline.extraction.grouping import apply_grouping
# _guard_metadata is re-exported for the deprecated flat `extraction_core` surface
from pipeline.extraction.metadata import _guard_metadata, extract_metadata  # noqa: F401
from pipeline.extraction.tables import build_tables, dedupe_tables
from pipeline.extraction.validation import check_invariants, field_value_ok
from pipeline.ingestion import azure_cache
from pipeline.shared.money import parse_amount


# ── stage 8: materialize (pure data movement + anti-mutation asserts) ──────────
_PCT_RE = re.compile(r"(\d+(?:[.,]\d+)?)\s*%")


def _parse_pct_struct(raw):
    raw = (raw or "").strip()
    if not raw:
        return None
    pcts = [float(x.replace(",", ".")) for x in _PCT_RE.findall(raw)]
    negotiated = bool(re.search(r"negotiat|case by case|to be", raw, re.IGNORECASE))
    return {"base_pct": pcts[0] if pcts else None,
            "exceptions": pcts[1:], "negotiated": negotiated, "raw": raw}


def materialize(table, entity_name, colmap):
    """Pure movement. Emits one raw record per data row. Asserts the part_number
    multiset is unchanged (anti-mutation guard)."""
    records = []
    part_col = None
    pm = colmap.get("part_number")
    if isinstance(pm, dict):
        part_col = pm.get("col")

    confs = table.row_confs or [[None] * table.n_cols for _ in table.rows]
    for row, off, pg, rconf in zip(table.rows, table.row_offsets, table.row_pages, confs):
        rec = {"entity": entity_name, "_offset": off, "_page": pg}
        conf_map = {}
        for fn, mapping in colmap.items():
            if isinstance(mapping, list):  # money_multi (by currency) OR targets (by year/label)
                by_target = _field_ftype(entity_name, fn) == "targets"
                out, cs = {}, []
                for e in mapping:
                    val = (row[e["col"]] if e["col"] < len(row) else "").strip()
                    parsed = parse_amount(val)
                    if by_target:
                        if val:  # keep TBD / raw text too, so the column stays faithful
                            out[_target_label(e["header"])] = {
                                "amount": parsed[0] if parsed else None,
                                "currency": parsed[1] if parsed else None, "raw": val}
                    elif parsed is not None:
                        out[e.get("currency") or parsed[1] or "?"] = parsed[0]
                    if e["col"] < len(rconf) and rconf[e["col"]] is not None:
                        cs.append(rconf[e["col"]])
                rec[fn] = out
                if cs:
                    conf_map[fn] = round(min(cs), 4)
                continue
            col = mapping["col"]
            raw = row[col] if col < len(row) else ""
            rec[fn] = _coerce(fn, raw, entity_name, colmap)
            if col < len(rconf) and rconf[col] is not None:
                conf_map[fn] = round(rconf[col], 4)
        rec["_confidence"] = conf_map
        rec["_min_confidence"] = round(min(conf_map.values()), 4) if conf_map else None
        records.append(rec)

    # anti-mutation: part_number multiset preserved (spaces stripped for codes).
    if part_col is not None:
        src = sorted(_norm_code(r[part_col]) for r in table.rows
                     if part_col < len(r) and str(r[part_col]).strip())
        out = sorted(_norm_code(r["part_number"]) for r in records
                     if r.get("part_number"))
        assert src == out, (f"materialize mutated part numbers in t{table.index}: "
                            f"{src} != {out}")
    return records


def _norm_code(v):
    return re.sub(r"\s+", "", str(v)).upper()


def _field_ftype(entity_name, field_name):
    for spec in DOC_SPECS.values():
        fields = spec.entities.get(entity_name)
        if fields and field_name in fields:
            return fields[field_name].ftype
    return None


def _target_label(header):
    """Key for a target column: the year if present (Sales Target 2023 -> 2023),
    else a generic label."""
    m = re.search(r"(20\d{2})", str(header))
    return m.group(1) if m else "Sales Target"


def _coerce(field_name, raw, entity_name, colmap):
    raw = (raw or "").strip()
    # figure out this field's declared type from the entity schema
    ftype = None
    for spec in DOC_SPECS.values():
        fields = spec.entities.get(entity_name)
        if fields and field_name in fields:
            ftype = fields[field_name].ftype
            break
    if ftype == "code":
        return re.sub(r"\s+", "", raw)
    if ftype == "int":
        m = re.sub(r"[^\d-]", "", raw)
        return raw if not m else raw  # keep raw string; reconcile coerces
    if ftype == "money":
        parsed = parse_amount(raw)
        entry = colmap.get(field_name, {})
        cur = (entry.get("currency") if isinstance(entry, dict) else None)
        if parsed is None:
            return {"amount": None, "currency": cur, "raw": raw} if raw else None
        return {"amount": parsed[0], "currency": cur or parsed[1], "raw": raw}
    if ftype == "pct_struct":
        return _parse_pct_struct(raw)
    return raw


# ── orchestration ─────────────────────────────────────────────────────────────
def extract(pdf_path, country, from_cache_only=False):
    """Extract to the unified envelope. `country` selects the deterministic
    template (the front end supplies it); there is no model in the loop."""
    template = templates.get_template(country)
    doc_type = template.doc_type
    spec = DOC_SPECS[doc_type]
    diagnostics = {"degraded": [], "merges": [], "invariants": [], "refused": False,
                   "dropped_rows": []}

    layout = azure_cache.analyze(pdf_path, from_cache_only=from_cache_only)
    tables = build_tables(layout)
    tables, dropped_dupes = dedupe_tables(tables)
    if dropped_dupes:
        diagnostics["merges"].append(f"deduped tables: {dropped_dupes}")

    tables, merges = merge_continuations(tables, doc_type)
    diagnostics["merges"].extend(merges)
    tables, stitches = stitch_split_rows(tables, doc_type, template)
    diagnostics["merges"].extend(stitches)
    for t in tables:
        for n in t.notes:
            if "dewrap" in n:
                diagnostics["merges"].append(f"t{t.index}: {n}")

    # assign + map + materialize (all deterministic, template-aware)
    assignment = assign_tables(tables, spec, template)

    all_records = []
    for t in tables:
        en = assignment.get(t.index)
        if not en:
            continue
        colmap, degraded = map_columns(t, en, spec.entities[en], template)
        diagnostics["degraded"].extend(degraded)
        raw_records = materialize(t, en, colmap)
        # Filter rows whose required fields are absent OR type-invalid (e.g. an
        # embedded "Specification Price ..." row whose part-number cell is a
        # sentence, not a code). Anti-mutation already held in materialize.
        req = [(fn, f.ftype) for fn, f in spec.entities[en].items() if f.required]
        for r in raw_records:
            missing = [fn for fn, ft in req if not field_value_ok(ft, r.get(fn))]
            if missing:
                diagnostics["dropped_rows"].append(
                    {"table": t.index, "missing": missing,
                     "row": {k: v for k, v in r.items() if not k.startswith("_")}})
            else:
                all_records.append(r)

    # For annexes, drop byte-identical records: a repeated discount/coverage row is
    # always an OCR/merge artifact (unlike a line item, which may legitimately
    # repeat — e.g. the same part in two contract positions).
    if doc_type == "dealer_annex":
        seen, deduped = set(), []
        for r in all_records:
            key = json.dumps({k: v for k, v in r.items() if not k.startswith("_")},
                             sort_keys=True, default=str)
            if key in seen:
                continue
            seen.add(key)
            deduped.append(r)
        if len(deduped) < len(all_records):
            diagnostics["merges"].append(
                f"dropped {len(all_records) - len(deduped)} duplicate annex row(s)")
        all_records = deduped

    # Any data table that didn't map to a known entity (e.g. a service-
    # responsibility matrix with its own unique columns) is surfaced as-is so it
    # isn't lost or merged into another table.
    extra_tables = _unassigned_annex_tables(tables, assignment) if doc_type == "dealer_annex" else []

    groups = apply_grouping(all_records, layout, spec)
    doc_attach = resolve_attachments(layout, tables, spec, groups, diagnostics)
    metadata = extract_metadata(layout, template, tables, diagnostics)
    diagnostics["invariants"] = check_invariants(spec, metadata, groups, doc_attach)

    groups = clean_records(groups)
    diagnostics["confidence"] = confidence_summary(groups)
    envelope = {"country": country,
                "doc_type": doc_type,
                "metadata": metadata,
                "document_attachments": doc_attach,
                "groups": groups,
                "diagnostics": diagnostics}
    if extra_tables:
        envelope["extra_tables"] = extra_tables
    return envelope


_ANNEX_TABLE_KW = ("modality", "modalit", "product", "produit", "urun", "service",
                   "warranty", "responsibility", "transaction", "territory",
                   "segment", "remarks", "discount", "remise", "iskonto", "price",
                   "prix", "target", "objectif", "delivery", "livraison", "teslimat")


def _unassigned_annex_tables(tables, assignment):
    """Real-header data tables that no entity claimed — kept as raw tables so a
    table with its own unique columns (a service matrix) is never lost."""
    out = []
    for t in tables:
        if assignment.get(t.index) or t.header_is_fallback or t.n_cols < 3:
            continue
        blob = _norm_text(" ".join(str(h) for h in t.header))
        if not any(kw in blob for kw in _ANNEX_TABLE_KW):
            continue
        seen, rows = set(), []
        for row in t.rows:
            key = tuple(str(c).strip() for c in row)
            if any(str(c).strip() for c in row) and key not in seen:
                seen.add(key)
                rows.append([str(c) for c in row])
        if rows:
            out.append({"page": t.page, "headers": [str(h) for h in t.header], "rows": rows})
    return out
