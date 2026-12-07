import pytest
from main import app


@pytest.fixture
def client():
    app.config["TESTING"] = True
    with app.test_client() as client:
        yield client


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
def test_parse_success(client):
    payload = {
        "text": "Hutcheon, L. (2003). Rhetoric and competition. Common Knowledge. https://doi.org/10.1215/0961754x-9-1-42"
    }
    response = client.post("/api/v1/parse", json=payload)
    assert response.status_code == 200

    data = response.get_json()
    assert data["count"] == 1
    assert data["message"].startswith("Successfully parsed")

    ref = data["references"][0]
    assert ref["authors"] == ["Hutcheon, L."]
    assert ref["title"] == "Rhetoric and competition"
    assert ref["doi"] == "10.1215/0961754x-9-1-42"
    assert ref["year"] == 2003
    assert ref["is_complete"] is True
    assert ref["missing_fields"] == []


def test_parse_multiple_references(client):
    text = """
Hutcheon, L. (2003). Rhetoric and competition. Common Knowledge. https://doi.org/10.1215/0961754x-9-1-42

Smith, J. A., & Doe, R. B. (2020). An example paper. Journal of Examples. doi:10.1234/example.2020
"""
    response = client.post("/api/v1/parse", json={"text": text})
    assert response.status_code == 200
    data = response.get_json()
    assert data["count"] == 2


def test_parse_empty_text(client):
    response = client.post("/api/v1/parse", json={"text": "   "})
    assert response.status_code == 400
    assert "empty" in response.get_json()["detail"].lower()


def test_parse_missing_text_field(client):
    response = client.post("/api/v1/parse", json={})
    assert response.status_code == 400
    assert "text" in response.get_json()["detail"].lower()


def test_parse_no_references_found(client):
    response = client.post("/api/v1/parse", json={"text": "This is just random text with no citations."})
    # Depending on your parser, this may return 400
    assert response.status_code in (400, 200)


# ----------------------------------------------------------------------
# /export
# ----------------------------------------------------------------------
def test_export_success(client):
    payload = {
        "references": [
            {
                "authors": ["Hutcheon, L."],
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
                "authors": ["Author, A."],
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
    assert "no references" in response.get_json()["detail"].lower()


def test_export_missing_references_field(client):
    response = client.post("/api/v1/export", json={})
    assert response.status_code == 400

# ----------------------------------------------------------------------
# Edge cases – /parse
# ----------------------------------------------------------------------

def test_parse_incomplete_reference(client):
    """Reference missing authors or title should still be returned but marked incomplete."""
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
    # Still complete if authors + title + doi exist
    assert "year" not in ref["missing_fields"]


def test_parse_two_authors(client):
    text = "Smith, J. A., & Doe, R. B. (2020). An example paper. Journal of Examples. doi:10.1234/example.2020"
    response = client.post("/api/v1/parse", json={"text": text})
    assert response.status_code == 200

    ref = response.get_json()["references"][0]
    assert len(ref["authors"]) == 2
    assert "Smith" in ref["authors"][0]
    assert "Doe" in ref["authors"][1]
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
                "authors": [],
                "title": "Only a title",
                "doi": "",
                "year": None,
                "publisher": None,
                "is_complete": False,
                "missing_fields": ["authors", "doi"],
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
                "authors": ["Author, A."],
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


def test_export_multiple_authors(client):
    payload = {
        "references": [
            {
                "authors": ["Smith, J. A.", "Doe, R. B.", "Roe, C."],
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
                "authors": ["Author, A."],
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

def test_parse_output_example(client):
    """
    Demonstrates the exact shape of the parsing output.
    """
    text = """
    Hutcheon, L. (2003). Rhetoric and competition: Academic agonistics. Common Knowledge, 9(1), 42–49. https://doi.org/10.1215/0961754x-9-1-42

    Smith, J. A., & Doe, R. B. (2020). An example paper about testing. Journal of Examples, 15(2), 100-120. doi:10.1234/example.2020
    """

    response = client.post("/api/v1/parse", json={"text": text})
    assert response.status_code == 200

    data = response.get_json()

    # ----- Basic structure checks -----
    assert "count" in data
    assert "message" in data
    assert "references" in data
    assert data["count"] == 2
    assert len(data["references"]) == 2

    # ----- First reference -----
    ref1 = data["references"][0]
    assert ref1["authors"] == ["Hutcheon, L."]
    assert "Rhetoric and competition" in ref1["title"]
    assert ref1["doi"] == "10.1215/0961754x-9-1-42"
    assert ref1["year"] == 2003
    assert ref1["is_complete"] is True
    assert ref1["missing_fields"] == []
    assert "raw_text" in ref1

    # ----- Second reference -----
    ref2 = data["references"][1]
    assert len(ref2["authors"]) == 2
    assert "Smith" in ref2["authors"][0]
    assert "Doe" in ref2["authors"][1]
    assert ref2["doi"] == "10.1234/example.2020"
    assert ref2["year"] == 2020
    assert ref2["is_complete"] is True

    import json
    print(json.dumps(data, indent=2))
