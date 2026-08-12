"""Reconcile an extraction envelope against a quotation (and optional master data).

    reconcile(env, groups, csv_lines, csv_bundles, master=None) -> report dict

What each document type expects (the pipeline supplies these alongside the doc):
  * purchase_order / sales_contract -> a quotation CSV is REQUIRED; SFDC master is
    OPTIONAL. Line items are matched part-number-first in tiers (AUDIT §3-F),
    quantities compared numerically, CSV Level-0 rows kept as bundles and checked
    against group spec prices / document totals on a stated tax basis (AUDIT §3-G).
  * dealer_annex -> expects NOTHING else. It carries its own discount entitlements;
    pipeline.analysis.discounts compares a quotation against them.

The SFDC master is family/bundle-grain, not catalog-part-grain (AUDIT §3-I), so its
lookups are reported as coverage ("Family in SFDC"), never as per-part confirmation,
and scope analysis only fires when coverage clears a gate (AUDIT §3-H).

Consumes the unified envelope (groups[].records) — no re-extraction. The terminal
rendering and the command line live in pipeline/cli/reconcile.py.
"""
from pipeline import config
from pipeline.matching.checks import (_attach_master, apply_checks_to_status,
                                      attach_prices)
from pipeline.matching.lines import line_verdict, match_items
from pipeline.matching.master import _sfdc_group, resolve_bundles
from pipeline.matching.quotation import _amt
from pipeline.matching.verdicts import MATCH, MISMATCH, UNCERTAIN

# ── the deprecated flat `reconcile` surface ───────────────────────────────────
# stable_algorithms/reconcile.py re-binds the old module name to this one, and the
# golden tests import it as `rc`. These names are what they reach for through it;
# each is importable from its own module and nothing inside this file uses them.
from pipeline.matching.master import load_sfdc, sfdc_lookup                 # noqa: E402,F401
from pipeline.matching.modality import match_modality, modality_vocabulary  # noqa: E402,F401
from pipeline.matching.quotation import load_csv, load_envelope             # noqa: E402,F401
from pipeline.matching.verdicts import INCLUDED, NO, REVIEW, YES            # noqa: E402,F401


def reconcile(env, groups, csv_lines, csv_bundles, master=None):
    doc_type = env.get("doc_type")
    report = {"doc_type": doc_type, "groups": [], "totals": {}, "notes": [],
              "price_checks": []}

    # The master is written at bundle grain, so it is resolved against the
    # quotation's level-0 rows; a document line inherits the family of the bundle
    # its matched quote line sits under.
    bundles = resolve_bundles(csv_bundles, master) if master else []
    by_bundle = {b["quoted"]: b for b in bundles}
    if master:
        report["master"] = {"bundles": bundles}

    # Every line of every group is reconciled and printed. A line with no
    # corresponding quote line is flagged individually (status mismatch, empty
    # quote part) rather than collapsing the whole group into a banner.
    all_used = set()
    for g in groups:
        res, used = match_items(g["items"], csv_lines)
        n_match = sum(1 for r in res if r["csv"])
        grep = {"group_id": g["group_id"], "items": len(g["items"]),
                "matched": n_match, "lines": [], "spec_price": g["spec_price"],
                "verdict": "reconciled"}
        sfdc_hits = []
        if master:
            sfdc_hits, coverage, scope = _sfdc_group(g["items"], master)
            grep["master_coverage"] = coverage
            grep["master_scope"] = scope
        all_used |= {i for i in used}
        tally = {MATCH: 0, MISMATCH: 0, UNCERTAIN: 0}
        for idx, r in enumerate(res):
            entry, stier = (sfdc_hits[idx] if idx < len(sfdc_hits) else (None, None))
            mc = r["doc"].get("min_confidence")
            status, why = line_verdict(r["tier"], r["issues"], mc, r["desc_score"])
            tally[status] += 1
            grep["lines"].append({
                "part_number": r["doc"]["part_number"],
                "description": r["doc"]["description"],
                "quantity": r["doc"]["quantity"],
                "match_tier": r["tier"],
                "matched_csv_part": r["csv"]["part_number"] if r["csv"] else None,
                # everything both sides actually say about this line, so a reader
                # can compare them rather than only see how alike a score claims
                # they are
                "quote_description": (r["csv"] or {}).get("description"),
                "quote_quantity": (r["csv"] or {}).get("quantity"),
                "quote_modality": (r["csv"] or {}).get("modality"),
                "quote_unit_price": (r["csv"] or {}).get("unit_base_price"),
                "quote_currency": (r["csv"] or {}).get("currency"),
                "page": r["doc"].get("page"),
                "unit_price": r["doc"].get("unit_price"),
                "currency": r["doc"].get("currency"),
                "desc_score": r["desc_score"],
                "note": r["note"],
                "issues": r["issues"],
                "status": status,
                "status_reason": why,
                "min_confidence": mc,
                "master": {"family": entry["ext_id"], "match": stier,
                           "modality": entry["modality"], "tier3": entry["tier3"]}
                if entry else None,
                # via the quote line's parent bundle — the only link that reaches
                # a catalog part, since the master holds no catalog part numbers
                "bundle": (r["csv"] or {}).get("bundle"),
                "pdf_price": r["doc"].get("line_total"),
                "quote_price": (r["csv"] or {}).get("total_sp"),
            })
        grep["tally"] = tally
        priced = attach_prices(grep["lines"], csv_bundles)
        report["has_prices"] = report.get("has_prices", False) or priced
        if master:
            _attach_master(grep["lines"], by_bundle)
        if master or priced:
            # re-verdict AFTER every check has spoken, so Status and the summary
            # counts include what they found
            grep["tally"] = apply_checks_to_status(grep["lines"])
        report["groups"].append(grep)

    # Bundle / total reconciliation on a stated tax basis.
    bundle_sum_ex = sum(b["total_sp"] for b in csv_bundles if b["total_sp"] is not None)
    bundle_sum_tax = sum(b["total_sp_tax"] for b in csv_bundles if b["total_sp_tax"] is not None)

    if doc_type == "sales_contract":
        # The quotation corresponds to one specification; its Level-0 bundle sum
        # (ex-VAT) should equal that spec's spec_price. Pick the spec the quote
        # actually matched (most matched lines).
        priced = [g for g in report["groups"] if g["spec_price"]]
        matched_group = max(priced, key=lambda g: g["matched"], default=None)
        if matched_group and matched_group["spec_price"] is not None:
            delta = matched_group["spec_price"] - bundle_sum_ex
            report["totals"] = {
                "basis": "spec_price vs CSV Level-0 (Total SP * Quantity)",
                "spec_price": matched_group["spec_price"],
                "csv_bundle_sum": round(bundle_sum_ex, 2),
                "delta": round(delta, 2),
                "status": "pass" if abs(delta) <= config.SPEC_TOTAL_TOL else "fail",
            }
        # This contract prices EVERY specification, so every one gets its own row —
        # a quotation covers a single specification, the others simply have nothing
        # to be checked against. Then the specifications must add up to the stated
        # contract price, which needs no quotation at all.
        for g in priced:
            checked = g is matched_group
            d = g["spec_price"] - bundle_sum_ex if checked else None
            report["price_checks"].append({
                "group_id": g["group_id"],          # shown under this specification
                "doc_label": "Specification price",
                "expected_label": "Quotation bundle total",
                "document": g["spec_price"],
                "expected": round(bundle_sum_ex, 2) if checked else None,
                "delta": round(d, 2) if d is not None else None,
                "status": ("pass" if abs(d) <= config.SPEC_TOTAL_TOL else "fail")
                          if checked else None,
            })
        # (the contract-price-vs-specifications block was dropped by request; the
        # same arithmetic is still checked by the sum_spec_eq_contract invariant)
    elif doc_type == "purchase_order":
        # Do NOT assume the PO total is VAT-inclusive — try BOTH CSV bases and
        # report whichever the document total actually matches (generalises to POs
        # that state ex-VAT totals).
        total = _amt(env.get("document_attachments", {}).get("total"))
        if total is not None:
            d_tax = total - bundle_sum_tax
            d_ex = total - bundle_sum_ex
            if abs(d_tax) <= abs(d_ex):
                basis, csv_sum, delta = ("CSV Level-0 with-tax (Total SP with Tax * Quantity)",
                                         bundle_sum_tax, d_tax)
            else:
                basis, csv_sum, delta = ("CSV Level-0 ex-VAT (Total SP * Quantity)",
                                         bundle_sum_ex, d_ex)
            report["totals"] = {
                "basis": f"PO total vs {basis}",
                "doc_total": total,
                "csv_bundle_sum": round(csv_sum, 2),
                "delta": round(delta, 2),
                "status": "pass" if abs(delta) <= config.PO_TOTAL_TOL else "fail",
            }
            report["price_checks"].append({
                "group_id": None,                   # one block, at the end
                "doc_label": "Document total / price",
                "expected_label": "Quotation bundle total",
                "document": total, "expected": round(csv_sum, 2),
                "delta": round(delta, 2),
                "status": "pass" if abs(delta) <= config.PO_TOTAL_TOL else "fail",
            })

    # Unmatched CSV lines.
    report["unmatched_csv"] = [
        {"part_number": c["part_number"], "description": c["description"]}
        for i, c in enumerate(csv_lines) if i not in all_used]
    report["bundle_prices"] = _bundle_prices(report["groups"], csv_bundles)
    return report


def _bundle_prices(groups, csv_bundles):
    """What the document paid for each quoted bundle, against what it was quoted.

    This is the comparison the price check actually makes, stated once per bundle
    instead of once per line. A PO prices a bundle on its head row and lists the
    contents at zero, so a line's own price answers nothing — and the quotation's
    per-line figures are component prices that do not sum to what is being paid
    (28 LOGIQ E10 R4 lines quote 2,012,080,562 between them for a bundle sold at
    1,393,175,285). Reading those two columns side by side invites exactly the
    wrong conclusion; this is the pair of numbers that belong together.
    """
    totals = {b["part_number"]: b["total_sp"] for b in csv_bundles
              if b["total_sp"] is not None}
    seen = {}
    for group in groups:
        for line in group["lines"]:
            name = line.get("bundle")
            if not name:
                continue
            entry = seen.setdefault(name, {"bundle": name, "lines": 0,
                                           "priced_lines": 0, "document": 0.0})
            entry["lines"] += 1
            if line.get("pdf_price"):
                entry["document"] += line["pdf_price"]
                entry["priced_lines"] += 1

    # A bundle the quotation prices but the document never mentions belongs on
    # this list too — an order missing something it was quoted for is exactly
    # what a reader is looking for, and leaving it out hides it completely.
    for name in totals:
        seen.setdefault(name, {"bundle": name, "lines": 0,
                               "priced_lines": 0, "document": 0.0})

    out = []
    for entry in seen.values():
        quoted = totals.get(entry["bundle"])
        delta = None if quoted is None else round(entry["document"] - quoted, 2)
        out.append({**entry,
                    "document": round(entry["document"], 2),
                    "quoted": quoted,
                    "delta": delta,
                    # nothing priced in the document is not a disagreement, it is
                    # a document that prices at a different grain — say nothing
                    "status": None if quoted is None or not entry["priced_lines"]
                              else ("pass" if abs(delta) <= config.PRICE_SUM_TOL
                                    else "fail")})
    return out


def main(argv=None):
    """The command line, which lives in pipeline/cli/reconcile.py.

    Kept reachable here because the deprecated flat `reconcile` module exposed it;
    imported lazily so the library never pulls in argparse or rich."""
    from pipeline.cli.reconcile import main as _main
    return _main(argv)
