from __future__ import annotations

import os
from typing import List, Optional, Dict, Any
from flask import Flask, request, jsonify
from reference import Reference
from parser import parse_bibliography
from export import export_bibliography
from externalBiblio import findRecord
from verification import compareReference

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 100 * 1024

# ----------------------------------------------------------------------
# Max Limits
# ----------------------------------------------------------------------
MAX_TEXT_LENGTH = 50_000
MAX_REFERENCES = 30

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
        "raw_text": ref.raw_text,
    }


def dict_to_reference(data: Dict[str, Any]) -> Reference:
    return Reference(
        author=data.get("author", []),
        title=data.get("title", ""),
        doi=data.get("doi", ""),
        year=data.get("year"),
        publisher=data.get("publisher"),
    )

# status is "unverified" when the reference wasn't looked up (not enough details),
# or "not_found" when Crossref had no matching record
def unverified_result(
    ref: Reference,
    status: str = "unverified",
    explanation: str = "No external metadata verification was performed.",
) -> Dict[str, Any]:
    return {
        "status": status,
        "confidence": 0.0,
        "mismatches": [],
        "evidence": {},
        "fields": {},
        "source": {
            "submitted": {
                "author": ref.author,
                "title": ref.title,
                "doi": ref.doi,
                "year": ref.year,
                "publisher": ref.publisher,
            },
            "retrieved": None,
        },
        "url": None,
        "explanation": explanation,
    }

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

    # 1. Validate JSON request
    if not request.is_json:
        return error_response(
            "Content-Type must be application/json",
            400
        )

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return error_response("Invalid JSON body", 400)

    if "references" not in data:
        return error_response(
            "Missing 'references' field in JSON body.",
            400
        )

    references_data = data["references"]
    numbered = data.get("numbered", False)

    if not isinstance(references_data, list) or not references_data:
        return error_response(
            "No references provided for export.",
            400
        )

    if len(references_data) > MAX_REFERENCES:
        return error_response(
            f"Too many references. Maximum is {MAX_REFERENCES}.",
            413
        )

    if not isinstance(numbered, bool):
        return error_response("'numbered' must be a boolean.", 400)

    try:
        refs = []
        verification_results = []

        # 2. Process each submitted reference
        for item in references_data:

            if not isinstance(item, dict):
                return error_response(
                    "Each reference must be a JSON object.",
                    400
                )

            # Convert dictionary into Reference object
            ref = dict_to_reference(item)

            # 3. Look the reference up on Crossref: by DOI when it has one,
            #    otherwise by author and title
            if ref.doi or (ref.author and ref.title):

                try:
                    status, result = findRecord(ref)

                except Exception:
                    app.logger.exception(
                        "External citation database lookup failed"
                    )
                    return error_response(
                        "External citation database is unavailable.",
                        502
                    )

                if status == 200:

                    # Compare original reference with Crossref metadata
                    verification = compareReference(ref, result)

                    verification_results.append(verification)

                    # Replace original with Crossref reference, only when it is
                    # the same work. A mismatch may be a different paper.
                    if verification["status"] in ("verified", "possible"):
                        ref = result

                elif status == 404:

                    # Keep original reference
                    verification_results.append(
                        unverified_result(
                            ref,
                            "not_found",
                            "No matching record was found in Crossref. This does not "
                            "mean the reference is fabricated. It may not be indexed "
                            "by Crossref.",
                        )
                    )

                else:

                    # External database error
                    return error_response(
                        "External citation database is unavailable.",
                        502
                    )

            else:

                # Not enough details to look up (no DOI, and no author or title)
                # Skip Crossref and preserve original reference
                verification_results.append(
                    unverified_result(ref)
                )

            # 4. Add reference to final list
            refs.append(ref)

        # 5. Export bibliography
        bibliography = export_bibliography(
            refs,
            numbered=numbered
        )

    except Exception:
        app.logger.exception("Bibliography export failed")
        return error_response(
            "Failed to export bibliography.",
            500
        )

    # 6. Return bibliography and verification results
    return jsonify({
        "bibliography": bibliography,
        "count": len(refs),
        "references": [
            reference_to_dict(ref) for ref in refs
        ],
        "verification": verification_results
    }), 200

# ----------------------------------------------------------------------
# Run the app
# ----------------------------------------------------------------------
if __name__ == "__main__":
    # Hosts set PORT, locally it uses 8000
    port = int(os.environ.get("PORT", 8000))
    app.run(host="0.0.0.0", port=port, debug=False)