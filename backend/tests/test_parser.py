import pytest
from parser import parse_bibliography, split_references, extract_doi
from reference import Reference


SAMPLE_APA = (
    "Hutcheon, L. (2003). Rhetoric and competition: Academic agonistics. Common Knowledge, 9(1), 42–49. https://doi.org/10.1215/0961754x-9-1-42\n"
    "Smith, J. A., & Doe, R. B. (2020). An example paper about testing. Journal of Examples, 15(2), 100-120. doi:10.1234/example.2020\n"
    "Only Title Here. (2019). https://doi.org/10.9999/incomplete"
)


def test_split_references():
    refs = split_references(SAMPLE_APA)
    assert len(refs) == 3
    assert "Hutcheon" in refs[0]
    assert "Smith" in refs[1]


def test_extract_doi():
    assert extract_doi("https://doi.org/10.1215/0961754x-9-1-42") == "10.1215/0961754x-9-1-42"
    assert extract_doi("doi:10.1234/example.2020") == "10.1234/example.2020"
    assert extract_doi("no doi here") == ""


def test_parse_full_reference():
    refs = parse_bibliography(SAMPLE_APA)
    assert len(refs) == 3

    first = refs[0]
    assert first.author == ["Hutcheon, L."]
    assert "rhetoric and competition" in first.title.lower()
    assert first.doi == "10.1215/0961754x-9-1-42"
    assert first.year == 2003
    assert first.is_complete() is True


def test_parse_two_author():
    refs = parse_bibliography(SAMPLE_APA)
    second = refs[1]
    assert len(second.author) == 2
    assert "Smith" in second.author[0]
    assert "Doe" in second.author[1]
    assert second.year == 2020
    assert second.doi == "10.1234/example.2020"
    assert second.is_complete() is True


def test_incomplete_reference():
    refs = parse_bibliography(SAMPLE_APA)
    third = refs[2]
    assert third.is_complete() is False
    missing = third.missing_fields()
    assert "author" in missing or "title" in missing

def test_empty_input():
    assert parse_bibliography("") == []
    assert parse_bibliography("   \n\n  ") == []