from __future__ import annotations

from typing import List, Optional, Dict, Any
from flask import Flask, request, jsonify
from reference import Reference
from parser import parse_bibliography
from export import export_bibliography

app = Flask(__name__)

# ----------------------------------------------------------------------
# Max Limits
# ----------------------------------------------------------------------
MAX_TEXT_LENGTH = 100_000          # 100 KB of pasted text
MAX_REFERENCES = 200               # safety limit after parsing

# ----------------------------------------------------------------------
# Helper functions
# ----------------------------------------------------------------------
def reference_to_dict(ref: Reference) -> Dict[str, Any]:
    return {
        "authors": ref.authors,
        "title": ref.title,
        "doi": ref.doi,
        "year": ref.year,
        "publisher": ref.publisher,
        "is_complete": ref.is_complete(),
        "missing_fields": ref.missing_fields(),
        "raw_text": ref.raw_text,
    }


def dict_to_reference(data: Dict[str, Any]) -> Reference:
    return Reference(
        authors=data.get("authors", []),
        title=data.get("title", ""),
        doi=data.get("doi", ""),
        year=data.get("year"),
        publisher=data.get("publisher"),
        raw_text=data.get("raw_text"),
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
        "service": "Reference Integrity Checker – Person 3 (Flask)",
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
    - 413: text too large
    - 422: parsing failure
    """
    # 1. Validate Content-Type and JSON body
    if not request.is_json:
        return error_response("Content-Type must be application/json", 400)

    data = request.get_json(silent=True)
    if data is None:
        return error_response("Invalid JSON body", 400)

    if not isinstance(data, dict):
        return error_response("Request body must be a JSON object", 400)

    if "text" not in data:
        return error_response("Missing required field: 'text'", 400)

    text = data["text"]

    if not isinstance(text, str):
        return error_response("'text' must be a string", 400)

    # 2. Enforce size limit
    if len(text) > MAX_TEXT_LENGTH:
        return error_response(
            f"Input too large. Maximum allowed length is {MAX_TEXT_LENGTH} characters.",
            413,
        )

    text = text.strip()
    if not text:
        return error_response("Input text cannot be empty", 400)

    # 3. Parse
    try:
        refs = parse_bibliography(text)
    except Exception as e:
        return error_response(f"Failed to parse bibliography: {str(e)}", 422)

    if not refs:
        return error_response("No references could be extracted from the provided text", 400)

    if len(refs) > MAX_REFERENCES:
        return error_response(
            f"Too many references detected (max {MAX_REFERENCES})",
            413,
        )

    # 4. Success
    return jsonify({
        "count": len(refs),
        "references": [reference_to_dict(r) for r in refs],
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


# ----------------------------------------------------------------------
# Run the app
# ----------------------------------------------------------------------
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000, debug=True)