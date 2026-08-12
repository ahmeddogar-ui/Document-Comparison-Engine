"""The words every check answers in.

Three reviewer buckets, per the "what matches / what clearly doesn't / what is
uncertain" requirement, and the four answers an individual check can give.
"""

# per-line verdicts
MATCH, MISMATCH, UNCERTAIN = "match", "mismatch", "uncertain"

# per-check answers
YES, NO, REVIEW, INCLUDED = "YES", "NO", "REVIEW", "INCLUDED"
