"""The SFDC product master — family/bundle grain, NOT catalog-part grain.

Its External IDs are product FAMILIES (LullabyWarmerBundle, NOPSI_B105), so every
lookup answers "which family" and never "is this exact part". That is why its
results are reported as coverage and why scope analysis only fires once coverage
clears a gate (AUDIT §3-H / §3-I).
"""
import pathlib
import re
from collections import Counter

from rapidfuzz import fuzz, process

from pipeline import config
from pipeline.matching.normalize import norm_part


def load_sfdc(path):
    """Return {ext_id_norm: {name, modality, tier1..3}} plus name/desc indexes.
    Note: External IDs are product FAMILIES (LullabyWarmerBundle, NOPSI_B105), not
    catalog part numbers — so this answers 'which family' not 'is this exact part'."""
    import pandas as pd
    if not pathlib.Path(path).exists():
        return None
    df = pd.read_html(str(path))[0]
    cols = {c: c for c in df.columns}
    want = ["Product External ID", "Product Name", "Product Description",
            "Modality", "Tier 1 P&L", "Tier 2 P&L", "Tier 3 P&L"]
    for w in want:
        if w not in cols:
            df[w] = None
    df = df.dropna(subset=["Product External ID"]).drop_duplicates(subset=["Product External ID"])
    master = {"by_id": {}, "names": [], "name_ids": []}
    for _, r in df.iterrows():
        ext = str(r["Product External ID"]).strip()
        entry = {
            "ext_id": ext,
            "name": _s(r["Product Name"]),
            "description": _s(r["Product Description"]),
            "modality": _s(r["Modality"]),
            "tier1": _s(r["Tier 1 P&L"]), "tier2": _s(r["Tier 2 P&L"]),
            "tier3": _s(r["Tier 3 P&L"]),
        }
        master["by_id"][norm_part(ext)] = entry
        label = entry["name"] or entry["description"]
        if label:
            master["names"].append(label)
            master["name_ids"].append(norm_part(ext))
    return master


def _s(v):
    import pandas as pd
    return str(v).strip() if v is not None and pd.notna(v) else ""


def sfdc_lookup(part_number, description, master, fuzzy=True):
    """Return (entry, tier, score); tier is 'family_id' | 'family_fuzzy' | None.

    fuzzy=False for a CATALOG PART. The master holds none of them, so every fuzzy
    hit is a coincidence of characters — "ADAPTER: 15MMX10MM, PACK OF 25" scores
    85 against "iSleep 25", and "LULLABY IV POLE" against an IGS system. Only a
    bundle name is worth matching by name.

    Exact external ID wins. Otherwise the NAME is matched with WRatio, which
    handles a short family name inside a longer label without the substring trap
    that makes token_set/partial_ratio score "Lullaby Warmer" as a perfect match
    for the different product "Lullaby Warmer Prime". token_sort_ratio (used
    before) went the other way and missed real families outright."""
    if not master:
        return None, None, None
    key = norm_part(part_number)
    if key and key in master["by_id"]:
        return master["by_id"][key], "family_id", 100.0
    if not fuzzy:
        return None, None, None
    for probe in (part_number, description):
        if not probe or not master["names"]:
            continue
        hit = process.extractOne(str(probe), master["names"], scorer=fuzz.WRatio,
                                 score_cutoff=config.SFDC_FUZZY_FLOOR)
        if hit:
            _, score, idx = hit
            return master["by_id"][master["name_ids"][idx]], "family_fuzzy", round(score, 1)
    return None, None, None


def master_department(entry):
    """The reader-facing department for a family: the P&L tier 3 is the clean
    28-value vocabulary; Modality is the messier 66-value one used as a fallback."""
    if not entry:
        return ""
    return entry.get("tier3") or entry.get("modality") or ""


def _dept_agrees(quote_modality, entry):
    """Does the quotation's own Modality column agree with the master's filing?"""
    if not quote_modality or not entry:
        return None
    q = re.sub(r"[^a-z0-9]", "", quote_modality.lower())
    for field in ("tier3", "modality"):
        m = re.sub(r"[^a-z0-9]", "", (entry.get(field) or "").lower())
        if m and (m == q or m in q or q in m):
            return True
    return False


def resolve_bundles(csv_bundles, master):
    """One row per quoted bundle: which official GE family it is, the department
    the master files it under, and whether the quotation agrees."""
    out = []
    for b in csv_bundles:
        entry, tier, score = sfdc_lookup(b["part_number"], b["description"], master)
        out.append({
            "quoted": b["part_number"] or b["description"],
            "family": entry["ext_id"] if entry else None,
            "family_name": entry["name"] or entry["description"] if entry else None,
            "department": master_department(entry),
            "match": tier,
            "score": score,
            "quote_modality": b.get("modality") or "",
            "department_agrees": _dept_agrees(b.get("modality"), entry),
        })
    return out


def _sfdc_group(doc_items, master):
    """Look every item up; return per-item hits + coverage + scope (gated)."""
    hits, mods, tiers = [], Counter(), Counter()
    n_id = n_fuzzy = 0
    for d in doc_items:
        # exact ID only: these are catalog parts (see sfdc_lookup)
        entry, tier, _score = sfdc_lookup(d["part_number"], d["description"],
                                          master, fuzzy=False)
        hits.append((entry, tier))
        if tier == "family_id":
            n_id += 1
        elif tier == "family_fuzzy":
            n_fuzzy += 1
        if entry and entry["modality"]:
            mods[entry["modality"]] += 1
        if entry and entry["tier3"]:
            tiers[entry["tier3"]] += 1
    total = len(doc_items)
    covered = n_id + n_fuzzy
    coverage = covered / total if total else 0.0
    scope = None
    if coverage >= config.SCOPE_COVERAGE_GATE and mods:
        scope = {"dominant_modality": mods.most_common(1)[0][0],
                 "modalities": dict(mods), "tier3": dict(tiers)}
    return hits, {"family_id": n_id, "family_fuzzy": n_fuzzy,
                  "absent": total - covered, "total": total,
                  "coverage": round(coverage, 3)}, scope
