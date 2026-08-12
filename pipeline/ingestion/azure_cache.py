"""Cached Azure Document Intelligence prebuilt-layout.

analyze(pdf_path) computes the SHA-256 of the PDF bytes; if a cached response
exists it is returned, otherwise Azure DI is called ONCE (prebuilt-layout, no
query fields — metadata now comes from layout text) and the result.as_dict() is
persisted. All downstream code consumes the dict form so cached and fresh runs
are identical code paths.

The cache is keyed by CONTENT, not by filename: rename a PDF and it still hits;
edit one byte of it and it misses and is re-read. That is what makes the whole
corpus reproducible offline.

Two switches in config.py control it — CACHE_ENABLED (use the cache at all) and
CACHE_ONLY (never call Azure). Callers may override the second per call with
from_cache_only=True. See OPUS_BRIEF.md step 2 / AUDIT_REPORT §3-J.
"""
import os
import json
import hashlib
import pathlib

from pipeline import config

_DEFAULT_CACHE = config.AZURE_CACHE_DIR


class CacheMiss(Exception):
    """Raised by analyze(..., from_cache_only=True) when no cached response exists."""


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def cache_path(pdf_path, cache_dir=None):
    cache_dir = pathlib.Path(cache_dir) if cache_dir else _DEFAULT_CACHE
    with open(pdf_path, "rb") as f:
        digest = _sha256(f.read())
    return cache_dir / f"{digest}.json"


def analyze(pdf_path, cache_dir=None, from_cache_only=False):
    """Return the prebuilt-layout response as a plain dict.

    Precedence: an explicit from_cache_only=True is a caller saying "I want the
    cached answer specifically", so it reads the cache even when
    config.CACHE_ENABLED is off. That is what keeps the offline tests and
    --cache-only runs working while caching is globally disabled for real work.
    """
    cache_dir = pathlib.Path(cache_dir) if cache_dir else _DEFAULT_CACHE
    cache_dir.mkdir(parents=True, exist_ok=True)

    with open(pdf_path, "rb") as f:
        pdf_bytes = f.read()
    digest = _sha256(pdf_bytes)
    path = cache_dir / f"{digest}.json"

    if (config.CACHE_ENABLED or from_cache_only) and path.exists():
        with open(path, encoding="utf-8") as f:
            return json.load(f)

    if from_cache_only or config.CACHE_ONLY:
        raise CacheMiss(f"no cached Azure response for {pdf_path} (hash {digest[:12]})")

    layout = _call_azure(pdf_bytes)
    # Some scans carry a broken/empty text layer over an image, and prebuilt-layout
    # trusts it and returns nothing (e.g. the Romania annex). Detect that and retry
    # on a rasterized, image-only copy so Azure is forced to OCR.
    if _is_empty(layout):
        raster = _rasterize_pdf(pdf_bytes)
        if raster:
            retry = _call_azure(raster)
            if not _is_empty(retry):
                layout = retry
    if config.CACHE_ENABLED:
        with open(path, "w", encoding="utf-8") as f:
            json.dump(layout, f, ensure_ascii=False)
    return layout


def _is_empty(layout):
    return sum(len(p.get("words", [])) for p in layout.get("pages", [])) == 0


def _rasterize_pdf(pdf_bytes, dpi=config.RASTERIZE_DPI):
    """Return an image-only PDF (no text layer) so Azure must OCR it."""
    try:
        import fitz
    except Exception:
        return None
    src = fitz.open(stream=pdf_bytes, filetype="pdf")
    out = fitz.open()
    for pg in src:
        pix = pg.get_pixmap(dpi=dpi)
        page = out.new_page(width=pix.width, height=pix.height)
        page.insert_image(page.rect, pixmap=pix)
    data = out.tobytes()
    out.close()
    src.close()
    return data


def _call_azure(pdf_bytes: bytes) -> dict:
    from dotenv import load_dotenv
    from azure.ai.documentintelligence import DocumentIntelligenceClient
    from azure.core.credentials import AzureKeyCredential

    load_dotenv()
    client = DocumentIntelligenceClient(
        endpoint=os.environ["AZURE_DI_ENDPOINT"],
        credential=AzureKeyCredential(os.environ["AZURE_DI_KEY"]),
    )
    poller = client.begin_analyze_document(
        model_id="prebuilt-layout",
        body=pdf_bytes,
        content_type="application/pdf",
    )
    result = poller.result()
    return result.as_dict()
