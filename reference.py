from __future__ import annotations
from typing import List, Optional
import re


class Reference:
    """
    Structured representation of a bibliographic reference.
    
    Required fields: authors, title, doi
    Optional fields: year, publisher
    """

    def __init__(
        self,
        authors: List[str],
        title: str,
        doi: str,
        year: Optional[int] = None,
        publisher: Optional[str] = None,
        raw_text: Optional[str] = None,
    ):
        # Basic cleaning
        self.authors = [a.strip() for a in authors if a and a.strip()]
        self.title = title.strip() if title else ""
        self.doi = self._normalize_doi(doi)
        self.year = year
        self.publisher = publisher.strip() if publisher else None
        self.raw_text = raw_text  # original string (useful for debugging / UI)

    # ------------------------------------------------------------------
    # Validation helpers
    # ------------------------------------------------------------------
    def is_complete(self) -> bool:
        """A reference is considered complete when it has authors, title and DOI."""
        return bool(self.authors) and bool(self.title) and bool(self.doi)

    def missing_fields(self) -> List[str]:
        missing = []
        if not self.authors:
            missing.append("authors")
        if not self.title:
            missing.append("title")
        if not self.doi:
            missing.append("doi")
        return missing

    # ------------------------------------------------------------------
    # Utility methods
    # ------------------------------------------------------------------
    @staticmethod
    def _normalize_doi(doi: Optional[str]) -> str:
        """Strip common prefixes and whitespace from a DOI."""
        if not doi:
            return ""
        doi = doi.strip()
        # Remove common prefixes people paste
        doi = re.sub(r"^(https?://)?(dx\.)?doi\.org/", "", doi, flags=re.IGNORECASE)
        doi = re.sub(r"^doi:\s*", "", doi, flags=re.IGNORECASE)
        return doi.strip()

    def to_dict(self) -> dict:
        """Useful for JSON serialization (API responses)."""
        return {
            "authors": self.authors,
            "title": self.title,
            "doi": self.doi,
            "year": self.year,
            "publisher": self.publisher,
            "is_complete": self.is_complete(),
            "missing_fields": self.missing_fields(),
        }

    def __repr__(self) -> str:
        return (
            f"Reference(authors={self.authors!r}, title={self.title!r}, "
            f"doi={self.doi!r}, year={self.year}, publisher={self.publisher!r})"
        )

    def __eq__(self, other: object) -> bool:
        if not isinstance(other, Reference):
            return NotImplemented
        return (
            self.authors == other.authors
            and self.title == other.title
            and self.doi == other.doi
            and self.year == other.year
            and self.publisher == other.publisher
        )


# ------------------------------------------------------------------
# Quick manual check (optional)
# ------------------------------------------------------------------
if __name__ == "__main__":
    ref = Reference(
        authors=["Hutcheon, L."],
        title="Rhetoric and Competition",
        doi="10.1215/0961754x-9-1-42",
        year=2003,
        publisher="Common Knowledge",
    )
    print(ref)
    print("Complete?", ref.is_complete())
    print(ref.to_dict())