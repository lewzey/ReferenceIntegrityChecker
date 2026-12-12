import pytest
from reference import Reference
from export import format_reference_apa, export_bibliography, format_author_apa


def test_format_single_author():
    assert format_author_apa(["Hutcheon, L."]) == "Hutcheon, L."


def test_format_two_author():
    assert format_author_apa(["Smith, J. A.", "Doe, R. B."]) == "Smith, J. A., & Doe, R. B."


def test_format_three_author():
    author = ["A. Author", "B. Author", "C. Author"]
    assert format_author_apa(author) == "A. Author, B. Author, & C. Author"


def test_format_full_reference():
    ref = Reference(
        author=["Hutcheon, L."],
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
        author=["Author, A."],
        title="Some title",
        doi="10.1234/example",
    )
    result = format_reference_apa(ref)
    assert "(n.d.)." in result


def test_export_multiple():
    refs = [
        Reference(
            author=["Hutcheon, L."],
            title="Rhetoric and competition",
            doi="10.1215/0961754x-9-1-42",
            year=2003,
            publisher="Common Knowledge"
        ),
        Reference(
            author=["Smith, J. A.", "Doe, R. B."],
            title="An example paper",
            doi="10.1234/example.2020",
            year=2020
        ),
    ]
    output = export_bibliography(refs)
    assert "Hutcheon, L." in output
    assert "Smith, J. A., & Doe, R. B." in output
    assert output.count("\n\n") == 1

def test_export_empty():
    assert export_bibliography([]) == ""

def test_export_numbered():
    refs = [
        Reference(
            author=["Hutcheon, L."],
            title="Rhetoric and competition",
            doi="10.1215/0961754x-9-1-42",
            year=2003,
        ),
        Reference(
            author=["Smith, J."],
            title="An example paper",
            doi="10.1234/example",
            year=2020,
        ),
    ]

    output = export_bibliography(refs, numbered=True)

    assert output.startswith("1. Hutcheon, L.")
    assert "\n\n2. Smith, J." in output
