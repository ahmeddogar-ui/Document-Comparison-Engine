"""Locale-aware money parsing.

parse_amount(s) -> (value: float, iso_currency: str|None) | None

Returns None (never a wrong number) on unparseable input. Callers MUST record a
diagnostic when None is returned. See OPUS_BRIEF.md step 4 / AUDIT_REPORT §3-G.
"""
import re

# Unambiguous currency words only. "долларов"/"dollars" are context-free
# ambiguous (US/CA/AU/...), so we map only where the corpus makes it unambiguous:
# these documents' "US dollars / долларов США" always means USD. We deliberately
# do NOT map bare "dollars" without a "US"/"США" qualifier.
_SYMBOL_CCY = {"$": "USD", "€": "EUR", "£": "GBP"}

# word -> ISO, tried as whole-word (case-insensitive) matches
_WORD_CCY = [
    (r"\bUS\s*dollars?\b", "USD"),
    (r"\bU\.?S\.?\s*\$", "USD"),
    (r"\bUSD\b", "USD"),
    (r"\bдолларов\s+США\b", "USD"),
    (r"\bдолл\.?\s*США\b", "USD"),
    (r"\bEUR\b", "EUR"),
    (r"\beuros?\b", "EUR"),
    (r"\bевро\b", "EUR"),
    (r"\bGBP\b", "GBP"),
    (r"\bpounds?\s+sterling\b", "GBP"),
    (r"\bIDR\b", "IDR"),
    (r"\brupiah\b", "IDR"),
    (r"\bRp\b", "IDR"),
]

# ISO 4217 codes we recognise generically (kept small; extend as corpus grows).
# A bare 3-letter code appearing as its own token is treated as a currency.
_ISO_CODES = {
    "USD", "EUR", "GBP", "IDR", "RUB", "JPY", "CNY", "CHF", "AUD",
    "CAD", "SGD", "INR", "TRY", "SEK", "NOK", "DKK", "PLN",
}


def _detect_currency(s):
    for sym, iso in _SYMBOL_CCY.items():
        if sym in s:
            return iso
    for pat, iso in _WORD_CCY:
        if re.search(pat, s, re.IGNORECASE):
            return iso
    for tok in re.findall(r"[A-Za-z]{3}", s):
        up = tok.upper()
        if up in _ISO_CODES:
            return up
    return None


def _parse_number(s):
    """Extract a single numeric value from a messy string, or None.

    Strategy: keep only digits, '.', ',', spaces; drop spaces (thousands);
    the last '.' or ',' that is followed by exactly 1-2 digits at end-of-string
    is the decimal separator, every other separator is a thousands grouping.
    """
    # Keep only digit-grouping-relevant characters.
    cleaned = re.sub(r"[^\d.,\s]", "", s)
    # Drop spaces (used as thousands separators, e.g. "1 546 424").
    cleaned = re.sub(r"\s+", "", cleaned)
    if not re.search(r"\d", cleaned):
        return None

    # Find a trailing decimal separator: a '.' or ',' followed by exactly 1-2
    # digits at the very end of the string.
    dec_match = re.search(r"[.,](\d{1,2})$", cleaned)
    if dec_match:
        dec_sep = cleaned[dec_match.start()]
        int_part = cleaned[: dec_match.start()]
        frac_part = dec_match.group(1)
        # Everything except the decimal separator is a thousands grouping.
        int_digits = re.sub(r"[.,]", "", int_part)
        if not int_digits:
            int_digits = "0"
        if not int_digits.isdigit():
            return None
        try:
            return float(f"{int_digits}.{frac_part}")
        except ValueError:
            return None

    # No decimal separator -> all '.'/',' are thousands groupings.
    digits = re.sub(r"[.,]", "", cleaned)
    if not digits.isdigit():
        return None
    try:
        return float(digits)
    except ValueError:
        return None


def parse_amount(s):
    """Parse a money string into (value, iso_currency|None), or None."""
    if s is None:
        return None
    s = str(s).strip()
    if not s:
        return None
    # Guard against obvious non-values.
    if re.fullmatch(r"[-–—]+", s):
        return None
    currency = _detect_currency(s)
    # A cell may hold narrative text with more than one amount (e.g. a French
    # sales target "4.500.000€ ... minimum 1.000.000€"). Parse the FIRST numeric
    # run rather than mashing every digit into one giant number.
    value = None
    mult = 1
    for m in re.finditer(r"\d[\d.,\s]*", s):
        v = _parse_number(m.group())
        if v is None:
            continue
        value = v
        mult = _multiplier(s, m.end())
        break
    if value is None:
        return None
    return (value * mult, currency)


def _multiplier(s, pos):
    """Thousands/millions suffix right after the number (300k€ -> x1000, 5M€ ->
    x1e6). Guarded so a currency code like 'MYR'/'KRW' is NOT read as a multiplier:
    the k/K/m/M must be end-of-string or followed by a non-letter / currency sign."""
    after = s[pos:pos + 2]
    c0, c1 = after[:1], after[1:2]
    ok_next = (c1 == "" or not c1.isalpha() or c1 in "€£$")
    if c0 in ("k", "K") and ok_next:
        return 1000
    if c0 in ("m", "M") and ok_next:
        return 1_000_000
    return 1
