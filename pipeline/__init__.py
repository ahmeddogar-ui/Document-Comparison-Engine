"""GE document extraction, matching and reporting pipeline.

The whole application is a chain of independent stages. Each stage has one public
entry function, and they are all collected in `pipeline.stages`:

    from pipeline import stages

    envelope = stages.run_extraction(pdf, country)          # -> envelope dict
    report   = stages.run_matching(envelope, quotation)     # -> reconcile report
    path     = stages.run_report_generation(envelope, out, report)

Nothing here imports a web framework, a database or a network client beyond the
Azure Document Intelligence call in `pipeline.ingestion`.
"""
