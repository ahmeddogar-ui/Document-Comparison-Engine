"""Placing an annex's modality wording in the GE master's own taxonomy.

Exact-or-alias, with NO similarity fallback anywhere: these terms are two or three
words long, and fuzzy matching on them is worse than useless (it read
"Cardio-Vascular Ultrasound" as Point of Care). A wording the table cannot place
belongs in the country's alias list, decided once by a human, not guessed per run.
"""
import collections
import re

from pipeline.matching.verdicts import YES

# Segment prefixes an annex hangs in front of the modality it actually means:
# "LCS - MS : Anesthesia Monitoring" is a Monitoring Solutions row.
# Only PORTFOLIO prefixes belong here. The segment ones (ANES, RESP, MS, MIC,
# CARDIO) are already handled by taking the text after the last colon, and listing
# them here does harm: "cardio" would eat the front of "Cardio-Vascular Ultrasound".
_MOD_PREFIX = re.compile(
    r"^(u/s|us|di|lcs|pcs|hcd|imaging|service|solutions)\b[\s\-–—:]*",
    re.IGNORECASE)


def norm_modality(s):
    """Reduce an annex's modality wording to its comparable core."""
    s = re.sub(r":(?:un)?selected:", " ", str(s or ""))
    s = re.sub(r"\(.*?\)", " ", s)                  # drop "(WHS)", "(CVUS)" …
    s = re.sub(r"(?<=[A-Za-z]{3})\d\s*$", "", s.strip())   # footnote marker
    if ":" in s:
        s = s.rsplit(":", 1)[1]                     # keep the leaf, "… MS : X" -> X
    for _ in range(3):                              # "U/S- IT", "LCS - CARDIO -"
        s2 = _MOD_PREFIX.sub("", s.strip())
        if s2 == s.strip():
            break
        s = s2
    s = re.sub(r"['’`]", "", s.lower())      # Women's -> womens, not "women s"
    s = re.sub(r"[^a-z0-9 ]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


PORTFOLIO_BY_PREFIX = {"u/s": "Ultrasound", "us": "Ultrasound",
                       "ultrasound": "Ultrasound", "di": "Imaging",
                       "imaging": "Imaging", "lcs": "LCS", "pcs": "LCS"}


def modality_prefix(name):
    """The portfolio an annex row claims by the prefix it writes: "DI- Women's
    Health" claims Imaging, "U/S Women's Health" claims Ultrasound. They are
    DIFFERENT products, so the prefix is a constraint, never noise to discard."""
    m = re.match(r"\s*(u\s*/\s*s|us|di|lcs|pcs|hcd|imaging|ultrasound)\b",
                 str(name or ""), re.IGNORECASE)
    if not m:
        return None, None
    token = re.sub(r"\s+", "", m.group(1)).lower()
    token = "u/s" if token in ("u/s", "us") else token
    return token, PORTFOLIO_BY_PREFIX.get(token)


def modality_vocabulary(master):
    """{normalised term: {portfolio: display term}} from the master's own taxonomy.

    Keyed BY PORTFOLIO because one word means different products in different
    parts of the catalogue. Tier 3 P&L is the clean 28-value list; the Modality
    column adds its own spellings (CVUS, DCAR, Point-of-care) as further ways in.
    Where several families share a spelling, the most frequent Tier 3 wins — taking
    whichever row happened to come last filed "Anesthesia" under SERVICE PARTS."""
    tier3s = collections.defaultdict(set)     # (key, portfolio) -> {tier 3 …}
    written = {}                              # key -> the master's own spelling
    for e in (master or {}).get("by_id", {}).values():
        tier3, portfolio = e.get("tier3") or "", e.get("tier1") or ""
        if not portfolio or portfolio.lower() == "not applicable":
            continue          # a real family filed under no modality — not a term
        # the portfolio name is itself a term an annex may use ("Ultrasound (ULS)")
        for term, t3 in ((e.get("modality"), tier3), (tier3, tier3),
                         (portfolio, "")):
            if not term or term.lower() == "not applicable":
                continue
            key = norm_modality(term)
            if not key:
                continue
            written.setdefault(key, term.strip())
            if t3 and t3.lower() != "not applicable":
                tier3s[(key, portfolio)].add(t3)
            else:
                tier3s.setdefault((key, portfolio), set())
    vocab = collections.defaultdict(dict)
    for (key, portfolio), t3 in tier3s.items():
        # one Tier 3 for this wording -> answer with it; several -> the wording is
        # broader than a modality ("Ultrasound"), so answer with the master's own
        # word instead of arbitrarily picking one of the Tier 3s under it
        vocab[key][portfolio] = t3.pop() if len(t3) == 1 else written[key]
    return dict(vocab)


def match_modality(name, vocab, aliases=None, claimed=None):
    """Return (master term, portfolio, verdict).

    verdict YES   the annex names a modality the master lists
            None  no counterpart; the row names something that is not a modality
                  at all ("Supplies & Accessories", "Pre-Owned Equipment", a
                  service line), which is not an error and is never a failure.

    Deliberately exact-or-alias, with NO similarity fallback. These terms are two
    or three words long, so fuzzy matching is worse than useless on them: it read
    "Cardio-Vascular Ultrasound" as Point of Care and "Surgical Visualization and
    Guidance" as Point of Care. A wording the table cannot place belongs in the
    country's alias list, decided once by a human, not guessed per run.

    The row's own prefix constrains the answer: "DI- Women's Health" may only match
    inside Imaging, so it will NOT silently take the Ultrasound term of the same
    name. When the wording exists only in a portfolio the row does not claim, the
    row is left unmapped for a human to settle with an alias — which may be keyed
    per portfolio ("di womens health") to say what that one means."""
    key = norm_modality(name)
    if not key:
        return None, None, None
    token, from_prefix = modality_prefix(name)
    claimed = claimed or from_prefix      # a caller may know it from another column
    aliases = aliases or {}

    def _resolve(by_portfolio, fallback=None):
        """Answer inside the portfolio the row claims. With no claim, answer only
        if the wording means one thing across the whole catalogue — picking one of
        several arbitrarily is how "Point of Care" became Monitoring Solutions."""
        if claimed and claimed in by_portfolio:
            return by_portfolio[claimed], claimed, YES
        if not claimed and len(by_portfolio) == 1:
            portfolio, display = next(iter(by_portfolio.items()))
            return display, portfolio, YES
        return (fallback, None, YES) if fallback else (None, None, None)

    # an alias is a human decision, so it wins outright — most specific first
    for cand in ([f"{token} {key}"] if token else []) + [key, str(name).strip()]:
        if cand in aliases:
            alias = aliases[cand]
            if not alias:
                return None, None, None            # explicitly "not a modality"
            return _resolve(vocab.get(norm_modality(alias)) or {}, fallback=alias)

    return _resolve(vocab.get(key) or {})
