"""Declarative document specifications.

Everything document-specific lives here as data (DocSpec objects). The pipeline
in pipeline/extraction is fixed for all three types. See OPUS_BRIEF.md step 5 /
UNIFIED_PIPELINE.md "What a DocSpec looks like".

A DocSpec answers four questions about a document type:

    entities     which kinds of row it has, and which fields each one needs
    grouping     how to split it into sections (None = one section)
    attachments  which labelled amounts to hunt for outside the tables
    invariants   which arithmetic must hold

Header facts (contract number, dates, parties) are NOT here: they are read by
per-country rules in templates.py, because their wording differs per country.
"""
from dataclasses import dataclass
from typing import Callable, Optional

from pipeline.documents.fields import (INCOTERMS, approx, code, enum, int_,
                                       money, money_multi, pct_struct, targets,
                                       text)


# ── Structural spec pieces ────────────────────────────────────────────────────
@dataclass
class GroupRule:
    heading_regex: str


@dataclass
class Attach:
    name: str
    regex: str
    scope: str = "document"   # "group" | "document"


@dataclass
class Invariant:
    name: str
    fn: Callable   # (metadata, groups, attachments) -> (bool|None, detail_str)


@dataclass
class DocSpec:
    entities: dict                 # entity_name -> {field_name: Field}
    grouping: Optional[GroupRule]
    attachments: list              # list[Attach]
    invariants: list               # list[Invariant]


# ── Invariant helpers ─────────────────────────────────────────────────────────
def _amt(attach_entry):
    if isinstance(attach_entry, dict):
        return attach_entry.get("amount")
    return None


def _inv_po_subtotal_vat_total(metadata, groups, attachments):
    sub = _amt(attachments.get("subtotal"))
    vat = _amt(attachments.get("vat"))
    tot = _amt(attachments.get("total"))
    if sub is None or vat is None or tot is None:
        return None, "missing subtotal/vat/total"
    ok = approx(sub + vat, tot)
    return ok, f"{sub:.2f}+{vat:.2f}={sub+vat:.2f} vs total {tot:.2f}"


def _inv_sum_spec_eq_contract(metadata, groups, attachments):
    spec_prices = []
    for g in groups:
        sp = g.get("attachments", {}).get("spec_price")
        amt = _amt(sp)
        if amt is not None:
            spec_prices.append(amt)
    contract = _amt(attachments.get("contract_price"))
    if not spec_prices or contract is None:
        return None, f"spec_prices={spec_prices} contract={contract}"
    total = sum(spec_prices)
    ok = approx(total, contract)
    detail = "+".join(f"{p:.2f}" for p in spec_prices) + f"={total:.2f} vs contract {contract:.2f}"
    return ok, detail


# ── The three specs ───────────────────────────────────────────────────────────
DOC_SPECS = {
    "purchase_order": DocSpec(
        entities={
            "line_item": {
                "part_number": code(req=True),
                "description": text(req=True, keywords=("description", "desc", "name",
                                                        "product", "goods", "описан",
                                                        "наименован")),
                "quantity": int_(req=True),
                "unit_price": money(keywords=("unit price", "price per", "unit cost", "price")),
                "line_total": money(keywords=("total", "line total", "amount", "extended")),
            }
        },
        grouping=None,
        attachments=[
            Attach("subtotal", r"sub\s*total", scope="document"),
            Attach("vat", r"\bvat\b|ppn", scope="document"),
            Attach("total", r"\btotal\b", scope="document"),
        ],
        invariants=[
            Invariant("subtotal_plus_vat_eq_total", _inv_po_subtotal_vat_total),
        ],
    ),

    "sales_contract": DocSpec(
        entities={
            "line_item": {
                "part_number": code(req=True),
                "description": text(req=True, keywords=("description", "desc", "name",
                                                        "описан", "наименован")),
                "quantity": int_(req=True),
            }
        },
        grouping=GroupRule(r"Specification\s*№?\s*\d+|Спецификация\s*№?\s*\d+"),
        attachments=[
            Attach("spec_price", r"Specification Price|Цена Спецификации", scope="group"),
            Attach("contract_price", r"Contract Price|Цена Контракта", scope="document"),
        ],
        invariants=[
            Invariant("sum_spec_eq_contract", _inv_sum_spec_eq_contract),
        ],
    ),

    "dealer_annex": DocSpec(
        entities={
            "discount_entry": {
                "area": text(keywords=("area",)),   # some annexes scope by area/region
                "modality": text(req=True, keywords=("modality",)),
                "products": text(keywords=("products", "product")),
                "discount": pct_struct(req=True, keywords=("discount", "rate", "disc")),
                "sales_target": targets(),
                "delivery_terms": enum(INCOTERMS, keywords=("delivery terms", "delivery", "terms")),
            },
            "price_list_item": {
                "part_number": code(req=True, keywords=("hcat", "cat", "catalog", "part", "code")),
                "description": text(req=True, keywords=("description", "desc", "name")),
                "prices": money_multi(keywords=("transfer price", "price", "gbp", "eur", "euros", "usd")),
            },
            # A coverage matrix (which product segments are covered in which
            # territory) — annexes that grant coverage without per-modality
            # discount rates (e.g. the Laos annex).
            "coverage_entry": {
                "modality": text(req=True, keywords=("modality",)),
                "product_segment": text(keywords=("product segment", "segment")),
                # required so a same-modality SERVICE table (which has no product
                # name) is NOT mistaken for the product-coverage table.
                "product_name": text(req=True, keywords=("product name",)),
                "territory": text(keywords=("territory", "area")),
            },
        },
        grouping=GroupRule(r"Ultrasound|Diagnostic Imaging|Patient Care|Service|Surgical|Anesthesia"),
        attachments=[
            Attach("section_target", r"Overall (Sales|Orders|Service) Target", scope="group"),
        ],
        invariants=[],
    ),
}
