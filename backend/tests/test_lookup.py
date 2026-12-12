import pytest
import externalBiblio
import main
from externalBiblio import findRecord, processAuthors, searchRef, toReference
from reference import Reference
from verification import _publisherMatch


# A fake requests.get that answers from a dict of url -> (status, json)
class FakeResponse:
    def __init__(self, status, body):
        self.status_code = status
        self._body = body
        self.text = str(body)

    def json(self):
        return self._body


def crossref_item(title, year, doi, authors=None, container="Nature", publisher="Springer"):
    return {
        "title": [title],
        "DOI": doi,
        "issued": {"date-parts": [[year]]},
        "author": authors or [{"family": "LeCun", "given": "Yann"}],
        "container-title": [container],
        "publisher": publisher,
    }


@pytest.fixture
def fake_get(monkeypatch):
    calls = []
    replies = {}

    def get(url, params=None, headers=None, timeout=None):
        calls.append((url, params))
        for key, reply in replies.items():
            if key in url:
                return FakeResponse(*reply)
        return FakeResponse(404, {})

    monkeypatch.setattr(externalBiblio.requests, "get", get)
    return calls, replies


# ----------------------------------------------------------------------
# Finding the record
# ----------------------------------------------------------------------
def test_doi_is_looked_up_directly(fake_get):
    calls, replies = fake_get
    replies["/works/10.1038/nature14539"] = (200, {"message": crossref_item("Deep learning", 2015, "10.1038/nature14539")})

    status, record = findRecord(Reference(["LeCun, Y."], "Deep learning", "10.1038/nature14539", 2015))

    assert status == 200
    assert record.title == "Deep learning"
    assert calls[0][0].endswith("/works/10.1038/nature14539")


def search_returns(monkeypatch, items, calls=None):
    """Fake Crossref: DOI lookups find nothing, searches return items"""
    def get(url, params=None, headers=None, timeout=None):
        if calls is not None:
            calls.append((url, params))
        if params:
            return FakeResponse(200, {"message": {"items": items}})
        return FakeResponse(404, {})

    monkeypatch.setattr(externalBiblio.requests, "get", get)


def test_unknown_doi_falls_back_to_title_search(monkeypatch):
    calls = []
    search_returns(monkeypatch, [crossref_item("Deep learning", 2015, "10.1038/nature14539")], calls)

    status, record = findRecord(Reference(["LeCun, Y."], "Deep learning", "10.9999/made-up", 2015))

    assert status == 200
    assert record.doi == "10.1038/nature14539"  # So the DOI mismatch can be reported
    assert len(calls) == 2  # DOI lookup, then search


def test_search_skips_a_copy_from_another_year(monkeypatch):
    search_returns(monkeypatch, [
        crossref_item("Attention Is All You Need", 2025, "10.65215/copy"),
        crossref_item("Attention is all you need", 2017, "10.1234/original"),
    ])

    status, record = searchRef(Reference(["Vaswani, A."], "Attention is all you need", "", 2017))

    assert status == 200
    assert record.doi == "10.1234/original"


def test_search_reports_not_found_when_no_title_is_close(monkeypatch):
    search_returns(monkeypatch, [crossref_item("Something else entirely", 2017, "10.1/x")])

    status, _ = searchRef(Reference(["Vaswani, A."], "Attention is all you need", "", 2017))

    assert status == 404


def test_search_sends_authors_as_one_string(fake_get):
    calls, _ = fake_get
    searchRef(Reference(["Vaswani, A.", "Shazeer, N."], "Attention is all you need", "", 2017))

    assert calls[0][1]["query.author"] == "Vaswani, A.; Shazeer, N."
    assert calls[0][1]["rows"] == 5


# ----------------------------------------------------------------------
# Reading Crossref records
# ----------------------------------------------------------------------
def test_publisher_is_the_journal_name():
    record = toReference(crossref_item("Deep learning", 2015, "10.1038/nature14539"))
    assert record.publisher == "Nature"


def test_authors_without_a_given_name_do_not_crash():
    item = {"author": [{"family": "Smith", "given": "John"}, {"family": "Plato"}, {"name": "WHO Consortium"}, {}]}
    assert processAuthors(item) == ["Smith, J.", "Plato", "WHO Consortium"]


def test_record_without_authors():
    assert processAuthors({}) == []


@pytest.mark.parametrize("submitted, retrieved, expected", [
    ("Nature", "Nature", True),
    ("Nature", "Nature Communications", False),
    ("Advances in Neural Information Processing Systems", "Advances in Neural Information Processing Systems 30", True),
    ("Common Knowledge", "common knowledge", True),
])
def test_publisher_match(submitted, retrieved, expected):
    assert _publisherMatch(submitted, retrieved) is expected


# ----------------------------------------------------------------------
# /export with a record found
# ----------------------------------------------------------------------
@pytest.fixture
def client():
    main.app.config["TESTING"] = True
    with main.app.test_client() as client:
        yield client


def export_one(client, monkeypatch, record, submitted):
    monkeypatch.setattr(main, "findRecord", lambda ref: (200, record) if record else (404, "none"))
    response = client.post("/api/v1/export", json={"references": [submitted]})
    assert response.status_code == 200
    return response.get_json()


SUBMITTED = {
    "author": ["LeCun, Y.", "Bengio, Y.", "Hinton, G."],
    "title": "Deep learning",
    "doi": "10.1038/nature14539",
    "year": 2015,
    "publisher": "Nature",
}


def test_export_verifies_a_reference_with_a_doi(client, monkeypatch):
    record = Reference(["LeCun, Y.", "Bengio, Y.", "Hinton, G."], "Deep learning", "10.1038/nature14539", 2015, "Nature")
    data = export_one(client, monkeypatch, record, SUBMITTED)
    assert data["verification"][0]["status"] == "verified"


def test_export_reports_not_found_separately(client, monkeypatch):
    data = export_one(client, monkeypatch, None, SUBMITTED)
    assert data["verification"][0]["status"] == "not_found"
    assert "does not mean the reference is fabricated" in data["verification"][0]["explanation"]


def test_export_keeps_the_submitted_details_when_it_is_a_mismatch(client, monkeypatch):
    other = Reference(["Someone, A."], "A different paper", "10.9/other", 1999, "Other Journal")
    data = export_one(client, monkeypatch, other, SUBMITTED)
    assert data["verification"][0]["status"] == "mismatch"
    assert data["references"][0]["title"] == "Deep learning"


def test_parse_returns_the_original_text(client):
    line = "LeCun, Y. (2015). Deep learning. Nature, 521, 436-444. https://doi.org/10.1038/nature14539"
    data = client.post("/api/v1/parse", json={"text": line}).get_json()
    assert data["references"][0]["raw_text"] == line


def test_doi_case_does_not_matter(client, monkeypatch):
    record = Reference(["He, K."], "Deep residual learning", "10.1109/cvpr.2016.90", 2016, None)
    submitted = {"author": ["He, K."], "title": "Deep residual learning", "doi": "10.1109/CVPR.2016.90", "year": 2016}
    data = export_one(client, monkeypatch, record, submitted)
    assert data["verification"][0]["status"] == "verified"


# ----------------------------------------------------------------------
# Author lists
# ----------------------------------------------------------------------
from verification import _authorMatch

CROSSREF_AUTHORS = ["Smith, J.", "Doe, A.", "Roe, B.", "Lee, C."]


@pytest.mark.parametrize("submitted, expected", [
    (["Smith, J.", "Doe, A.", "Roe, B.", "Lee, C."], True),            # full list
    (["Smith, John", "Doe, A. B.", "Roe, B.", "Lee, C."], True),       # different initials
    (["Smith, J.", "et al."], True),                                   # et al.
    (["Smith, J.", "Doe, A.", "et al."], True),
    (["Smith, J.", "Doe, A.", ". . . Lee, C."], True),                 # APA ellipsis
    (["Smith, J.", "… Lee, C."], True),
    (["Smith, J.", "Doe, A."], False),                                 # authors left out, no et al.
    (["Jones, K.", "et al."], False),                                  # wrong first author
    (["Smith, J.", ". . . Wrong, Z."], False),                         # wrong final author
    (["et al."], False),
])
def test_author_lists(submitted, expected):
    assert _authorMatch(submitted, CROSSREF_AUTHORS) is expected
