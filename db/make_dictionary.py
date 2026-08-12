"""Build the Excel data dictionary for db/schema.sql.

    py db/make_dictionary.py

Every column is traced back to the report column it came from, so a reader can
check the schema against a generated Excel. Regenerate after any schema change.
"""
import pathlib

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

OUT = pathlib.Path(__file__).resolve().parent / "schema_dictionary.xlsx"

HEAD = PatternFill("solid", fgColor="305496")
HEAD_FONT = Font(bold=True, color="FFFFFF")
BAND = PatternFill("solid", fgColor="D9E1F2")      # marks a table's first row

TABLES = [
    ("document", "One processed PDF", "one file", "The report's header block"),
    ("document_line", "Every row of the report", "one line of the report",
     "The main table on each report sheet"),
    ("document_total", "The prices a document states", "one stated price",
     "The TOTAL / PRICE CHECK block(s)"),
]

# table, column, type, required, key, report column, description
COLUMNS = [
    # ── document ─────────────────────────────────────────────────────────────
    ("document", "id", "INT UNSIGNED", "Yes", "PK", "", "Unique key"),
    ("document", "doc_type", "VARCHAR(20)", "Yes", "CHECK", "",
     "purchase_order, sales_contract or dealer_annex"),
    ("document", "country", "VARCHAR(32)", "Yes", "", "",
     "Which extraction template was applied"),
    ("document", "filename", "VARCHAR(255)", "Yes", "", "", "Original file name"),
    ("document", "file_hash", "CHAR(64)", "Yes", "UNIQUE", "",
     "SHA-256 fingerprint of the file. Stops the same file being loaded twice"),
    ("document", "document_number", "VARCHAR(64)", "No", "", "Summary",
     "Order number, contract number or agreement number"),
    ("document", "document_date", "DATE", "No", "", "Summary",
     "Date printed on the document"),
    ("document", "currency", "CHAR(3)", "No", "", "", "Currency the document uses"),
    ("document", "page_count", "SMALLINT UNSIGNED", "No", "", "", "Pages in the PDF"),
    ("document", "quote_number", "VARCHAR(64)", "No", "", "",
     "The quotation this document was checked against. Empty for annexes"),
    ("document", "extracted_at", "DATETIME", "Yes", "", "", "When it was processed"),

    # ── document_line: as printed ────────────────────────────────────────────
    ("document_line", "id", "INT UNSIGNED", "Yes", "PK", "", "Unique key"),
    ("document_line", "document_id", "INT UNSIGNED", "Yes", "FK -> document.id", "",
     "The document this row was read from"),
    ("document_line", "line_no", "SMALLINT UNSIGNED", "Yes", "UNIQUE with document_id",
     "", "Position in the document"),
    ("document_line", "row_kind", "VARCHAR(16)", "Yes", "CHECK", "Which table",
     "Which of the five report shapes this row is: order_line, annex_term, "
     "coverage, price_list or service. Tells you which columns to expect"),
    ("document_line", "group_label", "VARCHAR(64)", "No", "", "Section band",
     "Section within the report, e.g. Specification 1"),
    ("document_line", "page", "SMALLINT UNSIGNED", "No", "", "",
     "Page of the PDF it was read from"),
    ("document_line", "part_number", "VARCHAR(64)", "No", "INDEX", "Doc Part# / Part #",
     "Part number as printed. Empty on annex term rows"),
    ("document_line", "description", "VARCHAR(512)", "No", "", "Description",
     "Item description"),
    ("document_line", "quantity", "VARCHAR(32)", "No", "", "Qty",
     "Quantity as printed. Held as text because OCR returns 'i' for 1 often "
     "enough to matter"),
    ("document_line", "unit_price", "DECIMAL(18,4)", "No", "", "Price",
     "Price per unit. Where several currencies are printed, the first column"),
    ("document_line", "line_total", "DECIMAL(18,4)", "No", "", "Total / PDF price",
     "Total for the line"),
    ("document_line", "currency", "CHAR(3)", "No", "", "", "Currency of both amounts"),
    ("document_line", "ocr_confidence", "DECIMAL(5,4)", "No", "", "OCR conf",
     "Lowest OCR confidence on this row, 0 to 1"),

    # ── document_line: annex ─────────────────────────────────────────────────
    ("document_line", "area", "VARCHAR(255)", "No", "", "Area",
     "Territory the annex row applies to"),
    ("document_line", "modality", "VARCHAR(255)", "No", "", "Modality",
     "Modality as the annex words it"),
    ("document_line", "products", "VARCHAR(1024)", "No", "", "Products",
     "Products the row covers"),
    ("document_line", "discount", "VARCHAR(255)", "No", "", "Discount",
     "Discount as shown, e.g. 45% / 20% for VScan"),
    ("document_line", "sales_target", "VARCHAR(255)", "No", "", "Sales Target",
     "Sales target as shown"),
    ("document_line", "delivery_terms", "VARCHAR(64)", "No", "", "Delivery Terms",
     "Incoterm on the row, e.g. FCA, DDP, EXW"),
    ("document_line", "extra_fields", "JSON", "No", "",
     "Sales Target 2023/24/25, Segment, Territory, Remarks, warranty columns",
     "Anything the row prints that has no column of its own, keyed by its report "
     "heading. Sales targets live here because their number and names vary by "
     "country: Romania prints three, Turkey one, the UK annex none"),

    # ── document_line: vs the quotation ──────────────────────────────────────
    ("document_line", "match_status", "VARCHAR(16)", "Yes", "CHECK", "Status",
     "match, mismatch, uncertain or not_checked"),
    ("document_line", "quote_part_number", "VARCHAR(64)", "No", "", "Quote Part#",
     "Part number on the matched quotation line. Empty shows as NOT FOUND"),
    ("document_line", "desc_match_pct", "SMALLINT UNSIGNED", "No", "", "Desc % match",
     "How closely the descriptions agree, 0 to 100"),
    ("document_line", "quote_price", "DECIMAL(18,4)", "No", "", "Quote price",
     "The figure the quotation gives for this line"),
    ("document_line", "price_check", "VARCHAR(16)", "No", "CHECK", "Price matches?",
     "yes, no, included or not_checked"),

    # ── document_line: vs the GE master ──────────────────────────────────────
    ("document_line", "ge_term", "VARCHAR(128)", "No", "", "GE Product / GE Modality",
     "The GE catalogue's own term for what this row names"),
    ("document_line", "ge_department", "VARCHAR(64)", "No", "", "GE Department",
     "The department the catalogue files it under"),
    ("document_line", "ge_found", "VARCHAR(8)", "No", "CHECK",
     "Product matches? / Modality Found?", "yes, no or review"),
    ("document_line", "ge_department_ok", "VARCHAR(8)", "No", "CHECK",
     "Department matches?", "yes or no"),

    # ── document_total ───────────────────────────────────────────────────────
    ("document_total", "id", "INT UNSIGNED", "Yes", "PK", "", "Unique key"),
    ("document_total", "document_id", "INT UNSIGNED", "Yes", "FK -> document.id", "",
     "The document that states this price"),
    ("document_total", "label", "VARCHAR(64)", "Yes", "UNIQUE with document_id",
     "Block heading", "Which price this is, e.g. Order total or Specification 1"),
    ("document_total", "currency", "CHAR(3)", "No", "", "", "Currency of the amounts"),
    ("document_total", "stated_amount", "DECIMAL(18,4)", "Yes", "",
     "Document total / price", "What the document says"),
    ("document_total", "expected_amount", "DECIMAL(18,4)", "No", "",
     "Quotation bundle total",
     "What it should be. Empty when there is nothing to compare against"),
    ("document_total", "status", "VARCHAR(16)", "Yes", "CHECK", "Result",
     "pass, fail or not_checked"),
]

RELATIONSHIPS = [
    ("document_line.document_id", "document.id", "many to one",
     "One document has many lines", "Deleting a document deletes its lines"),
    ("document_total.document_id", "document.id", "many to one",
     "One document states one or more prices",
     "Deleting a document deletes its prices"),
]

VALUES = [
    ("document", "doc_type", "purchase_order", "A customer purchase order"),
    ("document", "doc_type", "sales_contract", "A sales contract"),
    ("document", "doc_type", "dealer_annex", "A dealer annex (no quotation to check)"),
    ("document_line", "match_status", "match", "Matched the quotation cleanly"),
    ("document_line", "match_status", "mismatch",
     "A concrete conflict: absent from the quote, or quantity or price differs"),
    ("document_line", "match_status", "uncertain",
     "Matched, but needs a human eye: fuzzy match, low OCR confidence, weak "
     "description agreement"),
    ("document_line", "match_status", "not_checked",
     "No quotation applies, e.g. every annex row"),
    ("document_line", "price_check", "yes", "The document's price agrees"),
    ("document_line", "price_check", "no", "The document's price does not agree"),
    ("document_line", "price_check", "included",
     "No separate price: the cost sits inside a bundle priced on another row"),
    ("document_line", "price_check", "not_checked", "No quotation line to compare with"),
    ("document_line", "ge_found", "yes", "Found in the GE catalogue"),
    ("document_line", "ge_found", "review", "Matched by name, not exactly"),
    ("document_line", "ge_found", "no",
     "Not in the catalogue. Often correct: a service line or a commercial "
     "category is not a product"),
    ("document_line", "ge_department_ok", "yes",
     "The quotation's department agrees with the catalogue"),
    ("document_line", "ge_department_ok", "no", "They disagree"),
    ("document_total", "status", "pass", "Stated amount equals the expected amount"),
    ("document_total", "status", "fail", "Stated amount differs from expected"),
    ("document_total", "status", "not_checked", "Nothing to compare against"),
]

NOT_STORED = [
    ("Summary counts", "18 MATCH / 0 MISMATCH / 10 UNCERTAIN",
     "COUNT of document_line grouped by match_status"),
    ("Difference", "The price check's Difference row",
     "stated_amount - expected_amount"),
    ("The quotation itself", "Quote Part# and Quote price are kept on the line",
     "Only what the report shows. If the full quote is needed as data it becomes "
     "two more tables, not a change to these"),
    ("Modality portfolio", "Ultrasound / Imaging / LCS",
     "Derivable from ge_term via the catalogue"),
]


def _sheet(wb, title, headers, rows, widths, wrap_cols=(), band_on=None):
    ws = wb.create_sheet(title)
    for c, h in enumerate(headers, 1):
        cell = ws.cell(row=1, column=c, value=h)
        cell.fill = HEAD
        cell.font = HEAD_FONT
        cell.alignment = Alignment(vertical="center", wrap_text=True)
    previous = None
    for r, values in enumerate(rows, 2):
        new_group = band_on is not None and values[band_on] != previous
        for c, v in enumerate(values, 1):
            cell = ws.cell(row=r, column=c, value=v)
            cell.alignment = Alignment(vertical="top", wrap_text=c in wrap_cols)
            if new_group:
                cell.fill = BAND
                cell.font = Font(bold=(c == 1))
        if band_on is not None:
            previous = values[band_on]
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:{get_column_letter(len(headers))}{len(rows) + 1}"
    return ws


def main():
    wb = Workbook()
    wb.remove(wb.active)

    _sheet(wb, "Tables",
           ["Table", "What it holds", "One row is", "Where it comes from"],
           TABLES, [20, 40, 30, 40], wrap_cols=(2, 3, 4))

    _sheet(wb, "Columns",
           ["Table", "Column", "Type", "Required", "Key", "Report column",
            "Description"],
           COLUMNS, [18, 24, 20, 10, 24, 30, 62], wrap_cols=(5, 6, 7), band_on=0)

    _sheet(wb, "Relationships",
           ["From", "To", "Cardinality", "Meaning", "On delete"],
           RELATIONSHIPS, [34, 24, 14, 46, 44], wrap_cols=(4, 5))

    _sheet(wb, "Allowed values",
           ["Table", "Column", "Value", "Meaning"],
           VALUES, [18, 20, 16, 66], wrap_cols=(4,), band_on=1)

    _sheet(wb, "Not stored",
           ["Item", "Where you see it", "Worked out instead by"],
           NOT_STORED, [24, 44, 62], wrap_cols=(2, 3))

    wb.save(OUT)
    print(f"wrote {OUT}")
    print(f"  {len(TABLES)} tables · {len(COLUMNS)} columns · "
          f"{len(RELATIONSHIPS)} relationships · {len(VALUES)} allowed values")


if __name__ == "__main__":
    main()
