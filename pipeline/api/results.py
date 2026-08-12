"""The report, in the shape the results screen renders.

A reconciliation report is organised by group — a purchase order has one, a sales
contract one per specification. The screen is organised by verdict: what matched,
what needs a look, what did not. So this regroups the same lines into those three
buckets and adds the group each came from.

It changes no line. Every field the Excel sheet draws on is still there and the
UI decides what to show — the same rule the workbook follows.
"""
from pipeline.matching.verdicts import MATCH, MISMATCH, UNCERTAIN

# Title case: these are read as the name of the paper in front of someone, and
# they get composed into headings — "Sales Contract Number", "Products in this
# sales contract" — so sentence case leaves a stray lowercase mid-phrase.
DOC_LABEL = {"purchase_order": "Purchase Order",
             "sales_contract": "Sales Contract",
             "dealer_annex": "Dealer Annex"}

# The order the screen shows the sections in: what worked, what needs a human,
# what did not work.
BUCKET_ORDER = (MATCH, UNCERTAIN, MISMATCH)


def build_results(envelope, report, pdf, country, doc_type, display_name=None):
    """Everything the results screen needs, for one finished run.

    `display_name` is what the user called the uploaded file, which is not always
    what it had to be stored as — see the note in api/routes.py.
    """
    results = {
        "kind": (report or {}).get("kind"),
        "document": {
            "name": display_name or pdf.name,
            "country": country,
            "doc_type": doc_type,
            "doc_type_label": DOC_LABEL.get(doc_type, doc_type),
            "metadata": _metadata(envelope),
        },
        "extraction": _extraction(envelope),
    }
    if (report or {}).get("kind") == "reconciliation":
        results.update(_reconciliation(report))
    elif report:
        # A dealer annex is checked for entitlement, not reconciled, so it has no
        # per-line verdicts to bucket. Not part of this demo; passed through whole
        # rather than reshaped into something it is not.
        results["entitlement"] = report
    return results


# Every document type names its own header fields, and a template is written in
# the words that document uses: a purchase order has an order number and comes
# FROM someone, a contract has a contract number and is BETWEEN a seller and a
# buyer. Those are the right names in the template and the wrong ones on screen,
# where a reader comparing two documents should not have to learn two glossaries.
#
# The party roles map rather than rename: whoever issues a purchase order IS the
# buyer, and whoever it is addressed to IS the seller.
_CANONICAL_META = {
    "order_number": "document_number",
    "contract_number": "document_number",
    "agreement_number": "document_number",
    "order_date": "document_date",
    "contract_date": "document_date",
    "payment_schedule": "payment_terms",
    "delivery_terms": "delivery_time",
}
_CANONICAL_PARTY = {"issuer": "buyer", "addressee": "seller"}

# the order a reader wants them in, whatever order the template listed them
_META_ORDER = ["document_number", "document_date", "buyer", "seller",
               "payment_terms", "delivery_time"]


def _metadata(env):
    """The document's own header fields, under one set of names for every type.

    A field a template emits that this file has never heard of is passed through
    untouched and shown after the known ones — an unfamiliar document loses
    nothing by being unfamiliar.
    """
    out = {}
    for name, meta in (env.get("metadata") or {}).items():
        value = meta.get("value") if isinstance(meta, dict) else meta
        if not value:
            continue
        if name == "parties" and isinstance(value, dict):
            for role, who in value.items():
                if who:
                    out[_CANONICAL_PARTY.get(role, role)] = who
            continue
        out[_CANONICAL_META.get(name, name)] = value

    known = [k for k in _META_ORDER if k in out]
    return {k: out[k] for k in known + [k for k in out if k not in known]}


def _extraction(env):
    """How the read itself went — the numbers the terminal summary prints."""
    diagnostics = env.get("diagnostics", {}) or {}
    records = [r for g in env.get("groups", []) for r in g["records"]]
    return {
        "rows": len(records),
        "pages": sorted({r["page"] for r in records if r.get("page")}),
        "dropped_rows": diagnostics.get("dropped_rows", []),
        "confidence": diagnostics.get("confidence") or {},
        "invariants": diagnostics.get("invariants", []),
        "degraded": diagnostics.get("degraded") or [],
        "document_attachments": env.get("document_attachments", {}) or {},
    }


def _pricing(report):
    """Two separate questions, answered separately.

    `price_comparison` — does the money agree? Only the document states a price
    that can be reconciled (a contract per specification, a purchase order for
    the whole order), so these are the document's own figures against what the
    quotation adds up to.

    `products` — how much of each product came through cleanly? A count of lines,
    nothing to do with money. A product the quotation prices but the document
    never lists has no lines to count, so it does not belong here at all; it is
    reported once, under `quoted_not_in_document`, where it reads as a gap in the
    order rather than as a product scoring zero.
    """
    return {
        "price_comparison": _price_comparison(report.get("price_checks") or []),
        "products": _products(report),
        "quoted_not_in_document": [
            {"name": b["bundle"], "quoted": b.get("quoted")}
            for b in (report.get("bundle_prices") or []) if not b.get("lines")
        ],
    }


# What the pipeline calls a check, in words a reader recognises. A label not
# listed here is shown as the pipeline wrote it rather than dropped.
_PRICE_LABEL = {"Document total / price": "Order total",
                "Specification price": "Specification"}


def _price_comparison(checks):
    """The document's own price statements, reconciled against the quotation."""
    return [{"name": c.get("group_id")
                     or _PRICE_LABEL.get(c.get("doc_label"), c.get("doc_label")),
             "document": c.get("document"),
             "expected": c.get("expected"),
             "delta": c.get("delta"),
             "status": c.get("status"),
             "note": None if c.get("status") else "Not in this quotation"}
            for c in checks]


def _products(report):
    """Every product the document actually contains, and how much of it matched.

    Products come from the quotation, which names them the way a reader would
    recognise them. Lines the quotation never grouped are collected under the
    first line of their section — the product the rest are components of.
    """
    order, tally, ungrouped = [], {}, {}
    for group in report.get("groups", []):
        for line in group.get("lines", []):
            key = line.get("bundle")
            if key is None:
                ungrouped.setdefault(group["group_id"], []).append(line)
                continue
            if key not in tally:
                tally[key] = [0, 0]
                order.append(key)
            tally[key][1] += 1
            if line.get("status") == MATCH:
                tally[key][0] += 1

    leads = {g["group_id"]: (g.get("lines") or [None])[0]
             for g in report.get("groups", [])}
    orphans = []
    for group_id, lines in ungrouped.items():
        hits = sum(1 for l in lines if l.get("status") == MATCH)
        parent = (leads.get(group_id) or {}).get("bundle")
        if parent in tally:
            # This section already has a product, and these lines are part of it —
            # they simply never matched a quotation line, which is why they carry
            # no bundle. Counting them under it keeps the product's score honest
            # and avoids a second row named after the same equipment.
            tally[parent][0] += hits
            tally[parent][1] += len(lines)
            continue
        orphans.append({
            "name": (leads.get(group_id) or {}).get("description")
                    or (leads.get(group_id) or {}).get("part_number") or group_id,
            "matched": hits, "lines": len(lines),
        })

    return [{"name": name, "matched": tally[name][0], "lines": tally[name][1]}
            for name in order] + orphans


def _reconciliation(report):
    """The line items, bucketed by verdict, plus the checks that sit beside them."""
    buckets = {name: [] for name in BUCKET_ORDER}
    for group in report.get("groups", []):
        for line in group.get("lines", []):
            # setdefault, not a lookup: a verdict this file has not been taught
            # about must still reach the screen rather than vanish from it.
            buckets.setdefault(line.get("status") or "unknown", []).append(
                dict(line, group_id=group["group_id"]))

    summary = {name: len(lines) for name, lines in buckets.items()}
    summary["lines"] = sum(summary.values())
    return {
        "summary": summary,
        "buckets": buckets,
        "bucket_order": list(BUCKET_ORDER),
        "groups": [{"group_id": g["group_id"], "items": g["items"],
                    "matched": g["matched"], "tally": g["tally"],
                    "spec_price": g.get("spec_price")}
                   for g in report.get("groups", [])],
        "totals": report.get("totals", {}),
        "price_checks": report.get("price_checks", []),
        # price stated once per bundle — the grain the check actually works at
        "bundle_prices": report.get("bundle_prices", []),
        "pricing": _pricing(report),
        "unmatched_quotation_lines": report.get("unmatched_csv", []),
        "notes": report.get("notes", []),
    }
