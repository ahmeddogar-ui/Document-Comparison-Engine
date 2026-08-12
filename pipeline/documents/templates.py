"""Per-country templates — the LLM-free replacement for classify / column-mapping
/ metadata guessing.

The front end tells the pipeline which country a PDF is, so each country maps to
ONE deterministic template: a base document type (which drives the fixed pipeline
in extraction_core), an exact header->field column map (so foreign-language
headers need no model), and deterministic metadata rules (regex / label lookups).

Adding a country = adding one Template here. No model, no drift, fully auditable.
"""
import re
from dataclasses import dataclass, field


@dataclass
class Template:
    country: str
    doc_type: str                       # purchase_order | sales_contract | dealer_annex
    # entity -> {canonical_field: [header substrings, case-insensitive]}
    column_map: dict = field(default_factory=dict)
    # list of (metadata_name, fn(ctx) -> value|None)
    metadata: list = field(default_factory=list)
    # optional non-English -> English glossary for the report (extraction stays
    # faithful; only the presentation is translated). Whole-cell values first,
    # then word-level fallbacks.
    translations: dict = field(default_factory=dict)
    # annex modality wording -> the GE master's own term, for the wordings no
    # normalisation can reach (a country's trade names, abbreviations, language).
    # Keys are matched after normalisation, so "DI- RAD" is keyed "rad".
    modality_aliases: dict = field(default_factory=dict)
    # True when this document's cells print several lines inside ONE unruled row
    # (bold lead line + italic model list), which Azure emits as extra rows that
    # repeat every other column. Rejoining them restores the printed row count.
    # Off by default: an annex that rules one product per row (see "ireland")
    # must keep those rows separate — the two layouts are indistinguishable from
    # Azure's grid alone, so the template author states which one this is.
    wrapped_rows: bool = False


class Ctx:
    """Everything a metadata rule may read (all deterministic)."""
    def __init__(self, content, tables, lines):
        self.content = content
        self.tables = tables
        self.lines = lines


# ── metadata rule builders (return fn(ctx) -> value) ──────────────────────────
def tbl(label, index=None):
    """Value from a 2-column-style table row whose first non-empty cell matches
    `label`; returns the next non-empty cell (leading ': ' stripped)."""
    lab = label.lower()

    def _fn(ctx):
        for t in ctx.tables:
            for row in t.rows:
                cells = [str(c).strip() for c in row]
                for i, c in enumerate(cells):
                    if c.lower().rstrip(":").strip() == lab or c.lower().startswith(lab):
                        rest = [cells[j] for j in range(i + 1, len(cells)) if cells[j]]
                        if rest:
                            return re.sub(r"^[:\s]+", "", rest[0]).strip()
        return None
    return _fn


def rx(pattern, group=1, flags=re.IGNORECASE):
    p = re.compile(pattern, flags)

    def _fn(ctx):
        m = p.search(ctx.content)
        if m:
            return re.sub(r"\s+", " ", m.group(group)).strip()
        return None
    return _fn


def const(value):
    return lambda ctx: value


def roles(**field_fns):
    """Combine sub-rules into a role dict, e.g. roles(issuer=..., addressee=...)."""
    def _fn(ctx):
        out = {k: (fn(ctx) if callable(fn) else fn) for k, fn in field_fns.items()}
        return out if any(out.values()) else None
    return _fn


# ── the registry ──────────────────────────────────────────────────────────────
# Wordings every GE annex shares, whatever the country. Only mappings that are
# unambiguous belong here — a row naming something that is NOT a modality
# ("Supplies & Accessories", "Pre-Owned Equipment") is left unmapped on purpose.
_COMMON_MODALITIES = {
    "rad": "Xray", "r f": "Xray", "x ray": "Xray", "mri": "MR",
    "digital mammography": "Mammo", "mammo": "Mammo",
    "nuclear medicine": "Nuclear", "ct": "CT", "pet": "PET",
    "womens health": "Womens Health", "women s health": "Womens Health",
    "gynecology": "Womens Health", "whs": "Womens Health",
    "general imaging": "General Imaging", "gi": "General Imaging",
    "cardiovascular ultrasound": "Cardiovascular", "cvus": "Cardiovascular",
    "cardio vascular ultrasound": "Cardiovascular",
    "vascular cardiology": "Cardiovascular", "cardiology ultrasound": "Cardiovascular",
    "women healthcare": "Womens Health", "rf": "Xray", "r f": "Xray",
    "point of care": "Point of Care", "poc": "Point of Care",
    "primary care": "Primary Care",
    "invenia abus": "Automated Breast U/S", "automated breast uls": "Automated Breast U/S",
    "bmd products": "BMH", "bmd lunar": "BMH", "bmd": "BMH",
    "igs": "IGS", "surgery": "Surgery", "surgical": "Surgery",
    "anesthesia": "Anesthesia", "anesthesia ventilation": "Anesthesia",
    "critical care ventilation": "Respiratory Care", "respiratory": "Respiratory Care",
    "respiratory sleep all": "Respiratory Care",
    "monitoring solutions": "Monitoring Solutions",
    "anesthesia monitoring": "Monitoring Solutions",
    "monitoring outside anesthesia critical care emergency cardiology neonatology "
    "other care services operating room pacu": "Monitoring Solutions",
    "monitor solutions": "Monitoring Solutions",
    "maternal infant care": "Maternal Infant Care",
    "newborn thermoregulation phototherapy": "Maternal Infant Care",
    "cardiotocographs": "Maternal Infant Care",
    "diagnostic cardiology": "Diagnostic Cardiology",
    "non invasive": "Diagnostic Cardiology", "sub acute": "Diagnostic Cardiology",
    "invasive": "Invasive", "invasive cardiology": "Invasive",
    # keyed by the prefix the row writes, where the same words mean different
    # products in different parts of the catalogue
    "di womens health": "Mammo",        # DI Women's Health is mammography …
    "u/s womens health": "Womens Health",   # … U/S Women's Health is OB/GYN
    "u/s bmd products": "BMH", "u/s bmd": "BMH",
    "vital signs": "Vital Signs", "life support solutions": "Respiratory Care",
    "spare parts": "SERVICE PARTS", "u s spare parts": "SERVICE PARTS",
    "it": "SWIT", "ultrasound it viewpoint": "SWIT", "viewpoint it": "SWIT",
    "software it": "SWIT", "ultrasound other": "Ultrasound Other",
}


def _mods(**extra):
    """Common annex vocabulary plus this country's own wordings."""
    return {**_COMMON_MODALITIES, **extra}


TEMPLATES = {

    # Indonesia — the MYNT / GE purchase order (2-page scanned form).
    "indonesia": Template(
        country="indonesia", doc_type="purchase_order",
        column_map={"line_item": {
            "part_number": ["catalog no", "catalog", "part"],
            "description": ["description"],
            "quantity": ["qty"],
            "unit_price": ["price"],
            "line_total": ["total"],
        }},
        metadata=[
            ("order_number", tbl("ORDER NO")),
            ("parties", roles(issuer=tbl("FROM"), addressee=tbl("ORDER TO"))),
            ("order_date", tbl("DATE")),
            ("payment_terms", rx(r"Payment Terms\s*:\s*([^\-\n]+)")),
            ("delivery_time", rx(r"Delivery(?:\s*Time)?\s*:?\s*(\d{1,2}\s+\w+\s+\d{4})")),
        ],
    ),

    # Russia — the bilingual EN/RU sales contract.
    "russia": Template(
        country="russia", doc_type="sales_contract",
        column_map={"line_item": {
            "part_number": ["cat number", "cat. номер", "кат. номер", "cat"],
            "description": ["description", "описание"],
            "quantity": ["q-ty", "кол-во", "qty"],
        }},
        metadata=[
            ("contract_number", rx(r"SALES CONTRACT\s*No\s*([A-Z0-9\-]+)")),
            ("parties", roles(
                seller=rx(r"BETWEEN:\s*([^,]+?),\s*duly"),
                buyer=rx(r"\band\s+([^\n]+?)\s+duly organized and existing under the laws"),
            )),
            ("contract_date", rx(r"\bDate:\s*([A-Za-z]+ \d{1,2}, \d{4})")),
            ("payment_schedule", rx(r"Payment terms:\s*(.+?)\s*(?:End User|Note:|Начало|$)",
                                    flags=re.IGNORECASE | re.DOTALL)),
            ("delivery_time", rx(r"(within\s+\d+\s+weeks[^\n.]*)")),
        ],
    ),

    # ── dealer annexes (one per country; exact headers, incl. non-English) ────
    "turkey": Template(
        country="turkey", doc_type="dealer_annex",
        column_map={"discount_entry": {
            "modality": ["modality", "modalite"],
            "products": ["products", "ürünler", "urunler"],
            "discount": ["discount rate", "iskonto orani", "price"],
            "sales_target": ["sales target", "service target"],
            "delivery_terms": ["delivery terms", "teslimat"],
        }},
        metadata=[("territory", const("Turkey"))],
        modality_aliases=_mods(servis="SERVICE PARTS", urunler="", ultrasound=""),
        translations={
            # whole-cell Turkish values seen in this annex
            "Servis": "Service",
            "Proje bazında belirlenecektir": "To be determined per project",
            "CIP Ankara veya Istanbul veya Antalya Havalimanı":
                "CIP Ankara / Istanbul / Antalya Airport",
            "EXW Istanbul (veya Ankara) GE Depo": "EXW Istanbul (or Ankara) GE Warehouse",
            # word-level fallbacks for any variant phrasing
            "veya": "or", "Havalimanı": "Airport", "Depo": "Warehouse",
            "belirlenecektir": "to be determined", "Proje bazında": "project-based",
        },
    ),

    # French-language dealer annex (e.g. Assystem / French territories).
    "france": Template(
        country="france", doc_type="dealer_annex",
        column_map={"discount_entry": {
            "modality": ["modalité", "modalite"],
            "products": ["produits"],
            "discount": ["taux de remise", "remise"],
            "sales_target": ["objectif de vente", "objectif"],
            "delivery_terms": ["conditions de livraison", "livraison"],
        }},
        metadata=[("territory", const("France (overseas territories)"))],
        wrapped_rows=True,
        # matched against the TRANSLATED wording the report shows, so most French
        # rows are already covered by the common table
        modality_aliases=_mods(**{
            "tomodensitometrie": "CT", "mammographie numerique": "Mammo",
            "resonance magnetique": "MR", "medecine nucleaire": "Nuclear",
            "chirurgie": "Surgery", "gynecologie": "Womens Health",
            "cardiologie vasculaire": "Cardiovascular",
            "imagerie generale": "General Imaging", "produits bmd": "BMH",
            "vascular": "IGS", "vasculaire": "IGS",
        }),
        translations={
            # products
            "Gamme complète de produits": "Full product range",
            "Gamme complète": "Full range",
            # multi-word phrases (longest first via the substitution order)
            "Mises à jour comprises": "updates included",
            "Ventilation d'Anesthésie": "Anesthesia Ventilation",
            "Ventilation de Réanimation": "Critical Care Ventilation",
            "Monitorage d'Anesthésie": "Anesthesia Monitoring",
            "Monitorage hors Anesthésie Réanimation": "Monitoring outside Anesthesia/Critical Care",
            "Thermorégulation du NN et Photothérapie": "Newborn Thermoregulation & Phototherapy",
            "Bloc opératoire et SSPI": "Operating Room & PACU",
            "Cardiologie Vasculaire": "Vascular Cardiology",
            "Imagerie générale": "General Imaging",
            "Médecine Nucléaire": "Nuclear Medicine",
            "Mammographie numérique": "Digital Mammography",
            "Résonance magnétique": "MRI",
            "Ces objectifs sont communs à": "These targets are common to",
            "Produits BMD": "BMD Products",
            "Fournitures & Accessoires": "Supplies & Accessories",
            "Fournitures et accessoires pour tous les produits":
                "Supplies and accessories for all products",
            "Gamme complète à l'exclusion du": "Full range excluding",
            "Remise appliquée sur le tarif GEHC applicable en cours d'année":
                "Discount applied to the GEHC price list in force during the year",
            "Absorbant CO2": "CO2 absorbent",
            "Outils, matériels et équipements": "Tools, hardware and equipment",
            "Options et mises à jour": "Options and updates",
            "Service Pièces de Rechange": "Spare Parts Service",
            "Pièces de Rechange": "Spare Parts",
            "Pièces de rechange": "Spare parts",
            "pièces de rechange": "spare parts",
            "Autres services de soins": "Other care services",
            "Bloc opératoire": "Operating Room",
            "Non invasif": "Non-invasive",
            # single words
            "Tomodensitométrie": "CT", "Cardiotocographes": "Cardiotocographs",
            "Cardiologie": "Cardiology", "Gynécologie": "Gynecology",
            "Monitorage": "Monitoring", "Chirurgie": "Surgery",
            "Vasculaire": "Vascular", "Réanimation": "Critical Care",
            "Anesthésie": "Anesthesia", "Urgences": "Emergency",
            "Invasif": "Invasive", "Commandes": "Orders", "Ventes": "Sales",
            "annuel": "annual", "minimum": "minimum", "Produits": "Products",
            "Gamme": "Range", "Néonatalogie": "Neonatology", "Autres": "Others",
            "Bloc": "Operating Room", "Brassards": "Cuffs", "sauf": "except",
            "et à": "and to", "et": "and",
        },
    ),

    # Ireland / Northern Ireland — discount matrix + multi-currency price list.
    "ireland": Template(
        country="ireland", doc_type="dealer_annex",
        column_map={
            "discount_entry": {
                "area": ["area"],
                "modality": ["modality"], "products": ["products"],
                "discount": ["discount rate"], "sales_target": ["sales target"],
                "delivery_terms": ["delivery terms"],
            },
            "price_list_item": {
                "part_number": ["hcat", "cat"],
                "description": ["description"],
                "prices": ["transfer price gbp", "transfer price euros",
                           "transfer price", "gbp", "euros"],
            },
        },
        metadata=[("territory", rx(r"(Republic of Ireland[^\n]*)"))],
        modality_aliases=_mods(service="SERVICE PARTS"),
    ),

    # Laos coverage annex (modality / segment / product / territory matrix; no
    # per-modality discount rates — so it maps to coverage_entry, not discounts).
    "laos": Template(
        country="laos", doc_type="dealer_annex",
        column_map={"coverage_entry": {
            "modality": ["modality"],
            "product_segment": ["product segment", "segment"],
            "product_name": ["product name"],
            "territory": ["territory"],
        }},
        metadata=[("agreement_number", tbl("Agreement No")),
                  ("territory", rx(r"(Laos[^\n]*)"))],
        modality_aliases=_mods(**{"life care solutions": "LCS"}),
    ),

    # Romania annex (rasterized OCR; English headers).
    "romania": Template(
        country="romania", doc_type="dealer_annex",
        column_map={"discount_entry": {
            "modality": ["modality"], "products": ["products"],
            "discount": ["discount rate", "discount"],
            "sales_target": ["sales target", "service target", "orders target"],
            "delivery_terms": ["delivery terms"],
        }},
        metadata=[("territory", const("Romania"))],
        modality_aliases=_mods(**{"mi": "Nuclear", "mr": "MR", "x ray": "Xray",
                                  "supplies accessories": ""}),
    ),
}


def get_template(country):
    key = (country or "").strip().lower()
    if key not in TEMPLATES:
        raise KeyError(f"no template for country {country!r}. "
                       f"Known: {sorted(TEMPLATES)}")
    return TEMPLATES[key]
