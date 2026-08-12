"""Stage 9 — splitting records into the document's own sections.

A sales contract prices each specification separately, so its records must be
grouped by the specification heading they sit under. Grouping is by character
offset into the layout content, which survives the table merges done in stage 5.
Documents whose spec declares no grouping get a single "all" group.
"""
import re


def apply_grouping(records, layout, spec):
    if spec.grouping is None:
        return [{"group_id": "all", "attachments": {}, "records": records,
                 "_page_range": _page_range(records), "_offset_range": (None, None)}]

    content = layout.get("content", "")
    heads = []
    for m in re.finditer(spec.grouping.heading_regex, content):
        heads.append((m.start(), m.group()))
    heads = _dedupe_headings(heads)
    if not heads:
        return [{"group_id": "all", "attachments": {}, "records": records,
                 "_page_range": _page_range(records), "_offset_range": (None, None)}]

    groups = []
    assigned = set()
    for i, (off, label) in enumerate(heads):
        nxt = heads[i + 1][0] if i + 1 < len(heads) else float("inf")
        grp_records = [r for r in records
                       if r.get("_offset") is not None and off <= r["_offset"] < nxt]
        if not grp_records:
            continue
        assigned.update(id(r) for r in grp_records)
        groups.append({"group_id": _group_id(label, i), "attachments": {},
                       "records": grp_records, "_page_range": _page_range(grp_records),
                       "_offset_range": (off, nxt)})
    # records before the first heading
    pre = [r for r in records if r.get("_offset") is not None and r["_offset"] < heads[0][0]]
    if pre:
        assigned.update(id(r) for r in pre)
        groups.insert(0, {"group_id": "preamble", "attachments": {},
                          "records": pre, "_page_range": _page_range(pre),
                          "_offset_range": (0, heads[0][0])})
    # Safety net: a record with a null/out-of-range offset must never be silently
    # dropped — attach it to the last group (or an "other" group).
    leftover = [r for r in records if id(r) not in assigned]
    if leftover:
        if groups:
            groups[-1]["records"].extend(leftover)
        else:
            groups.append({"group_id": "all", "attachments": {}, "records": leftover,
                           "_page_range": _page_range(leftover), "_offset_range": (None, None)})
    return groups or [{"group_id": "all", "attachments": {}, "records": records,
                       "_page_range": _page_range(records), "_offset_range": (None, None)}]


def _dedupe_headings(heads):
    heads = sorted(heads)
    out = []
    for off, label in heads:
        num = _heading_num(label)
        if out and abs(off - out[-1][0]) < 80 and _heading_num(out[-1][1]) == num:
            continue
        out.append((off, label))
    return out


def _heading_num(label):
    m = re.search(r"\d+", label)
    return m.group() if m else label


def _group_id(label, i):
    num = re.search(r"\d+", label)
    base = re.sub(r"[№\d\s/].*$", "", label).strip() or "Group"
    if num:
        return f"Specification {num.group()}" if "spec" in label.lower() or "спец" in label.lower() else f"{base} {num.group()}"
    return f"{label.strip()}"


def _page_range(records):
    pages = [r.get("_page") for r in records if r.get("_page")]
    return (min(pages), max(pages)) if pages else (None, None)
