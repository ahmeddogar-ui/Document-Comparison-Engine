"""What the envelope reports about its own quality.

    clean_records(groups)      strip the pipeline's internal keys off every record
    confidence_summary(groups) the document-level OCR-confidence rollup
"""
from pipeline import config


def clean_records(groups):
    """Drop internal keys; keep entity + mapped fields + page."""
    for g in groups:
        cleaned = []
        for r in g["records"]:
            rr = {k: v for k, v in r.items() if not k.startswith("_")}
            rr["page"] = r.get("_page")
            rr["confidence"] = r.get("_confidence", {})
            rr["min_confidence"] = r.get("_min_confidence")
            cleaned.append(rr)
        g["records"] = cleaned
        g.pop("_page_range", None)
        g.pop("_offset_range", None)
    return groups


def confidence_summary(groups, low=config.LOW_CONFIDENCE):
    """Document-level OCR-confidence rollup — the generalization signal: an
    unfamiliar layout that extracts poorly shows up here as low mean / many
    low-confidence rows, regardless of document type."""
    vals = [r.get("min_confidence") for g in groups for r in g["records"]
            if r.get("min_confidence") is not None]
    if not vals:
        return {"records_scored": 0, "mean": None, "min": None, "low_confidence": 0}
    return {"records_scored": len(vals),
            "mean": round(sum(vals) / len(vals), 4),
            "min": round(min(vals), 4),
            "low_confidence": sum(1 for v in vals if v < low),
            "low_threshold": low}
