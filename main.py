from __future__ import annotations

from typing import List, Optional, Dict, Any
from flask import Flask, request, jsonify
from reference import Reference
from parser import parse_bibliography
from export import export_bibliography

app = Flask(__name__)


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
    data = request.get_json(silent=True)

    if not data or "text" not in data:
        return jsonify({"detail": "Missing 'text' field in JSON body."}), 400

    text = data["text"].strip()
    if not text:
        return jsonify({"detail": "Input text cannot be empty."}), 400

    try:
        refs = parse_bibliography(text)
    except Exception as e:
        return jsonify({"detail": f"Failed to parse bibliography: {str(e)}"}), 422

    if not refs:
        return jsonify({"detail": "No references could be extracted from the provided text."}), 400

    return jsonify({
        "count": len(refs),
        "references": [reference_to_dict(r) for r in refs],
        "message": f"Successfully parsed {len(refs)} reference(s).",
    }), 200


@app.post("/api/v1/export")
def export_references():
    data = request.get_json(silent=True)

    if not data or "references" not in data:
        return jsonify({"detail": "Missing 'references' field in JSON body."}), 400

    references_data = data["references"]
    numbered = data.get("numbered", False)

    if not isinstance(references_data, list) or len(references_data) == 0:
        return jsonify({"detail": "No references provided for export."}), 400

    try:
        refs = [dict_to_reference(item) for item in references_data]
        bibliography = export_bibliography(refs, numbered=numbered)
    except Exception as e:
        return jsonify({"detail": f"Failed to export bibliography: {str(e)}"}), 500

    return jsonify({
        "bibliography": bibliography,
        "count": len(refs),
    }), 200


# ----------------------------------------------------------------------
# Run the app
# ----------------------------------------------------------------------
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000, debug=True)