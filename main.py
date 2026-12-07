from __future__ import annotations

from typing import List, Optional, Dict, Any
from flask import Flask, request, jsonify
from reference import Reference
from parser import parse_bibliography
from export import export_bibliography

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 100 * 1024

# ----------------------------------------------------------------------
# Max Limits
# ----------------------------------------------------------------------
MAX_TEXT_LENGTH = 50_000
MAX_REFERENCES = 100

# ----------------------------------------------------------------------
# Helper functions
# ----------------------------------------------------------------------
def reference_to_dict(ref: Reference) -> Dict[str, Any]:
    missing = []
    if not ref.author:
        missing.append("author")
    if not ref.title:
        missing.append("title")
    if not ref.doi:
        missing.append("doi")

    return {
        "author": ref.author,
        "title": ref.title,
        "doi": ref.doi,
        "year": ref.year,
        "publisher": ref.publisher,
        "is_complete": len(missing) == 0,
        "missing_fields": missing,
    }


def dict_to_reference(data: Dict[str, Any]) -> Reference:
    return Reference(
        author=data.get("author", []),
        title=data.get("title", ""),
        doi=data.get("doi", ""),
        year=data.get("year"),
        publisher=data.get("publisher"),
    )

def error_response(message: str, status_code: int = 400):
    """Consistent error format used by all endpoints."""
    return jsonify({"error": message}), status_code


# ----------------------------------------------------------------------
# Routes
# ----------------------------------------------------------------------
@app.get("/api/v1/")
def root():
    return jsonify({
        "service": "Reference Integrity Checker",
        "version": "v1",
        "endpoints": [
            "POST /api/v1/parse",
            "POST /api/v1/export",
            "GET  /api/v1/health",
        ],
    })


@app.get("/api/v1/health")
def health():
    return jsonify({"status": "ok"})


@app.post("/api/v1/parse")
def parse_references():
    """
    Parse a pasted bibliography into structured references.

    Request body (JSON):
    {
      "text": "string (required)"
    }

    Success (200):
    {
      "count": int,
      "references": [...],
      "message": "string"
    }

    Errors:
    - 400: missing/invalid body, empty text, no references found
    - 413: request body, text, or reference count too large
    - 422: parsing failure
    """

    # 1. Validate Content-Type and JSON body
    if not request.is_json:
        return error_response(
            "Content-Type must be application/json", 400
        )

    data = request.get_json(silent=True)

    if data is None:
        return error_response("Invalid JSON body", 400)

    if not isinstance(data, dict):
        return error_response(
            "Request body must be a JSON object", 400
        )

    if "text" not in data:
        return error_response(
            "Missing required field: 'text'", 400
        )

    text = data["text"]

    if not isinstance(text, str):
        return error_response(
            "'text' must be a string", 400
        )

    # 2. Enforce size limit
    if len(text) > MAX_TEXT_LENGTH:
        return error_response(
            f"Input too large. Maximum allowed length is "
            f"{MAX_TEXT_LENGTH} characters.",
            413
        )

    text = text.strip()

    if not text:
        return error_response(
            "Input text cannot be empty", 400
        )

    # 3. Parse bibliography
    try:
        refs = parse_bibliography(text)

    except Exception:
        app.logger.exception("Bibliography parsing failed")
        return error_response(
            "Failed to parse bibliography.",
            422
        )

    # 4. Validate extracted references
    if not refs or not any(
        ref.author or ref.title
        for ref in refs
    ):
        return error_response(
            "No valid bibliography references could be extracted",
            400
        )

    # 5. Enforce reference count
    if len(refs) > MAX_REFERENCES:
        return error_response(
            f"Too many references detected (max {MAX_REFERENCES})",
            413
        )

    # 6. Return structured references
    return jsonify({
        "count": len(refs),
        "references": [
            reference_to_dict(ref) for ref in refs
        ],
        "message": f"Successfully parsed {len(refs)} reference(s).",
    }), 200

@app.post("/api/v1/export")
def export_references():
    data = request.get_json(silent=True)

    if not data or "references" not in data:
        return jsonify({"error": "Missing 'references' field in JSON body."}), 400

    references_data = data["references"]
    numbered = data.get("numbered", False)

    if not isinstance(references_data, list) or len(references_data) == 0:
        return jsonify({"error": "No references provided for export."}), 400

    try:
        refs = [dict_to_reference(item) for item in references_data]
        bibliography = export_bibliography(refs, numbered=numbered)
    except Exception as e:
        return jsonify({"error": f"Failed to export bibliography: {str(e)}"}), 500

    return jsonify({
        "bibliography": bibliography,
        "count": len(refs),
    }), 200

@app.errorhandler(413)
def request_too_large(error):
    return error_response(
        "Request body exceeds the maximum allowed size.",
        413
    )
# ----------------------------------------------------------------------
# Run the app
# ----------------------------------------------------------------------
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000, debug=True)