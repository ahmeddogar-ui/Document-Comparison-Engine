"""Stage 5 — the document against the quotation, and both against the master.

    verdicts    the vocabulary every check answers in
    normalize   part numbers, quantities and CSV numbers
    quotation   loading a quotation CSV / adapting an envelope
    master      the SFDC product master (family grain, never part grain)
    modality    the master's modality taxonomy
    lines       three-tier line matching and the per-line verdict
    checks      price and master-data checks, and the re-verdict they trigger
    reconcile   reconcile() — the one entry point that runs all of it
"""
