"""Fabricated documents for screenshots, so no customer data leaves the building.

Everything here is invented — Northwind and Contoso are the standard fictional
companies, and no part number, price or party corresponds to a real order. It
exists so the interface can be photographed for a deck without putting a
customer's paperwork on a slide.

It is deliberately built as a fake ENVELOPE and a fake REPORT — the two shapes
the real pipeline produces — and handed to the real `build_results()`. The screen
therefore receives a payload assembled by the same code as a genuine run, so a
screenshot shows the real product rather than a mock-up of it, and this file
cannot drift out of step with the results format.

The verdicts are spread deliberately: enough matched lines that the order looks
healthy, enough uncertain and mismatched ones that every section of the screen
has something in it worth photographing, and one of each KIND of finding — a
scan misreading a part number, two documents wording an item differently, a
quantity read as a letter, a catalogue gap, a price disagreement, a line absent
from the quotation.

Switched on with GE_DEMO_MODE=1 (see config.DEMO_MODE), or `py run.py --demo`.
"""
from pipeline.matching.verdicts import INCLUDED, MATCH, MISMATCH, NO, REVIEW, UNCERTAIN, YES

CURRENCY = "USD"


def _line(part, desc, qty="1", *, status=MATCH, tier="exact_part", quote_part=None,
          quote_desc=None, quote_qty=None, desc_score=100.0, conf=0.97, page=1,
          unit=None, quote_price=None, check_price=INCLUDED, reason="",
          bundle=None, family=None, dept="Diagnostic Imaging", check_real=YES,
          check_department=YES, check_fits=YES, master_score=100.0):
    """One reconciled line, in the exact shape matching/reconcile.py emits."""
    absent = tier is None
    return {
        "part_number": part,
        "description": desc,
        "quantity": qty,
        "match_tier": tier,
        "matched_csv_part": None if absent else (quote_part or part),
        "quote_description": None if absent else (quote_desc or desc),
        "quote_quantity": None if absent else (quote_qty or "1"),
        "quote_modality": None if absent else dept,
        "quote_currency": CURRENCY,
        "page": page,
        "unit_price": unit,
        "currency": CURRENCY,
        "desc_score": None if absent else desc_score,
        "note": "",
        "issues": [],
        "status": status,
        "status_reason": reason,
        "min_confidence": conf,
        "master": None,
        "bundle": bundle,
        "pdf_price": unit,
        "quote_price": quote_price,
        "check_price": check_price,
        "master_product": family,
        "master_department": None if family is None else dept,
        "master_match": "family_fuzzy" if check_real == REVIEW else "family_id",
        "master_score": master_score,
        "check_real": check_real,
        "check_department": check_department,
        "check_fits": check_fits,
    }


def _absent(part, desc, page, conf, dept):
    """A line the document contains and the quotation never mentions."""
    return _line(part, desc, status=MISMATCH, tier=None, check_price=None,
                 page=page, conf=conf, dept=dept, family=None, check_real=None,
                 check_department=None, check_fits=None,
                 reason="in document, absent from quote")


def _meta(**fields):
    return {k: {"value": v} for k, v in fields.items()}


def _envelope(doc_type, metadata, groups, attachments, dropped=(), degraded=(),
              invariants=(), conf=None):
    return {
        "doc_type": doc_type, "metadata": metadata, "groups": groups,
        "document_attachments": attachments,
        "diagnostics": {"dropped_rows": list(dropped), "degraded": list(degraded),
                        "invariants": list(invariants), "confidence": conf or {}},
    }


def _group(group_id, lines, spec_price=None):
    tally = {v: sum(1 for ln in lines if ln["status"] == v)
             for v in (MATCH, MISMATCH, UNCERTAIN)}
    return {"group_id": group_id, "items": len(lines),
            "matched": sum(1 for ln in lines if ln["matched_csv_part"]),
            "spec_price": spec_price, "lines": lines, "tally": tally}


def _records(groups):
    return [{"group_id": g["group_id"], "attachments": g.pop("_attach", {}),
             "records": [dict(ln) for ln in g["lines"]]} for g in groups]


# ── a purchase order — 8 matched · 4 uncertain · 2 mismatched ────────────────
SUITE = "Aurora X3 Imaging Suite"
ACCS = "Aurora Probe & Accessory Pack"

_PO = [
    _line("AX30012A", "Aurora X3 Ultrasound Console", unit=485000.00,
          quote_price=485000.00, check_price=YES, bundle=SUITE, family=SUITE, conf=0.994),
    _line("AX30220S", "Advanced Cardiac Imaging Package", quote_price=32900.00,
          bundle=SUITE, family=SUITE, conf=0.989),
    _line("AX30221R", "Structured Reporting Module", quote_price=8600.00,
          bundle=SUITE, family=SUITE, conf=0.992),
    _line("AX30310M", "21-inch Diagnostic Display", quote_price=6250.00,
          bundle=SUITE, family=SUITE, conf=0.986),
    _line("AX30512K", "Installation and Commissioning Kit", quote_price=2900.00,
          bundle=SUITE, family=SUITE, conf=0.968),
    _line("AX30140C", "Curved Array Probe C2-7", quote_price=18400.00,
          bundle=ACCS, family=ACCS, conf=0.981),
    _line("AX30141L", "Linear Array Probe L4-15", quote_price=21750.00,
          bundle=ACCS, family=ACCS, conf=0.977),
    _line("AX30410B", "Battery Module, Extended Runtime", quote_price=3480.00,
          bundle=ACCS, family=ACCS, conf=0.973, page=2),

    # a scan that doubled a character — same part, reported rather than asserted
    _line("AX330140T", "Endocavity Probe E8-4", status=UNCERTAIN, tier="ocr_part",
          quote_part="AX30140T", quote_price=14200.00, bundle=ACCS, family=ACCS,
          conf=0.548, page=2,
          reason="matched via ocr_part (not exact part number); low OCR confidence (0.55)"),
    # the two documents word the same item differently
    _line("AX30615W", "Cart, Mobile w/ Locking Wheels", status=UNCERTAIN,
          quote_desc="Mobile Trolley Assembly with Brake", desc_score=41.0,
          quote_price=4150.00, bundle=ACCS, family=ACCS, conf=0.912, page=2,
          reason="description match only 41%"),
    # a quantity the scanner read as a letter
    _line("AX30720P", "Thermal Printer Module", qty="i", status=UNCERTAIN,
          quote_price=1980.00, bundle=ACCS, family=ACCS, conf=0.372, page=2,
          reason="quantity not machine-readable; low OCR confidence (0.37)"),
    # the catalogue has no ID for this product, only a close name
    _line("AX30818Q", "Contrast Imaging Option", status=UNCERTAIN,
          quote_price=11400.00, bundle=SUITE, family=SUITE, conf=0.724, page=2,
          check_real=REVIEW, master_score=91.0,
          reason="GE product matched by name only; moderate OCR confidence (0.72)"),

    # a real disagreement about money
    _line("AX30880E", "Extended Warranty, 24 Months", status=MISMATCH, unit=19500.00,
          quote_price=15750.00, check_price=NO, bundle=SUITE, family=SUITE,
          conf=0.964, page=2, reason="price differs from quote"),
    # ordered, never quoted
    _absent("AX30990Z", "Remote Diagnostics Licence, 12 Months", 2, 0.958,
            "Diagnostic Imaging"),
]

_PO_GROUPS = [_group("all", _PO)]
_PO_GROUPS[0]["_attach"] = {}

PURCHASE_ORDER = {
    "display_name": "northwind-po-2026-04817.pdf",
    "quotation_name": "northwind-quotation-Q88214.csv",
    "doc_type": "purchase_order",
    "envelope": _envelope(
        "purchase_order",
        _meta(order_number="PO-2026-04817", order_date="March 4, 2026",
              parties={"issuer": "Northwind Medical Group",
                       "addressee": "Contoso Healthcare Systems"},
              payment_terms="30% on order, 70% within 60 days of delivery",
              delivery_time="12 May 2026"),
        _records(_PO_GROUPS),
        {"subtotal": {"amount": 485000.00, "currency": CURRENCY, "page": 2},
         "vat": {"amount": 48500.00, "currency": CURRENCY, "page": 2},
         "total": {"amount": 533500.00, "currency": CURRENCY, "page": 2}},
        invariants=[{"name": "subtotal_plus_vat_eq_total", "status": "pass",
                     "detail": "485,000.00 + 48,500.00 = 533,500.00"}],
        conf={"records_scored": 14, "mean": 0.8874, "min": 0.372,
              "low_confidence": 2, "low_threshold": 0.6}),
    "report": {
        "doc_type": "purchase_order", "kind": "reconciliation", "has_prices": True,
        "groups": _PO_GROUPS,
        "totals": {"basis": "PO total vs quotation Level-0 with tax",
                   "doc_total": 533500.00, "csv_bundle_sum": 533500.00,
                   "delta": 0.0, "status": "pass"},
        "price_checks": [{"group_id": None, "doc_label": "Document total / price",
                          "expected_label": "Quotation bundle total",
                          "document": 533500.00, "expected": 533500.00,
                          "delta": 0.0, "status": "pass"}],
        "bundle_prices": [
            {"bundle": SUITE, "lines": 7, "priced_lines": 1, "document": 485000.00,
             "quoted": 485000.00, "delta": 0.0, "status": "pass"},
            {"bundle": ACCS, "lines": 6, "priced_lines": 0, "document": 0.0,
             "quoted": 63960.00, "delta": None, "status": None},
        ],
        "unmatched_csv": [{"part_number": "AX39001S",
                           "description": "Aurora Service Plan, 3 Year"}],
        "notes": [],
    },
}


# ── a sales contract — 10 matched · 5 uncertain · 3 mismatched ───────────────
WARMER, RESUS, HOSES = "Meridian Infant Warmer", "Meridian Resus Module", "Gas Hose Set"
MONITOR, MON_ACCS = "Sentinel B200 Monitor", "B200 Accessory Set"
MIC, PM = "Maternal Infant Care", "Patient Monitoring"

_SPEC1 = [
    _line("MW71100", "Meridian Infant Warmer, PTO Model", quote_price=18600.00,
          bundle=WARMER, family=WARMER, dept=MIC, conf=0.991),
    _line("MW71102", "Warmer Assembly, 230V 50Hz", quote_price=4200.00,
          bundle=WARMER, family=WARMER, dept=MIC, conf=0.988),
    _line("MW71110", "Height Adjustment Column", quote_price=2340.00,
          bundle=WARMER, family=WARMER, dept=MIC, conf=0.984),
    _line("MW71115", "Instrument Drawer Assembly", quote_price=860.00,
          bundle=WARMER, family=WARMER, dept=MIC, conf=0.979),
    _line("MW71120", "IV Pole, Stainless", quote_price=410.00,
          bundle=WARMER, family=WARMER, dept=MIC, conf=0.982),
    _line("MW71131", "Operator Manual Kit, English", quote_price=180.00,
          bundle=WARMER, family=WARMER, dept=MIC, conf=0.975),

    _line("MW72200", "Resuscitation System, T-Piece", status=UNCERTAIN,
          quote_desc="T-Piece Resuscitator Assembly, Neonatal", desc_score=52.0,
          quote_price=3120.00, bundle=RESUS, family=RESUS, dept=MIC, conf=0.744,
          reason="description match only 52%; moderate OCR confidence (0.74)"),
    _line("MW72Z10", "Neonatal Patient Circuit Kit, Size 0", status=UNCERTAIN,
          tier="ocr_part", quote_part="MW72210", quote_price=95.00, bundle=RESUS,
          family=RESUS, dept=MIC, conf=0.583,
          reason="matched via ocr_part (not exact part number); low OCR confidence (0.58)"),

    _line("MW73310", "O2 Hose Assembly, 3 m", qty="2", status=MISMATCH,
          quote_qty="1", quote_price=210.00, bundle=HOSES, family=HOSES, dept=MIC,
          conf=0.968, reason="quantity differs from quote"),
    _absent("MW73450", "Wall Bracket, Gas Manifold", 2, 0.961, MIC),
]

_SPEC2 = [
    _line("SB20100", "Sentinel B200 Monitor, Frame", quote_price=21400.00,
          bundle=MONITOR, family=MONITOR, dept=PM, conf=0.989, page=3),
    _line("SB20101", "B200 Battery Pack, Lithium-Ion", quote_price=1180.00,
          bundle=MONITOR, family=MONITOR, dept=PM, conf=0.985, page=3),
    _line("SB20102", "B200 Software Suite v4.1", quote_price=6400.00,
          bundle=MONITOR, family=MONITOR, dept=PM, conf=0.981, page=3),
    _line("SB20110", "Multi-Parameter Acquisition Module", quote_price=7250.00,
          bundle=MONITOR, family=MONITOR, dept=PM, conf=0.977, page=3),

    _line("SB20111", "Capnography Module, Mainstream", status=UNCERTAIN,
          quote_price=2980.00, bundle=MON_ACCS, family=MON_ACCS, dept=PM,
          conf=0.936, page=3, check_real=REVIEW, master_score=88.0,
          reason="GE product matched by name only"),
    _line("SB20120", "Reusable SpO2 Sensor, Adult", status=UNCERTAIN,
          quote_price=340.00, bundle=MON_ACCS, family=MON_ACCS, dept=PM,
          conf=0.512, page=3, reason="low OCR confidence (0.51)"),
    _line("SB20121", "NIBP Cuff Set, Adult and Paediatric", status=UNCERTAIN,
          quote_desc="Blood Pressure Cuff Kit, 2 sizes", desc_score=38.0,
          quote_price=290.00, bundle=MON_ACCS, family=MON_ACCS, dept=PM,
          conf=0.907, page=3, reason="description match only 38%"),

    _line("SB20130", "Roll Stand with Basket", status=MISMATCH, unit=1450.00,
          quote_price=1090.00, check_price=NO, bundle=MON_ACCS, family=MON_ACCS,
          dept=PM, conf=0.972, page=3, reason="price differs from quote"),
]

_SC_GROUPS = [_group("Specification 1", _SPEC1, 30226.00),
              _group("Specification 2", _SPEC2, 41880.00)]
_SC_GROUPS[0]["_attach"] = {"spec_price": {"amount": 30226.00, "currency": CURRENCY}}
_SC_GROUPS[1]["_attach"] = {"spec_price": {"amount": 41880.00, "currency": CURRENCY}}

SALES_CONTRACT = {
    "display_name": "northwind-contract-NW-2026-118.pdf",
    "quotation_name": "northwind-quotation-Q88907.csv",
    "doc_type": "sales_contract",
    "envelope": _envelope(
        "sales_contract",
        _meta(contract_number="NW-2026-118", contract_date="February 19, 2026",
              parties={"seller": "Contoso Healthcare Systems",
                       "buyer": "Northwind Medical Group"},
              payment_schedule="5% within 7 days of confirmation, 45% before "
                               "shipment, 50% within 60 days of delivery",
              delivery_time="within 12 weeks of advance payment"),
        _records(_SC_GROUPS),
        {"contract_price": {"amount": 72106.00, "currency": CURRENCY, "page": 4}},
        dropped=[{"table": 9, "missing": ["part_number"],
                  "row": {"entity": "line_item",
                          "part_number": "Specification Price 30 226,00 US dollars",
                          "description": "Specification Price 30,226.00 US dollars"}}],
        degraded=["t9.quantity: REQUIRED field unmapped"],
        invariants=[{"name": "sum_spec_eq_contract", "status": "pass",
                     "detail": "30,226.00 + 41,880.00 = 72,106.00"}],
        conf={"records_scored": 18, "mean": 0.9124, "min": 0.512,
              "low_confidence": 2, "low_threshold": 0.6}),
    "report": {
        "doc_type": "sales_contract", "kind": "reconciliation", "has_prices": True,
        "groups": _SC_GROUPS,
        "totals": {"basis": "specification price vs quotation Level-0",
                   "spec_price": 30226.00, "csv_bundle_sum": 30226.00,
                   "delta": 0.0, "status": "pass"},
        "price_checks": [
            {"group_id": "Specification 1", "doc_label": "Specification price",
             "expected_label": "Quotation bundle total", "document": 30226.00,
             "expected": 30226.00, "delta": 0.0, "status": "pass"},
            {"group_id": "Specification 2", "doc_label": "Specification price",
             "expected_label": "Quotation bundle total", "document": 41880.00,
             "expected": 40130.00, "delta": 1750.00, "status": "fail"},
        ],
        "bundle_prices": [
            {"bundle": WARMER, "lines": 6, "priced_lines": 0, "document": 0.0,
             "quoted": 26590.00, "delta": None, "status": None},
            {"bundle": RESUS, "lines": 2, "priced_lines": 0, "document": 0.0,
             "quoted": 3215.00, "delta": None, "status": None},
            {"bundle": HOSES, "lines": 1, "priced_lines": 0, "document": 0.0,
             "quoted": 421.00, "delta": None, "status": None},
            {"bundle": MONITOR, "lines": 4, "priced_lines": 0, "document": 0.0,
             "quoted": 36230.00, "delta": None, "status": None},
            {"bundle": MON_ACCS, "lines": 4, "priced_lines": 1, "document": 1450.00,
             "quoted": 4700.00, "delta": None, "status": None},
        ],
        "unmatched_csv": [{"part_number": "MW79001",
                           "description": "Meridian Care Plan, 2 Year"}],
        "notes": [],
    },
}

BY_DOC_TYPE = {"purchase_order": PURCHASE_ORDER, "sales_contract": SALES_CONTRACT}


def fixture(doc_type):
    """The fabricated document standing in for this document type."""
    return BY_DOC_TYPE.get(doc_type, PURCHASE_ORDER)
