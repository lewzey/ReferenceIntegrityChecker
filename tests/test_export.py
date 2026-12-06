import pytest
from reference import Reference
from export import format_reference_apa, export_bibliography, format_authors_apa


def test_format_single_author():
    assert format_authors_apa(["Hutcheon, L."]) == "Hutcheon, L."


def test_format_two_authors():
    assert format_authors_apa(["Smith, J. A.", "Doe, R. B."]) == "Smith, J. A., & Doe, R. B."


def test_format_three_authors():
    authors = ["A. Author", "B. Author", "C. Author"]
    assert format_authors_apa(authors) == "A. Author, B. Author, & C. Author"


def test_format_full_reference():
    ref = Reference(
        authors=["Hutcheon, L."],
        title="Rhetoric and competition: Academic agonistics",
        doi="10.1215/0961754x-9-1-42",
        year=2003,
        publisher="Common Knowledge",
    )
    result = format_reference_apa(ref)
    assert "Hutcheon, L." in result
    assert "(2003)." in result
    assert "Rhetoric and competition" in result
    assert "Common Knowledge." in result
    assert "https://doi.org/10.1215/0961754x-9-1-42" in result


def test_format_missing_year():
    ref = Reference(
        authors=["Author, A."],
        title="Some title",
        doi="10.1234/example",
    )
    result = format_reference_apa(ref)
    assert "(n.d.)." in result


def test_export_multiple():
    refs = [
        Reference(["Hutcheon, L."], "Rhetoric and competition", "10.1215/0961754x-9-1-42", 2003, "Common Knowledge"),
        Reference(["Smith, J. A.", "Doe, R. B."], "An example paper", "10.1234/example.2020", 2020),
    ]
    output = export_bibliography(refs)
    assert "Hutcheon, L." in output
    assert "Smith, J. A., & Doe, R. B." in output
    assert output.count("\n\n") == 1


def test_export_empty():
    assert export_bibliography([]) == ""