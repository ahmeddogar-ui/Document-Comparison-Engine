"""The checks that run once every line has found its quotation line.

    attach_prices(lines, bundles)   does the document's money match the quote's?
    _attach_master(lines, by_bundle) the three questions the GE master can answer
    apply_checks_to_status(lines)    re-verdict every line, and re-count

They run in that order because the master can only ever downgrade a line, and only
after the price check has had its say.
"""
from collections import Counter

from pipeline import config
from pipeline.matching.verdicts import INCLUDED, MATCH, MISMATCH, NO, REVIEW, UNCERTAIN, YES


def attach_prices(lines, bundles):
    """Compare the document's prices with the quotation's, at the grain the
    document actually prices things.

    A PO may price a bundle once on its head row and show everything inside it at
    0,00 (the Indonesia PO does exactly this: one row at 1.393.175.285 and seven at
    zero), or it may price every row. Either way the rows belonging to one quoted
    bundle must SUM to that bundle's quoted total. Comparing row against row would
    report every included item as a price mismatch — seven false alarms on a
    document that adds up perfectly.

    Returns True when the document carries prices at all (a sales contract prices
    only whole specifications, so it carries none)."""
    if not any(ln.get("pdf_price") is not None for ln in lines):
        return False
    totals = {b["part_number"]: b["total_sp"] for b in bundles
              if b["total_sp"] is not None}
    paid = Counter()
    for ln in lines:
        if ln.get("bundle") and ln.get("pdf_price"):
            paid[ln["bundle"]] += ln["pdf_price"]
    agrees = {b: abs(paid[b] - totals[b]) <= config.PRICE_SUM_TOL
              for b in paid if b in totals}
    n_priced = Counter(ln["bundle"] for ln in lines
                       if ln.get("bundle") and ln.get("pdf_price"))
    for ln in lines:
        b = ln.get("bundle")
        if not b or b not in totals:
            ln["check_price"] = None                      # nothing to compare with
        elif not ln.get("pdf_price"):
            ln["check_price"] = INCLUDED                  # priced inside the bundle
        else:
            ln["check_price"] = YES if agrees.get(b) else NO
            if n_priced[b] == 1:
                # this row carries the price of the WHOLE bundle, so the figure it
                # is judged against is the bundle's quoted total, not the quoted
                # line for this one part — show what was actually compared
                ln["quote_price"] = totals[b]
    return True


# why a master check downgrades a line, in the words used in status_reason
_MASTER_REASONS = [
    ("check_real", NO, "product not in GE master"),
    ("check_real", REVIEW, "GE product matched by name only"),
    ("check_department", NO, "department differs from quotation"),
    ("check_fits", NO, "product differs from the rest of this order"),
]


def apply_checks_to_status(lines):
    """Re-verdict the lines once every check has run, and return the new tally, so
    the Status column and the summary counts both account for all of them.

    A price that disagrees with the quotation is a concrete money conflict, so it
    reads MISMATCH — the same weight as a quantity that differs. The master can
    only ever downgrade MATCH -> UNCERTAIN: it holds no catalog part numbers and
    no prices, so it can flag a line as worth a look but never prove one wrong.
    Nothing is ever upgraded."""
    tally = {MATCH: 0, MISMATCH: 0, UNCERTAIN: 0}
    for ln in lines:
        why = []
        if ln.get("check_price") == NO:
            ln["status"] = MISMATCH
            why.append("price differs from quote")
        why += [text for field, bad, text in _MASTER_REASONS if ln.get(field) == bad]
        if why:
            if ln["status"] == MATCH:
                ln["status"] = UNCERTAIN
            ln["status_reason"] = "; ".join(
                ([ln["status_reason"]] if ln.get("status_reason") else []) + why)
        tally[ln["status"]] += 1
    return tally


def _attach_master(lines, by_bundle):
    """Answer the three master-data questions for every line, each on its own:

      check_real       is the quoted product a product GE actually lists?
      check_department does the master file it under the department the quote claims?
      check_fits       does this line belong in this order? (in one order nearly
                       every line shares a department, so one filed elsewhere is
                       usually a bad match or a misread part number)

    None = not answerable, because no quotation line matched this part."""
    depts = Counter()
    for ln in lines:
        b = by_bundle.get(ln.get("bundle"))
        ln["master_product"] = (b or {}).get("family_name") or (b or {}).get("family")
        ln["master_department"] = (b or {}).get("department") or ""
        # HOW the master entry was found, and how closely. "Matched by name" is
        # only worth reporting if a reader can see which name and how alike —
        # 86% on a two-word product name is a very different claim from 99%.
        ln["master_match"] = (b or {}).get("match")
        ln["master_score"] = (b or {}).get("score")
        ln["check_real"] = ln["check_department"] = ln["check_fits"] = None
        if not b:
            continue
        if not b.get("family"):
            ln["check_real"] = NO
        elif b.get("match") == "family_id" or (b.get("score") or 0) >= 100:
            ln["check_real"] = YES
        else:
            ln["check_real"] = REVIEW      # matched by name, but not exactly
        agrees = b.get("department_agrees")
        ln["check_department"] = None if agrees is None else (YES if agrees else NO)
        if ln["master_department"]:
            depts[ln["master_department"]] += 1

    if not depts:
        return
    dominant, n = depts.most_common(1)[0]
    # only answerable once the order HAS a dominant department to differ from
    if n < max(config.MASTER_DOMINANCE_MIN_ROWS,
               config.MASTER_DOMINANCE_FRACTION * sum(depts.values())):
        return
    for ln in lines:
        d = ln.get("master_department")
        if d:
            ln["check_fits"] = YES if d == dominant else NO
