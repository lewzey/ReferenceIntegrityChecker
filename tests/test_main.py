import pytest
from main import app


@pytest.fixture
def client():
    app.config["TESTING"] = True
    with app.test_client() as client:
        yield client

MAX_TEXT_LENGTH = 50_000
MAX_REFERENCES = 100


# ----------------------------------------------------------------------
# Health & Root
# ----------------------------------------------------------------------
def test_health(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.get_json() == {"status": "ok"}


def test_root(client):
    response = client.get("/api/v1/")
    assert response.status_code == 200
    data = response.get_json()
    assert "endpoints" in data
    assert "POST /api/v1/parse" in data["endpoints"]


# ----------------------------------------------------------------------
# /parse
# ----------------------------------------------------------------------
def test_parse_success_one_per_line(client):
    """Parser now expects one reference per line."""
    text = (
        "Hutcheon, L. (2003). Rhetoric and competition. https://doi.org/10.1215/0961754x-9-1-42\n"
        "Smith, J. A., & Doe, R. B. (2020). An example paper. doi:10.1234/example.2020"
    )
    response = client.post("/api/v1/parse", json={"text": text})
    assert response.status_code == 200

    data = response.get_json()
    assert data["count"] == 2
    assert data["references"][0]["doi"] == "10.1215/0961754x-9-1-42"
    assert data["references"][1]["doi"] == "10.1234/example.2020"

def test_parse_output_example(client):
    """Demonstrates the exact shape of the parsing output (one reference per line)."""
    text = (
        "Hutcheon, L. (2003). Rhetoric and competition: Academic agonistics. Common Knowledge, 9(1), 42–49. https://doi.org/10.1215/0961754x-9-1-42\n"
        "Smith, J. A., & Doe, R. B. (2020). An example paper about testing. Journal of Examples, 15(2), 100-120. doi:10.1234/example.2020"
    )

    response = client.post("/api/v1/parse", json={"text": text})
    assert response.status_code == 200

    data = response.get_json()

    assert "count" in data
    assert "message" in data
    assert "references" in data
    assert data["count"] == 2
    assert len(data["references"]) == 2

    ref1 = data["references"][0]
    assert ref1["author"] == ["Hutcheon, L."]
    assert "Rhetoric and competition" in ref1["title"]
    assert ref1["doi"] == "10.1215/0961754x-9-1-42"
    assert ref1["year"] == 2003
    assert ref1["is_complete"] is True
    assert ref1["missing_fields"] == []

    ref2 = data["references"][1]
    assert len(ref2["author"]) == 2
    assert "Smith" in ref2["author"][0]
    assert "Doe" in ref2["author"][1]
    assert ref2["doi"] == "10.1234/example.2020"
    assert ref2["year"] == 2020
    assert ref2["is_complete"] is True

def test_parse_empty_text(client):
    response = client.post("/api/v1/parse", json={"text": "   "})
    assert response.status_code == 400
    assert "empty" in response.get_json()["error"].lower()

def test_parse_missing_text_field(client):
    response = client.post("/api/v1/parse", json={})
    assert response.status_code == 400
    assert "text" in response.get_json()["error"].lower()

def test_parse_text_too_large(client):
    """Should reject text longer than 50_000 characters."""
    long_text = "A" * (MAX_TEXT_LENGTH + 1)
    response = client.post("/api/v1/parse", json={"text": long_text})
    assert response.status_code == 413
    assert "too large" in response.get_json()["error"].lower()

def test_parse_too_many_references(client):
    """Should reject more than 100 references."""
    # Create 101 simple one-line references
    lines = [
        f"Author, A. (2020). Title {i}. https://doi.org/10.1234/test{i}"
        for i in range(MAX_REFERENCES + 1)
    ]
    text = "\n".join(lines)

    response = client.post("/api/v1/parse", json={"text": text})
    assert response.status_code == 413
    assert "too many references" in response.get_json()["error"].lower()

def test_parse_no_references_found(client):
    response = client.post(
        "/api/v1/parse",
        json={"text": "This is just random text with no citations."}
    )

    assert response.status_code == 400
    assert "error" in response.get_json()


# ----------------------------------------------------------------------
# /export
# ----------------------------------------------------------------------
def test_export_success(client):
    payload = {
        "references": [
            {
                "author": ["Hutcheon, L."],
                "title": "Rhetoric and competition",
                "doi": "10.1215/0961754x-9-1-42",
                "year": 2003,
                "publisher": "Common Knowledge",
                "is_complete": True,
                "missing_fields": [],
            }
        ],
        "numbered": False,
    }
    response = client.post("/api/v1/export", json=payload)
    assert response.status_code == 200

    data = response.get_json()
    assert data["count"] == 1
    bib = data["bibliography"]
    assert "Hutcheon, L." in bib
    assert "(2003)." in bib
    assert "Rhetoric and competition" in bib
    assert "https://doi.org/10.1215/0961754x-9-1-42" in bib


def test_export_numbered(client):
    payload = {
        "references": [
            {
                "author": ["Author, A."],
                "title": "Test title",
                "doi": "10.1234/test",
                "year": 2021,
                "is_complete": True,
                "missing_fields": [],
            }
        ],
        "numbered": True,
    }
    response = client.post("/api/v1/export", json=payload)
    assert response.status_code == 200
    bib = response.get_json()["bibliography"]
    assert bib.startswith("1. ")


def test_export_empty_list(client):
    response = client.post("/api/v1/export", json={"references": []})
    assert response.status_code == 400
    assert "no references" in response.get_json()["error"].lower()


def test_export_missing_references_field(client):
    response = client.post("/api/v1/export", json={})
    assert response.status_code == 400

# ----------------------------------------------------------------------
# Edge cases – /parse
# ----------------------------------------------------------------------

def test_parse_incomplete_reference(client):
    """Reference missing author or title should still be returned but marked incomplete."""
    text = "Only Title Here. (2019). https://doi.org/10.9999/incomplete"
    response = client.post("/api/v1/parse", json={"text": text})
    assert response.status_code == 200

    data = response.get_json()
    assert data["count"] == 1
    ref = data["references"][0]
    assert ref["is_complete"] is False
    assert len(ref["missing_fields"]) > 0


def test_parse_missing_doi(client):
    text = "Smith, J. A. (2020). A paper without a DOI. Journal of Testing."
    response = client.post("/api/v1/parse", json={"text": text})
    assert response.status_code == 200

    ref = response.get_json()["references"][0]
    assert ref["doi"] == ""
    assert ref["is_complete"] is False
    assert "doi" in ref["missing_fields"]


def test_parse_missing_year(client):
    text = "Author, A. Some title without year. https://doi.org/10.1234/example"
    response = client.post("/api/v1/parse", json={"text": text})
    assert response.status_code == 200

    ref = response.get_json()["references"][0]
    assert ref["year"] is None
    # Still complete if author + title + doi exist
    assert "year" not in ref["missing_fields"]


def test_parse_two_author(client):
    text = "Smith, J. A., & Doe, R. B. (2020). An example paper. Journal of Examples. doi:10.1234/example.2020"
    response = client.post("/api/v1/parse", json={"text": text})
    assert response.status_code == 200

    ref = response.get_json()["references"][0]
    assert len(ref["author"]) == 2
    assert "Smith" in ref["author"][0]
    assert "Doe" in ref["author"][1]
    assert ref["is_complete"] is True


def test_parse_doi_with_url_prefix(client):
    text = "Author, A. (2021). Title here. https://doi.org/10.1234/abc.def"
    response = client.post("/api/v1/parse", json={"text": text})
    assert response.status_code == 200

    ref = response.get_json()["references"][0]
    assert ref["doi"] == "10.1234/abc.def"   # prefix should be stripped


def test_parse_very_messy_text(client):
    """Parser should not crash on messy input."""
    text = "Random text!!! @@@ ### no real citation here 12345"
    response = client.post("/api/v1/parse", json={"text": text})
    # Accept either 400 or 200 with 0/1 low-quality refs
    assert response.status_code in (200, 400)


# ----------------------------------------------------------------------
# Edge cases – /export
# ----------------------------------------------------------------------

def test_export_incomplete_reference(client):
    """Should still export even if the reference is incomplete."""
    payload = {
        "references": [
            {
                "author": [],
                "title": "Only a title",
                "doi": "",
                "year": None,
                "publisher": None,
                "is_complete": False,
                "missing_fields": ["author", "doi"],
            }
        ]
    }
    response = client.post("/api/v1/export", json=payload)
    assert response.status_code == 200
    bib = response.get_json()["bibliography"]
    assert "Only a title" in bib
    assert "(n.d.)." in bib          # missing year → n.d.


def test_export_missing_year(client):
    payload = {
        "references": [
            {
                "author": ["Author, A."],
                "title": "Title without year",
                "doi": "10.1234/test",
                "year": None,
                "is_complete": True,
                "missing_fields": [],
            }
        ]
    }
    response = client.post("/api/v1/export", json=payload)
    assert response.status_code == 200
    assert "(n.d.)." in response.get_json()["bibliography"]


def test_export_multiple_author(client):
    payload = {
        "references": [
            {
                "author": ["Smith, J. A.", "Doe, R. B.", "Roe, C."],
                "title": "Multi author paper",
                "doi": "10.1234/multi",
                "year": 2022,
                "is_complete": True,
                "missing_fields": [],
            }
        ]
    }
    response = client.post("/api/v1/export", json=payload)
    assert response.status_code == 200
    bib = response.get_json()["bibliography"]
    assert "Smith, J. A., Doe, R. B., & Roe, C." in bib


def test_export_no_publisher(client):
    payload = {
        "references": [
            {
                "author": ["Author, A."],
                "title": "Title only",
                "doi": "10.1234/xyz",
                "year": 2020,
                "publisher": None,
                "is_complete": True,
                "missing_fields": [],
            }
        ]
    }
    response = client.post("/api/v1/export", json=payload)
    assert response.status_code == 200
    bib = response.get_json()["bibliography"]
    assert "Title only." in bib
    assert "https://doi.org/10.1234/xyz" in bib


def test_parse_wrong_content_type(client):
    response = client.post(
        "/api/v1/parse",
        data="not json",
        content_type="text/plain"
    )

    assert response.status_code == 400
    assert "error" in response.get_json()

# ----------------------------------------------------------------------
# Invalid input 
# ----------------------------------------------------------------------

def test_parse_invalid_json(client):
    response = client.post(
        "/api/v1/parse",
        data='{"text": invalid}',
        content_type="application/json"
    )

    assert response.status_code == 400
    assert "error" in response.get_json()


def test_parse_non_object_json(client):
    response = client.post(
        "/api/v1/parse",
        json=["bibliography text"]
    )

    assert response.status_code == 400


def test_parse_text_wrong_type(client):
    response = client.post(
        "/api/v1/parse",
        json={"text": 12345}
    )

    assert response.status_code == 400
    assert "string" in response.get_json()["error"]

def test_parse_request_body_too_large(client):
    response = client.post(
        "/api/v1/parse",
        data='{"text":"' + ("A" * 110_000) + '"}',
        content_type="application/json"
    )

    assert response.status_code == 413
    assert "error" in response.get_json()