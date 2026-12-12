"""
Reference matching and verification engine

The metadata lookup function is injectable so Soul's provider can be used
without changing the matching logic. The default implementation uses Crossref.
"""

from reference import Reference
from difflib import SequenceMatcher
import re
import unicodedata


def normalizeText(value) -> str:
	"""Normalize case, accents, punctuation and whitespace for comparisons."""
	value = unicodedata.normalize("NFKD", str(value or ""))
	value = "".join(char for char in value if not unicodedata.combining(char)).casefold()
	value = "".join(char if char.isalnum() else " " for char in value)
	return " ".join(value.split())

def normalize_doi(value) -> str:
	value = str(value or "").strip()
	value = re.sub(r"^https?://(dx\.)?doi\.org/", "", value, flags=re.I)
	value = re.sub(r"^doi:\s*", "", value, flags=re.I)
	## DOIs are not case sensitive, and Crossref often sends them in lowercase
	return value.rstrip(".,;)").strip().lower()


def _first(values):
	return values[0] if isinstance(values, list) and values else None


## "..." or ". . ." or "…" in front of the final author (APA 7 rule for 21 or more authors)
_ELLIPSIS = re.compile(r"^\s*(?:…|(?:\.\s*){3})\s*")


def _sameAuthor(left, right) -> bool:
	""" One name, tolerating initials and formatting differences """
	leftKey = normalizeText(left)
	rightKey = normalizeText(right)
	if (leftKey == rightKey):
		return True

	leftParts = leftKey.split()
	rightParts = rightKey.split()
	if (not leftParts or not rightParts or leftParts[0] != rightParts[0]):
		return False

	## The first token is normally the surname; remaining tokens may be initials.
	leftInitials = "".join(part[0] for part in leftParts[1:] if part)
	rightInitials = "".join(part[0] for part in rightParts[1:] if part)
	if (leftInitials and rightInitials and not (leftInitials.startswith(rightInitials) or rightInitials.startswith(leftInitials))):
		return False
	return True


def _sameList(submitted, retrieved) -> bool:
	return all(_sameAuthor(left, right) for left, right in zip(submitted, retrieved))


def _authorMatch(submitted, retrieved) -> bool:
	""" Compare author lists, allowing for "et al." and the APA 7 ellipsis """
	names = [name for name in submitted if normalizeText(name) != "et al"]
	hasEtAl = len(names) < len(submitted)
	if (not names or not retrieved):
		return False

	## "A, B, ... Z": the names before must start the list and the names after must end it
	for i, name in enumerate(names):
		if (_ELLIPSIS.match(name)):
			head = names[:i]
			tail = [_ELLIPSIS.sub("", name)] + names[i + 1:]
			return (
				len(retrieved) >= len(head) + len(tail)
				and _sameList(head, retrieved[:len(head)])
				and _sameList(tail, retrieved[-len(tail):])
			)

	## "A, B, et al.": only the names given need to match, from the start
	if (hasEtAl):
		return len(retrieved) >= len(names) and _sameList(names, retrieved[:len(names)])

	## Full list: same people in the same order
	return len(names) == len(retrieved) and _sameList(names, retrieved)


def _publisherMatch(submitted, retrieved) -> bool:
	""" Journal names often differ slightly, e.g. "Advances in ... Systems" and "Advances in ... Systems 30" """
	## Ignore volume numbers on the end, but not other words ("Nature" is not "Nature Communications")
	left = re.sub(r"( \d+)+$", "", normalizeText(submitted))
	right = re.sub(r"( \d+)+$", "", normalizeText(retrieved))
	if (not left or not right):
		return False
	return left == right or _similarity(left, right) >= 0.9


def _similarity(left, right):
	""" Returns normalised string similarity between two values """
	return SequenceMatcher(None, normalizeText(left), normalizeText(right)).ratio()


def _explain(status, mismatches, evidence, fields):
    if status == "mismatch":
        return (
            "The retrieved record conflicts with the submitted "
            f"field(s): {', '.join(mismatches)}."
        )

    if status == "possible":
        uncertain = [
            name for name, value in fields.items()
            if value is None
        ]
        return (
            "A likely candidate was found, but some fields "
            "could not be fully confirmed: "
            f"{', '.join(uncertain) if uncertain else 'metadata differences'}."
        )

    if status == "unverified":
        return "The submitted reference could not be fully verified."

    return "The submitted reference matches the retrieved metadata."

def compareReference(reference: Reference, partialRef: Reference):
	""" Compare a submitted reference dictionary with retrieved metadata """
	
	retrievedDoi = normalize_doi(partialRef.doi or "")

	rawTitle = partialRef.title
	retrievedTitle = _first(rawTitle) if isinstance(rawTitle, list) else rawTitle
	retrievedTitle = retrievedTitle or ""

	retrievedAuthors = partialRef.author or []
	retrievedYear = partialRef.year
	retrievedPublisher = partialRef.publisher or ""

	mismatches = []
	evidence = {}
	fields = {}
	
	submittedDoi = normalize_doi(reference.doi)

	if (submittedDoi and retrievedDoi):
		fields["doi"] = submittedDoi == retrievedDoi
		evidence["doi"] = retrievedDoi

		if (not fields["doi"]):
			mismatches.append("DOI does not match")
	else:
		fields["doi"] = None

	## Title
	submittedTitle = reference.title

	if (submittedTitle and retrievedTitle):
		titleSimilarity = _similarity(submittedTitle, retrievedTitle)
		fields["title"] = titleSimilarity >= 0.90
		evidence["title"] = retrievedTitle
		evidence["title_similarity"] = round(titleSimilarity, 3)

		if (not fields["title"]):
			mismatches.append("Title does not sufficiently match")
	else:
		fields["title"] = None

	## Authors
	if (reference.author is None):
		submittedAuthors = []
	else:
		submittedAuthors = reference.author

	if (submittedAuthors and retrievedAuthors):
		fields["authors"] = _authorMatch(submittedAuthors, retrievedAuthors)
		evidence["authors"] = retrievedAuthors

		if (not fields["authors"]):
			mismatches.append("Authors do not match")
	else:
		fields["authors"] = None

	## Publication year
	submittedYear = reference.year

	if (submittedYear is not None and retrievedYear is not None):
		fields["year"] = str(submittedYear) == str(retrievedYear)
		evidence["year"] = retrievedYear

		if (not fields["year"]):
			mismatches.append("Publication year does not match")
	else:
		fields["year"] = None

	## Publisher
	submittedPublisher = reference.publisher

	if (submittedPublisher and retrievedPublisher):
		fields["publisher"] = _publisherMatch(submittedPublisher, retrievedPublisher)
		evidence["publisher"] = retrievedPublisher

		if (not fields["publisher"]):
			mismatches.append("Publisher does not match")
	else:
		fields["publisher"] = None

	comparableFields = [value for value in fields.values() if value is not None]

	matchedFields = sum(comparableFields)
	totalFields = len(comparableFields)

	confidence = matchedFields / totalFields if totalFields else 0.0

	if (fields.get("doi") is False):
		status = "mismatch"
	elif (totalFields == 0):
		status = "unverified"
	elif (all(comparableFields)):
		status = "verified"
	elif (confidence >= 0.85):
		status = "possible"
	else:
		status = "mismatch"

	return {
    "status": status,
    "confidence": round(confidence, 3),
    "mismatches": mismatches,
    "evidence": evidence,
    "fields": fields,
    "source": {
        "submitted": {
            "author": reference.author,
            "title": reference.title,
            "doi": reference.doi,
            "year": reference.year,
            "publisher": reference.publisher,
        },
        "retrieved": {
            "author": partialRef.author,
            "title": partialRef.title,
            "doi": partialRef.doi,
            "year": partialRef.year,
            "publisher": partialRef.publisher,
        },
    },
    "url": partialRef.doi,
    "explanation": _explain(
        status,
        mismatches,
        evidence,
        fields
    ),
}