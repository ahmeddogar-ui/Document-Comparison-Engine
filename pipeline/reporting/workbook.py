"""Generate the color-coded Excel report for one document.

    write_workbook(env, out_path, report=None, has_master=False, master=None)

An annex gets ONE sheet — its own table, its price list, and any table of its own.
A purchase order or sales contract gets the Reconciliation sheet first (it is the
point of the report) and then Records.

Colors: green = trustworthy, yellow = review (uncertain / moderate confidence),
red = clear discrepancy / low confidence.
"""
from openpyxl import Workbook

from pipeline.matching.quotation import line_item_groups
from pipeline.reporting.annex_sheet import _sheet_annex
from pipeline.reporting.reconciliation_sheet import _sheet_reconcile
from pipeline.reporting.records_sheet import _sheet_records
# Re-exported for the deprecated flat `reports` module, which the golden tests
# still import: reports.YELLOW, reports.NOT_FOUND, reports.NOT_CHECKED,
# reports._clean_ocr and reports._env_groups.
from pipeline.reporting.styles import NOT_CHECKED, NOT_FOUND, YELLOW  # noqa: F401
from pipeline.reporting.text import _clean_ocr  # noqa: F401

_env_groups = line_item_groups


def write_workbook(env, out_path, report=None, has_master=False, master=None):
    wb = Workbook()
    wb.remove(wb.active)  # drop the default sheet; we control order
    if env.get("doc_type") == "dealer_annex":
        # one sheet: the annex's own table, then any others
        _sheet_annex(wb, env, master)
    else:
        if report is not None:
            _sheet_reconcile(wb, report, has_master)  # reconciliation first — it's the point
        _sheet_records(wb, env)
    if not wb.sheetnames:                            # never save an empty workbook
        _sheet_records(wb, env)
    wb.save(out_path)
