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

# Conference papers: Title. In Proceedings of the Conference (pp. 9–15).
# Also handles titles ending in a closing quote: Defining “gamification.” In ...
CONFERENCE_PATTERN = re.compile(
    r'\.\s*["”]?\s+In\s+'
    r'(.+?)'
    r'(?=\s*\(pp?\.\s*|\.\s*(?:https?://|doi:|$)|$)',
    re.IGNORECASE | re.DOTALL,
)


def split_references(text: str) -> List[str]:
    """
    Split a pasted bibliography into individual reference strings.
    Expects one reference per line.
    """
    if not text or not text.strip():
        return []

    text = text.replace("\r\n", "\n").replace("\r", "\n").strip()
    
    # One reference per line
    return [line.strip() for line in text.split("\n") if line.strip()]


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


def clean_author(author: str) -> List[str]:
    """
    Turn an APA author string into a clean list of "Last, F. M." entries.
    Handles:
      - Single author:     Hutcheon, L.
      - Two author:       Smith, J. A., & Doe, R. B.
      - Multiple author:  Smith, J. A., Doe, R. B., & Roe, C.
    """
    if not author:
        return []

    # Normalize the final ampersand
    author = author.replace(" & ", ", ")
    author = author.replace(" and ", ", ")

    # Split on commas
    parts = [p.strip() for p in author.split(",") if p.strip()]

    author = []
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
            author.append(f"{last}, {initials}")
        else:
            author.append(last)
        i += 1

    return author


def extract_author_and_title(text: str) -> Tuple[List[str], str]:
    """
    Extract author and title from a typical APA 7 reference string.
    Supports references with or without publication years.
    """
    author: List[str] = []
    title = ""

    # Handle conference papers before standard APA parsing
    year_match = YEAR_PATTERN.search(text)
    if year_match:
        after_year = text[year_match.end():].lstrip(". ")
        conference_match = CONFERENCE_PATTERN.search(after_year)

        if conference_match:
            author_part = text[:year_match.start()].strip()
            author = clean_author(author_part)
            title = after_year[:conference_match.start()].strip()

            # Keep the closing quote
            separator = conference_match.group(0)
            if separator.startswith('.”'):
                title += '”'
            elif separator.startswith('."'):
                title += '"'

            return author, title

    # Main APA pattern: author (Year). Title. Journal...
    m = re.match(
        r"^(.+?)\s*\(\d{4}[a-z]?\)\.\s*(.+?)(?:\.\s+[A-Z]|\.\s*(?:https?://|doi:)|$)",
        text,
        re.DOTALL | re.IGNORECASE,
    )

    if m:
        author = clean_author(m.group(1).strip())
        title = m.group(2).strip()
        return author, title

    # Fallback for references WITH a year
    year_match = YEAR_PATTERN.search(text)

    if year_match:
        author_part = text[:year_match.start()].strip(" .")
        author = clean_author(author_part)

        after = text[year_match.end():].lstrip(". ")

        title_match = re.match(
            r"(.+?)(?:\.\s+[A-Z][^.]{5,}|\.\s*(?:https?://|doi:)|$)",
            after,
            re.DOTALL,
        )

        if title_match:
            title = title_match.group(1).strip()

        return author, title

    #Fallback for references WITHOUT a year
    no_year_match = re.match(
        r"^(.+?)\.\s+(.+?)(?:\.\s*(?:https?://|doi:)|$)",
        text,
        re.DOTALL | re.IGNORECASE,
    )

    if no_year_match:
        author_part = no_year_match.group(1).strip()
        title = no_year_match.group(2).strip()

        author = clean_author(author_part)

    return author, title


def parse_single_reference(raw: str) -> Reference:
    """Parse one reference string into a Reference object."""
    raw = raw.strip()
    if not raw:
        return Reference(author=[], title="", doi="", raw_text=raw)

    doi = extract_doi(raw)
    year = extract_year(raw)
    author, title = extract_author_and_title(raw)

    # Clean title: remove any trailing DOI fragment that leaked in
    if doi and doi in title:
        title = title.replace(doi, "").rstrip(" .")

    # Extra cleanup: if title looks like a URL, treat it as empty
    if title.lower().startswith(("http://", "https://", "doi:")):
        title = ""

    # Extract publication or publisher
    publisher = None
    conference_match = CONFERENCE_PATTERN.search(raw)

    if conference_match:
        # Conference proceedings
        publisher = conference_match.group(1).strip()
    else:
        # Journals and books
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
        author=author,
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