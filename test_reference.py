import pytest
from reference import Reference


def test_full_reference():
    ref = Reference(
        authors=["Hutcheon, L."],
        title="Rhetoric and Competition",
        doi="10.1215/0961754x-9-1-42",
        year=2003,
        publisher="Common Knowledge",
    )
    assert ref.authors == ["Hutcheon, L."]
    assert ref.title == "Rhetoric and Competition"
    assert ref.doi == "10.1215/0961754x-9-1-42"
    assert ref.year == 2003
    assert ref.publisher == "Common Knowledge"
    assert ref.is_complete() is True
    assert ref.missing_fields() == []


def test_partial_reference_missing_year_and_publisher():
    ref = Reference(
        authors=["Hutcheon, L.", "Sickly, T."],
        title="Rhetoric and Competition",
        doi="10.1215/0961754x-9-1-42",
    )
    assert ref.year is None
    assert ref.publisher is None
    assert ref.is_complete() is True          # still complete (year/publisher optional)
    assert ref.missing_fields() == []


def test_incomplete_missing_authors():
    ref = Reference(
        authors=[],
        title="Some Title",
        doi="10.1234/example",
    )
    assert ref.is_complete() is False
    assert "authors" in ref.missing_fields()


def test_incomplete_missing_title():
    ref = Reference(
        authors=["Author, A."],
        title="",
        doi="10.1234/example",
    )
    assert ref.is_complete() is False
    assert "title" in ref.missing_fields()


def test_incomplete_missing_doi():
    ref = Reference(
        authors=["Author, A."],
        title="Some Title",
        doi="",
    )
    assert ref.is_complete() is False
    assert "doi" in ref.missing_fields()


def test_doi_normalization():
    cases = [
        ("10.1234/abc", "10.1234/abc"),
        ("https://doi.org/10.1234/abc", "10.1234/abc"),
        ("http://dx.doi.org/10.1234/abc", "10.1234/abc"),
        ("doi:10.1234/abc", "10.1234/abc"),
        ("  DOI: 10.1234/abc  ", "10.1234/abc"),
    ]
    for raw, expected in cases:
        ref = Reference(authors=["A"], title="T", doi=raw)
        assert ref.doi == expected


def test_to_dict():
    ref = Reference(
        authors=["Author, A."],
        title="Test Title",
        doi="10.9999/test",
        year=2020,
    )
    d = ref.to_dict()
    assert d["authors"] == ["Author, A."]
    assert d["title"] == "Test Title"
    assert d["doi"] == "10.9999/test"
    assert d["year"] == 2020
    assert d["is_complete"] is True
    assert d["missing_fields"] == []


def test_equality():
    ref1 = Reference(["A. Author"], "Title", "10.1/x", 2020, "Pub")
    ref2 = Reference(["A. Author"], "Title", "10.1/x", 2020, "Pub")
    ref3 = Reference(["A. Author"], "Title", "10.1/x", 2021, "Pub")

    assert ref1 == ref2
    assert ref1 != ref3