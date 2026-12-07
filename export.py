from __future__ import annotations
from typing import List, Optional
from reference import Reference


def format_author_apa(author: List[str]) -> str:
    """
    Format a list of author into APA 7 style.
    Examples:
      ["Hutcheon, L."]                    → "Hutcheon, L."
      ["Smith, J. A.", "Doe, R. B."]      → "Smith, J. A., & Doe, R. B."
      ["A", "B", "C"]                     → "A, B., & C."
    """
    if not author:
        return ""

    if len(author) == 1:
        return author[0]

    if len(author) == 2:
        return f"{author[0]}, & {author[1]}"

    # 3 or more author
    return ", ".join(author[:-1]) + f", & {author[-1]}"


def format_reference_apa(ref: Reference) -> str:
    """
    Format a single Reference object as an APA 7 reference string.
    """
    parts = []

    # author
    author_str = format_author_apa(ref.author)
    if author_str:
        parts.append(author_str)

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