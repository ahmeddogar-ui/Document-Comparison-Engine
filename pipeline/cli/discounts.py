"""CLI: compare a quotation's discounts against a dealer annex's entitlements.

    py -m pipeline.cli.discounts <annex_envelope.json> <quotation.csv> [--out report.json]
"""
import sys
import json
import argparse

from pipeline import stages


def main(argv=None):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    p = argparse.ArgumentParser()
    p.add_argument("envelope")
    p.add_argument("csv")
    p.add_argument("--out")
    args = p.parse_args(argv)

    with open(args.envelope, encoding="utf-8") as f:
        env = json.load(f)
    if env.get("doc_type") != "dealer_annex":
        print(f"warning: envelope doc_type is {env.get('doc_type')!r}, expected dealer_annex",
              file=sys.stderr)
    report = stages.run_matching(env, args.csv)

    out = args.out or "discount_report.json"
    with open(out, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)

    print(f"territory: {report['territory']}")
    print(f"lines checked: {report['lines']}  ok: {report['ok_lines']}  "
          f"over-entitled: {len(report['over_entitlements'])}")
    for oe in report["over_entitlements"]:
        print(f"  OVER  {oe['part_number']}  {oe['csv_modality']}: "
              f"quoted {oe['quoted_discount_pct']}% > entitled {oe['entitled_discount_pct']}%")
    if report["unmapped_modalities"]:
        print(f"  [warn] unmapped CSV modalities: {report['unmapped_modalities']}")
    if report["unknown_modalities"]:
        print(f"  [warn] modalities absent from annex: {report['unknown_modalities']}")
    print(f"wrote {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
