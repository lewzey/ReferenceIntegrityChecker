# Access external citation database and attempt to find correlated citation to given information
#
# Input in the form of reference
#   Minimum Info:
#       DOI, or
#       Author's name and title of work
#
# Output:
# (200, reference in the form of reference)
# (404, "No matches in database")
# (other status, error text) when Crossref itself fails

from difflib import SequenceMatcher
from urllib.parse import quote
import re

import requests
from reference import Reference

# Future additions can add more biblios
EXTERNAL_BIBLIO = 'https://api.crossref.org/v1/works'

# Crossref asks automated clients to say who they are
HEADERS = {"User-Agent": "ReferenceIntegrityChecker/1.0 (university project)"}
TIMEOUT_SECONDS = 15

# How many search results to look through, and how close a title must be to count
SEARCH_ROWS = 5
MIN_TITLE_SIMILARITY = 0.85
MAX_YEAR_DIFFERENCE = 1  # Online and print editions can be a year apart

SELECT_FIELDS = "author,issued,published,title,publisher,container-title,DOI"


# Finds the Crossref record for a reference.
# Uses the DOI when there is one. If the DOI isn't registered (a typo or made up),
# falls back to searching by author and title so the DOI mismatch can be reported.
def findRecord(ref: Reference):
    if ref.doi:
        status, result = lookupDoi(ref.doi)
        if status != 404:
            return (status, result)

    if ref.author and ref.title:
        return searchRef(ref)

    return (404, "No matches in database")


# Looks a DOI up through crossref API /works/{doi}
def lookupDoi(doi: str):
    response = requests.get(
        f"{EXTERNAL_BIBLIO}/{quote(doi, safe='/')}",
        headers=HEADERS,
        timeout=TIMEOUT_SECONDS,
    )
    if response.status_code == 404:
        return (404, "DOI not found")
    if response.status_code != 200:                             #server error
        return (response.status_code, response.text)
    return (200, toReference(response.json()["message"]))


# Takes a reference and returns completed reference data
# Input: referenceClass, potentially incomplete reference
# Output: referenceClass, Completed reference with full fields
# Currently search through crossref api using author and title as querys
def searchRef(ref: Reference):
    params = {
        # One string, as a list would be sent as several separate parameters
        "query.author": "; ".join(ref.author),
        "query.title": ref.title,
        "select": SELECT_FIELDS,
        "rows": SEARCH_ROWS,
    }

    response = requests.get(
        EXTERNAL_BIBLIO, params=params, headers=HEADERS, timeout=TIMEOUT_SECONDS
    )

    if response.status_code != 200:                             #server error
        return(response.status_code, response.text)
    data = response.json()

    best = None
    bestScore = 0.0
    for item in data["message"].get("items", []):           #go through the top results
        candidate = toReference(item)
        score = titleSimilarity(ref.title, candidate.title)
        if score < MIN_TITLE_SIMILARITY:
            continue
        # A copy or reprint from another year is not the same work
        if ref.year and candidate.year and abs(int(ref.year) - int(candidate.year)) > MAX_YEAR_DIFFERENCE:
            continue
        if ref.year and candidate.year and int(ref.year) == int(candidate.year):
            score += 0.05  # Prefer the exact year when titles are equally close
        if score > bestScore:
            best, bestScore = candidate, score

    if best is None:                                            #return no valid reference
        return(404, "No matches in database")
    return (200, best)


# Turns one Crossref record into a Reference
def toReference(item) -> Reference:
    titles = item.get("title") or [""]
    containers = item.get("container-title") or []
    return Reference(
        processAuthors(item),
        titles[0],
        item.get("DOI", ""),
        recordYear(item),
        # The parser's "publisher" is the journal or book series, which Crossref
        # calls container-title. Its "publisher" is the company, e.g. Springer.
        containers[0] if containers else item.get("publisher"),
    )


# Filters out date information for year. "issued" is the earliest of print and online.
def recordYear(item):
    for key in ("issued", "published"):
        parts = (item.get(key) or {}).get("date-parts") or []
        if parts and parts[0] and parts[0][0]:
            return parts[0][0]
    return None

# Estimates how close left title is to right title
# Used for calculation of likelihood of reference being correct
def titleSimilarity(left, right) -> float:
    def clean(text):
        return re.sub(r"[^a-z0-9 ]", "", " ".join((text or "").lower().split()))
    return SequenceMatcher(None, clean(left), clean(right)).ratio()


# takes in a JSON dict with a list of authors info in it
# returns a list of authors from the list in the format
# Last Name, First Initial
# Some records only have a family name or an organisation name, so allow for those
def processAuthors(item):
    authors = []
    for name in item.get("author") or []:
        family = (name.get("family") or "").strip()
        given = (name.get("given") or "").strip()
        if family and given:
            authors.append(f"{family}, {given[0]}.")
        elif family:
            authors.append(family)
        elif name.get("name"):
            authors.append(name["name"].strip())
    return authors
