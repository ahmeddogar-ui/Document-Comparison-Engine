"""The HTTP front end.

A second presentation layer alongside `cli/`, and just as thin: it parses
requests instead of arguments and returns JSON instead of printing, and like
`cli/` it decides nothing about a document. Every decision still belongs to
`pipeline.stages`. Delete this package and the pipeline still works.

    app       the Flask application factory — create_app()
    routes    the URLs, and nothing else
    jobs      one submitted document, its progress and how it ended
    runner    the stage sequence a job runs, reported step by step
    results   the report, in the shape the results screen renders

Processing takes seconds to minutes, so POST /api/process starts a job and
returns immediately; the front end polls GET /api/jobs/<id> to render the same
step-by-step log that `cli/demo.py` prints to a terminal.

    py -m pipeline.api.app        # http://127.0.0.1:5000
"""
