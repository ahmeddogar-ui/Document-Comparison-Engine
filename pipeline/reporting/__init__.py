"""Stage 7 — the Excel workbook a human reads.

    styles                fills, fonts, bands, headers, widths, row heights
    text                  OCR cleaning, translation, value formatting
    records_sheet         the Records sheet
    annex_sheet           the annex's own sheet
    extra_tables          tables with their own unique columns
    reconciliation_sheet  the MATCH / MISMATCH / UNCERTAIN sheet
    workbook              write_workbook() — the one entry point

Colors: green = trustworthy, yellow = review (uncertain / moderate confidence),
red = clear discrepancy / low confidence.
"""
