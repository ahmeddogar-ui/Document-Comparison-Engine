"""Discount-entitlement check.

Consumes a dealer_annex envelope plus a quotation and joins each quote line's
Discount % against the entitled discount_entry.discount.base_pct for its modality,
via a small modality alias table. Returns a report of over-entitlement lines.
See OPUS_BRIEF.md step 9.

The quotation is read through matching.quotation, so it may be a .csv, an .xlsx or
an SFDC-style .xls exactly as it may be for reconciliation.
"""
from pipeline.matching.quotation import quotation_rows

# CSV "Modality -" value -> Annex "MODALITY" value. Start with what is observable
# in this corpus; warn on any unmapped modality rather than guessing.
MODALITY_ALIASES = {
    "General Imaging": "U/S General Imaging",
    "Maternal Infant Care": "PCS Maternal Infant Care",
    "Cardiology Ultrasound": "U/S Cardiology Ultrasound",
    "Point of Care": "Point of Care",
    "Women's Health": "Women's Health",
    "Cardiovascular Ultrasound": "Cardiovascular Ultrasound",
}


def _load_entitlements(envelope):
    """modality (annex wording) -> base_pct."""
    ent = {}
    for g in envelope.get("groups", []):
        for r in g.get("records", []):
            if r.get("entity") != "discount_entry":
                continue
            mod = (r.get("modality") or "").strip()
            disc = r.get("discount") or {}
            base = disc.get("base_pct") if isinstance(disc, dict) else None
            if mod and base is not None:
                # keep the max entitlement if a modality repeats
                ent[mod] = max(ent.get(mod, base), base)
    return ent


def _pct(s):
    s = (s or "").strip().replace("%", "").replace(",", ".")
    try:
        return float(s)
    except ValueError:
        return None


def check(envelope, csv_path):
    entitlements = _load_entitlements(envelope)
    report = {"territory": None, "over_entitlements": [], "ok_lines": 0,
              "unmapped_modalities": [], "unknown_modalities": [], "lines": 0}
    terr = envelope.get("metadata", {}).get("territory")
    if isinstance(terr, dict):
        terr = terr.get("value")
    report["territory"] = terr

    unmapped = set()
    unknown = set()
    for row in quotation_rows(csv_path):
        level = (row.get("Level") or "").strip()
        if level != "0":  # compare at the bundle/quote line grain
            continue
        report["lines"] += 1
        csv_mod = (row.get("Modality -") or "").strip()
        quoted = _pct(row.get("Discount %"))
        annex_mod = MODALITY_ALIASES.get(csv_mod)
        if annex_mod is None:
            unmapped.add(csv_mod)
            continue
        entitled = entitlements.get(annex_mod)
        if entitled is None:
            unknown.add(annex_mod)
            continue
        if quoted is not None and quoted > entitled + 1e-9:
            report["over_entitlements"].append({
                "part_number": (row.get("Part Number") or "").strip(),
                "description": (row.get("Description") or "").strip(),
                "csv_modality": csv_mod,
                "annex_modality": annex_mod,
                "quoted_discount_pct": quoted,
                "entitled_discount_pct": entitled,
                "excess_pct": round(quoted - entitled, 4),
            })
        else:
            report["ok_lines"] += 1
    report["unmapped_modalities"] = sorted(unmapped)
    report["unknown_modalities"] = sorted(unknown)
    report["entitlements"] = entitlements
    return report
