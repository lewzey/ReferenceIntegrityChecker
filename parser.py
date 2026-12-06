from __future__ import annotations
import re
from typing import List, Tuple, Optional
from reference import Reference


# ----------------------------------------------------------------------
# Regular expressions
# ----------------------------------------------------------------------
DOI_PATTERN = re.compile(
    r"(?:https?://(?:dx\.)?doi\.org/|doi:\s*)?(10\.\d{4,9}/[-._;()/:A-Z0-9]+)",
    re.IGNORECASE,
)

# Very common APA author + year start:  Author, A. A., & Author, B. B. (2020).
APA_START = re.compile(
    r"^([A-Z][^()]+?)\s*\((\d{4}[a-z]?)\)\.",
    re.MULTILINE,
)

# Year in parentheses
YEAR_PATTERN = re.compile(r"\((\d{4})[a-z]?\)")

# Title is usually the sentence after the year, ending with a period
# (this is a heuristic – not perfect)
TITLE_AFTER_YEAR = re.compile(
    r"\(\d{4}[a-z]?\)\.\s*(.+?)\.\s*(?:https?://|doi:|$)",
    re.DOTALL | re.IGNORECASE,
)


def split_references(text: str) -> List[str]:
    """
    Split a pasted bibliography into individual reference strings.
    Strategy:
    1. Normalize line endings
    2. Split on blank lines
    3. If that produces only one block, try splitting on lines that look like
       the start of a new APA reference.
    """
    if not text or not text.strip():
        return []

    # Normalize
    text = text.replace("\r\n", "\n").replace("\r", "\n").strip()

    # First try: blank-line separated
    blocks = [b.strip() for b in re.split(r"\n\s*\n", text) if b.strip()]

    if len(blocks) > 1:
        return blocks

    # Fallback: split on lines that look like “Author, A. (Year).”
    lines = text.split("\n")
    current = []
    references = []

    for line in lines:
        line = line.strip()
        if not line:
            continue

        # Does this line look like the start of a new reference?
        if current and APA_START.match(line):
            references.append(" ".join(current).strip())
            current = [line]
        else:
            current.append(line)

    if current:
        references.append(" ".join(current).strip())

    return references


def extract_doi(text: str) -> str:
    """Return the first DOI found in the text (normalized)."""
    match = DOI_PATTERN.search(text)
    if match:
        return match.group(1).rstrip(".,;)")
    return ""


def extract_year(text: str) -> Optional[int]:
    match = YEAR_PATTERN.search(text)
    if match:
        try:
            return int(match.group(1))
        except ValueError:
            pass
    return None


def clean_authors(authors_raw: str) -> List[str]:
    """
    Turn an APA author string into a clean list of "Last, F. M." entries.
    Handles:
      - Single author:     Hutcheon, L.
      - Two authors:       Smith, J. A., & Doe, R. B.
      - Multiple authors:  Smith, J. A., Doe, R. B., & Roe, C.
    """
    if not authors_raw:
        return []

    # Normalize the final ampersand
    authors_raw = authors_raw.replace(" & ", ", ")
    authors_raw = authors_raw.replace(" and ", ", ")

    # Split on commas
    parts = [p.strip() for p in authors_raw.split(",") if p.strip()]

    authors = []
    i = 0
    while i < len(parts):
        # Last name is usually the current part
        last = parts[i]
        initials = ""

        # Look ahead for initials (they contain periods or are short)
        if i + 1 < len(parts):
            next_part = parts[i + 1]
            # Heuristic: initials contain "." or are very short
            if "." in next_part or len(next_part) <= 4:
                initials = next_part
                i += 1

        if initials:
            authors.append(f"{last}, {initials}")
        else:
            authors.append(last)
        i += 1

    return authors

def extract_authors_and_title(text: str) -> Tuple[List[str], str]:
    """
    Extract authors and title from a typical APA 7 reference string.
    Stops the title before the journal / publisher / DOI.
    """
    authors: List[str] = []
    title = ""

    # Main APA pattern: Authors (Year). Title. Journal...
    m = re.match(
        r"^(.+?)\s*\(\d{4}[a-z]?\)\.\s*(.+?)(?:\.\s+[A-Z]|\.\s*(?:https?://|doi:)|$)",
        text,
        re.DOTALL | re.IGNORECASE,
    )

    if m:
        authors_raw = m.group(1).strip()
        title = m.group(2).strip()
        authors = clean_authors(authors_raw)
        return authors, title

    # Fallback
    year_match = YEAR_PATTERN.search(text)
    if year_match:
        authors_part = text[: year_match.start()].strip(" .")
        authors = clean_authors(authors_part)

        after = text[year_match.end() :].lstrip(". ")
        # Stop at journal-like text or DOI
        title_match = re.match(
            r"(.+?)(?:\.\s+[A-Z][^.]{5,}|\.\s*(?:https?://|doi:)|$)",
            after,
            re.DOTALL,
        )
        if title_match:
            title = title_match.group(1).strip()

    return authors, title

def parse_single_reference(raw: str) -> Reference:
    """Parse one reference string into a Reference object."""
    raw = raw.strip()
    if not raw:
        return Reference(authors=[], title="", doi="", raw_text=raw)

    doi = extract_doi(raw)
    year = extract_year(raw)
    authors, title = extract_authors_and_title(raw)

    # Clean title: remove any trailing DOI fragment that leaked in
    if doi and doi in title:
        title = title.replace(doi, "").rstrip(" .")

    # Extra cleanup: if title looks like a URL, treat it as empty
    if title.lower().startswith(("http://", "https://", "doi:")):
        title = ""

    # Very light publisher extraction
    publisher = None
    pub_match = re.search(
        r"(?:In\s+)?([A-Z][^.,]{5,}?)(?:,\s*\d|\.\s*(?:https?://|doi:|$))",
        raw,
        re.IGNORECASE,
    )
    if pub_match:
        candidate = pub_match.group(1).strip()
        if candidate.lower() not in title.lower() and len(candidate) > 4:
            publisher = candidate

    return Reference(
        authors=authors,
        title=title,
        doi=doi,
        year=year,
        publisher=publisher,
        raw_text=raw,
    )


def parse_bibliography(text: str) -> List[Reference]:
    """
    Main entry point.
    Takes a pasted bibliography and returns a list of Reference objects.
    """
    raw_refs = split_references(text)
    return [parse_single_reference(r) for r in raw_refs]