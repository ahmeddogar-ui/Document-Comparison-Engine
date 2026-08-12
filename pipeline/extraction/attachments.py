"""Stage 10 — the labelled amounts that belong to a group or to the document.

A specification price, a subtotal, VAT, a contract total: each is a number sitting
beside a label somewhere in the text rather than inside a table column. Every
attachment declared by the DocSpec is looked up by its own regex, scoped to a
group's character range where the spec says so, and each matched line is claimed
so two attachments never report the same figure.
"""
import re

from pipeline.extraction.layout import content_lines
from pipeline.shared.money import parse_amount


def resolve_attachments(layout, tables, spec, groups, diagnostics):
    lines = content_lines(layout)  # (offset, text, page)
    # Reconstructed table rows are more reliable label:value pairs than free page
    # text, so they come first (they win the dedupe-by-amount and get claimed).
    table_lines = []
    for t in tables:
        for row, off, pg in zip(t.rows, t.row_offsets, t.row_pages):
            # Dedupe identical cells: a columnSpan-filled row (e.g. a spec-price
            # banner repeated across every column) must not repeat its amount.
            seen = []
            for v in row:
                s = str(v).strip()
                if s and s not in seen:
                    seen.append(s)
            table_lines.append((off, " ".join(seen), pg))
    all_lines = table_lines + lines

    claimed = set()
    doc_attach = {}
    # process in spec order so specific labels claim their line first
    for att in spec.attachments:
        rx = re.compile(att.regex, re.IGNORECASE)
        if att.scope == "group":
            for g in groups:
                off_lo, off_hi = g.get("_offset_range", (None, None))
                cands = _candidates(all_lines, rx, claimed, off_lo, off_hi)
                val = _pick(cands, att)
                if val is not None:
                    g["attachments"][att.name] = val
                    claimed.add(val["_lineid"])
                else:
                    diagnostics["degraded"].append(
                        f"attachment {att.name} not found for group {g['group_id']}")
        else:
            cands = _candidates(all_lines, rx, claimed, None, None)
            val = _pick(cands, att)
            if val is not None:
                doc_attach[att.name] = val
                claimed.add(val["_lineid"])
            else:
                diagnostics["degraded"].append(f"attachment {att.name} not found")
    # strip internal ids
    for g in groups:
        for v in g["attachments"].values():
            v.pop("_lineid", None)
    for v in doc_attach.values():
        v.pop("_lineid", None)
    return doc_attach


def _candidates(all_lines, rx, claimed, off_lo, off_hi):
    out = []
    for i, (off, text, pg) in enumerate(all_lines):
        if i in claimed:
            continue
        if not rx.search(text):
            continue
        # Scope by character offset (groups are offset-delimited, so this cleanly
        # separates two specifications that share a page).
        if off_lo is not None and off is not None and not (off_lo <= off < off_hi):
            continue
        # amount on this line, or on the next 2 lines
        amt = parse_amount(text)
        src = text
        if amt is None:
            for j in range(i + 1, min(i + 3, len(all_lines))):
                a2 = parse_amount(all_lines[j][1])
                if a2 is not None:
                    amt, src = a2, all_lines[j][1]
                    break
        if amt is None:
            continue
        out.append({"amount": amt[0], "currency": amt[1], "page": pg,
                    "raw": src.strip()[:120], "_lineid": i})
    # dedupe by (amount)
    seen, uniq = set(), []
    for c in out:
        if c["amount"] in seen:
            continue
        seen.add(c["amount"])
        uniq.append(c)
    return uniq


def _pick(cands, att):
    if not cands:
        return None
    if len(cands) == 1:
        return cands[0]
    # A genuine monetary attachment almost always carries a currency; definitional
    # clause references ("1.3. Contract Price means ...") do not. Prefer the
    # currency-bearing subset, then for a "total" take the largest, else the first.
    priced = [c for c in cands if c.get("currency")]
    pool = priced if priced else cands
    if len(pool) == 1:
        return pool[0]
    if "total" in att.name:
        return max(pool, key=lambda c: c["amount"])
    return pool[0]
