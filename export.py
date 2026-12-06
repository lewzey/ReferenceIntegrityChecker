from __future__ import annotations
from typing import List, Optional
from reference import Reference


def format_authors_apa(authors: List[str]) -> str:
    """
    Format a list of authors into APA 7 style.
    Examples:
      ["Hutcheon, L."]                    → "Hutcheon, L."
      ["Smith, J. A.", "Doe, R. B."]      → "Smith, J. A., & Doe, R. B."
      ["A", "B", "C"]                     → "A, B., & C."
    """
    if not authors:
        return ""

    if len(authors) == 1:
        return authors[0]

    if len(authors) == 2:
        return f"{authors[0]}, & {authors[1]}"

    # 3 or more authors
    return ", ".join(authors[:-1]) + f", & {authors[-1]}"


def format_reference_apa(ref: Reference) -> str:
    """
    Format a single Reference object as an APA 7 reference string.
    """
    parts = []

    # Authors
    authors_str = format_authors_apa(ref.authors)
    if authors_str:
        parts.append(authors_str)

    # Year
    if ref.year:
        parts.append(f"({ref.year}).")
    else:
        parts.append("(n.d.).")          # APA uses n.d. for no date

    # Title (sentence case is ideal, but we keep whatever the user has)
    if ref.title:
        # Ensure title ends with a period if it doesn't already
        title = ref.title.rstrip(". ")
        parts.append(f"{title}.")

    # Publisher / container
    if ref.publisher:
        parts.append(f"{ref.publisher}.")

    # DOI (prefer https://doi.org/ form)
    if ref.doi:
        parts.append(f"https://doi.org/{ref.doi}")

    return " ".join(parts)


def export_bibliography(references: List[Reference], *, numbered: bool = False) -> str:
    """
    Convert a list of Reference objects into a clean APA 7 bibliography.
    
    Args:
        references: List of Reference objects
        numbered: If True, prefix each entry with 1. 2. 3. ...
    
    Returns:
        A single string ready to be displayed or downloaded.
    """
    if not references:
        return ""

    lines = []
    for i, ref in enumerate(references, start=1):
        formatted = format_reference_apa(ref)
        if numbered:
            lines.append(f"{i}. {formatted}")
        else:
            lines.append(formatted)

    return "\n\n".join(lines)