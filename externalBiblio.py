# Access external citation database and attempt to find correlated citation to given information
#
# Input in the form of reference
#   Minimum Info:
#       Author's name
#       Title of work
#
# Output:
# (200, reference in the form of reference)
# (404, "No matches in database")

import requests
from reference import Reference

# Future additions can add more biblios
EXTERNAL_BIBLIO = 'https://api.crossref.org/v1/works'

# Takes a reference and returns completed reference data
# Input: referenceClass, potentially incomplete reference
# Output: referenceClass, Completed reference with full fields
# Currently search through crossref api
def searchRef (ref:Reference):
    params = {
        "query.author": ref.author,
        "query.title": ref.title,
        "select": "author,published,title,publisher,DOI",
        "rows": 1
    }

    response = requests.get(EXTERNAL_BIBLIO, params=params)

    if response.status_code != 200:                             #server error
        return(response.status_code, response.text)
    data = response.json()
    if (data["message"]["total-results"] == 0):             #return no valid reference
        return(404, "No matches in database")
    for item in data["message"]["items"]:                   #potentially go through multiple references
        authors = processAuthors(item)
        year = item["published"]["date-parts"][0][0]
        fullRef = Reference(
            authors,
            item["title"][0],
            item["DOI"],
            year,
            item["publisher"]
        )
    return (200,fullRef)

# takes in a JSON dict with a list of authors info in it
# returns a list of authors from the list in the format
# Last Name, First Initial
def processAuthors(item):
    authors = []
    for name in item["author"]:
        authors.append(f"{name["family"]}, {name["given"][0]}.")
    return authors
