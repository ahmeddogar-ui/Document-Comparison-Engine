"""Matching a document's lines to the quotation's, and judging each one.

    match_items(doc_items, csv_lines)   three tiers, part-number first
    line_verdict(...)                   MATCH / MISMATCH / UNCERTAIN, and why

The tiers descend in confidence: an exact normalised part number, then an
OCR-tolerant one that also agrees on description, then description alone — and
only for a row that has no usable part number at all. A quotation line is claimed
by at most one document line.
"""
from rapidfuzz import fuzz
from rapidfuzz.distance import Levenshtein

from pipeline import config
from pipeline.matching.normalize import coerce_qty, fold, norm_part
from pipeline.matching.verdicts import MATCH, MISMATCH, UNCERTAIN


def line_verdict(tier, issues, min_conf, desc_score=None):
    """MATCH  = exact part, agrees, high OCR confidence, descriptions agree.
    MISMATCH = a concrete conflict (no quote line, or quantities differ).
    UNCERTAIN = matched but via OCR/fuzzy tier, unparseable qty, low OCR
                confidence, or a weak description match -> route to a human."""
    if any(i == "No CSV match" for i in issues):
        return MISMATCH, "in document, absent from quote"
    if any(i.startswith("qty ") for i in issues):
        return MISMATCH, "quantity differs from quote"
    reasons = []
    if tier in ("ocr_part", "desc_fuzzy"):
        reasons.append(f"matched via {tier} (not exact part number)")
    if any(i.startswith("unparseable qty") for i in issues):
        reasons.append("quantity not machine-readable")
    if min_conf is not None and min_conf < config.CONF_LOW:
        reasons.append(f"low OCR confidence ({min_conf:.2f})")
    if desc_score is not None and desc_score < config.DESC_MATCH_MIN:
        reasons.append(f"description match only {desc_score:.0f}%")
    if reasons:
        return UNCERTAIN, "; ".join(reasons)
    if min_conf is not None and min_conf < config.CONF_HIGH:
        return UNCERTAIN, f"moderate OCR confidence ({min_conf:.2f})"
    return MATCH, ""


def match_items(doc_items, csv_lines):
    """Aggregate both sides by normalized part number, then match in tiers.
    Returns per-doc-item match dicts and the set of matched csv indices."""
    csv_by_part = {}
    for i, c in enumerate(csv_lines):
        csv_by_part.setdefault(norm_part(c["part_number"]), []).append(i)

    used = set()
    results = []
    for d in doc_items:
        dn = norm_part(d["part_number"])
        match, tier, note, score = None, None, "", None

        # Tier 1: exact normalized part number.
        if dn and dn in csv_by_part:
            for i in csv_by_part[dn]:
                if i not in used:
                    match, tier = csv_lines[i], "exact_part"
                    used.add(i)
                    score = fuzz.token_sort_ratio(d["description"], csv_lines[i]["description"])
                    break

        # Tier 2: OCR-tolerant part number (confusable fold, distance <=1) with
        # description agreement.
        if match is None and dn:
            df = fold(dn)
            best = None
            for cp, idxs in csv_by_part.items():
                if Levenshtein.distance(df, fold(cp)) <= 1:
                    for i in idxs:
                        if i in used:
                            continue
                        ds = fuzz.token_sort_ratio(d["description"], csv_lines[i]["description"])
                        if ds >= config.DESC_FLOOR and (best is None or ds > best[1]):
                            best = (i, ds)
            if best:
                i, ds = best
                match, tier, score = csv_lines[i], "ocr_part", ds
                note = "probable OCR error"
                used.add(i)

        # Tier 3: description fuzzy (only when the doc row lacks a usable part#).
        if match is None and not dn:
            best = None
            for i, c in enumerate(csv_lines):
                if i in used:
                    continue
                ds = fuzz.token_sort_ratio(d["description"], c["description"])
                if ds >= config.FUZZY_FLOOR and (best is None or ds > best[1]):
                    best = (i, ds)
            if best:
                i, ds = best
                match, tier, score = csv_lines[i], "desc_fuzzy", ds
                used.add(i)

        issues = []
        if match:
            dq, cq = coerce_qty(d["quantity"]), coerce_qty(match["quantity"])
            if dq is None and str(d["quantity"]).strip():
                issues.append(f"unparseable qty: {d['quantity']!r}")
            elif dq is not None and cq is not None and abs(dq - cq) > 1e-9:
                issues.append(f"qty {dq} vs CSV {cq}")
        else:
            issues.append("No CSV match")

        results.append({"doc": d, "csv": match, "tier": tier, "note": note,
                        "desc_score": score, "issues": issues})
    return results, used
