"""The Flask application factory.

Deliberately small: it wires the blueprint on, caps the upload size, and makes
sure an error comes back as JSON rather than an HTML page. Everything a request
does is in routes.py.

    py -m pipeline.api.app                       # http://127.0.0.1:5000
    py -m flask --app pipeline.api.app run       # …or the flask command

Threading matters here. A run happens on its own thread while the page polls for
its progress, so the server must be able to answer a second request while the
first job is still working — which is what `threaded=True` below is for.
"""
import logging

from flask import Flask, jsonify, request, send_from_directory
from werkzeug.exceptions import HTTPException

from pipeline import config
from pipeline.api.routes import api

# A throwaway page for looking at what the API returns — see demo_ui/index.html.
# It is served only if the folder is there, so deleting the folder is all it takes
# to be rid of it. The API itself neither knows nor cares.
DEMO_UI = config.ROOT / "demo_ui"


def create_app():
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = config.MAX_UPLOAD_MB * 1024 * 1024
    app.json.sort_keys = False          # keep the order the pipeline built things in
    app.register_blueprint(api, url_prefix="/api")

    if DEMO_UI.is_dir():
        @app.get("/")
        def demo_ui():
            return send_from_directory(DEMO_UI, "index.html")

    @app.after_request
    def _cors(response):
        """Let a front end on another port call this API.

        Adds headers; it never refuses a request and never changes a response
        body, so it cannot make a call fail that would otherwise have worked. A
        browser applies none of this to a same-origin page (the demo_ui one), and
        even a genuine cross-origin block happens AFTER the server has answered —
        so a request missing from the server log was never sent, and the cause is
        somewhere else entirely.
        """
        response.headers.add("Vary", "Origin")   # the answer does depend on Origin
        allowed = _allowed_origin(request.headers.get("Origin"))
        if allowed:
            response.headers["Access-Control-Allow-Origin"] = allowed
            response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
            response.headers["Access-Control-Allow-Headers"] = "Content-Type"
            # so a page fetching the workbook can read the filename off it
            response.headers["Access-Control-Expose-Headers"] = "Content-Disposition"
            response.headers["Access-Control-Max-Age"] = "600"
        return response

    @app.errorhandler(HTTPException)
    def _http_error(exc):
        """400s and 404s, in the same shape as everything else this API returns."""
        return jsonify({"error": exc.description, "status": exc.code}), exc.code

    @app.errorhandler(Exception)
    def _unhandled(exc):
        app.logger.exception("unhandled error")
        return jsonify({"error": f"{type(exc).__name__}: {exc}", "status": 500}), 500

    return app


def _allowed_origin(origin):
    """What to answer a request from `origin` with, or None to say nothing.

    Saying nothing is the refusal: with no Allow-Origin header the browser blocks
    the response itself, which is the whole mechanism.
    """
    if not origin:
        return None                                  # same-origin, or not a browser
    if "*" in config.API_ALLOWED_ORIGINS:
        return "*"
    return origin if origin in config.API_ALLOWED_ORIGINS else None


def main():
    logging.basicConfig(level=logging.INFO,
                        format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    create_app().run(host="127.0.0.1", port=5000, threaded=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
