# Reference Integrity Checker

The Reference Integrity Checker helps writers review the references in a research document. Users paste their reference list, and the system checks each reference against bibliographic metadata from [Crossref](https://www.crossref.org/), comparing the title, authors, year, publication and DOI with the records it finds.

The system points out incomplete references, possible errors and references it cannot confidently match. It is a tool to help users **review** their citations. It does not decide whether a reference is genuine or fabricated: a reference that cannot be found may simply not be indexed by Crossref.

**Live site:** https://referenceintegritychecker.onrender.com/

## Features

- Paste a reference list as plain text (APA 7, one reference per line)
- Input checks before submitting: empty input, a limit of 30 references and 50,000 characters, and references with no year
- Preview of what was read from each reference before it is checked, with missing details pointed out
- Lookup of each reference in Crossref, by DOI or by title and authors
- Supports journal articles and conference papers, and author lists that use "et al." or the APA 7 ". . ." before the last author
- Clear status for each reference:
  - **Confirmed match**: the details agree with a confidently matched record
  - **Possible match**: a likely record was found, but needs review
  - **Mismatch**: a likely record was found, but some details differ
  - **Not located**: no matching record was found in Crossref
  - **Verification unavailable**: the reference did not have enough details to look up
- A summary of how many references need attention, and why
- A message for each reference explaining the result, with a link to its DOI
- Manual correction of reference details on the results page
- Handling of Crossref errors and timeouts
- No permanent storage of submitted references

## How it works

1. The user pastes their reference list into the submission page.
2. The backend splits and reads (parses) each reference into fields: authors, title, year, publication and DOI.
3. The user reviews what was read, and can go back and edit the list.
4. The backend looks up each reference on Crossref and compares the fields.
5. The results page shows the status of each reference and why, and lets the user correct its details.

## Tech stack

| Part | Technology |
| --- | --- |
| Frontend | React (JavaScript) with Vite |
| Backend | Python, Flask |
| Communication | REST API with JSON |
| Metadata provider | Crossref REST API |
| Data storage | None. References are processed only while a request is running |
| Testing | Vitest and React Testing Library (frontend), Pytest (backend) |

## Architecture

The project is a modular monolith: one React frontend and one Flask backend, with the backend split into separate modules:

| Module | Purpose |
| --- | --- |
| `parser.py` | Reads pasted text into structured references |
| `externalBiblio.py` | Looks references up on Crossref |
| `verification.py` | Compares a reference with the Crossref record |
| `export.py` | Formats the bibliography |

| Endpoint | Purpose |
| --- | --- |
| `POST /api/v1/parse` | Turns pasted text into structured references |
| `POST /api/v1/export` | Looks up references on Crossref, compares them and returns the results with a formatted bibliography |
| `GET /api/v1/health` | Health check |

## Repository structure

```
frontend/    React application (submission page, preview, results page)
backend/     Flask application (parsing, Crossref lookup, verification)
```

## Running the frontend

Requires [Node.js](https://nodejs.org/) 20 or newer.

```
cd frontend
npm install
npm run dev
```

Open the address it prints, usually http://localhost:5173.

The frontend talks to the **real Flask backend** by default, so start the backend first (see below). Requests to `/api` are forwarded to http://localhost:8000.

Other commands, run from the `frontend` folder:

| Command | What it does |
| --- | --- |
| `npm test` | Runs the frontend tests |
| `npm run build` | Builds the production version into `frontend/dist` |
| `npm run lint` | Checks the code with oxlint |

To work on the frontend without the backend, use the mock instead. Create `frontend/.env.development.local` (not committed) containing:

```
VITE_USE_MOCK_API=true    # fake responses in the browser
```

With the mock on, put one of these words in a reference to test other results:

| Word | Result |
| --- | --- |
| `MOCK_NETWORK_ERROR` | Network error when previewing |
| `MOCK_SERVER_ERROR` | Server error when previewing |
| `MOCK_NOT_FOUND` | Not located |
| `MOCK_MISMATCH` | Mismatch |
| `MOCK_UNAVAILABLE` | Verification unavailable |
| `MOCK_VERIFY_ERROR` | Server error when checking |

## Running the backend

Requires [Python 3](https://www.python.org/). On Windows, use `py` instead of `python` if `python` is not found.

```
cd backend
python -m venv venv
venv\Scripts\activate        # Windows. On Mac/Linux: source venv/bin/activate
pip install -r requirements.txt
python main.py
```

It runs on http://localhost:8000. Check it with http://localhost:8000/api/v1/health.

Run the backend tests from the `backend` folder with `pytest`. The tests do not call the real Crossref, so they work without the internet.


## AI Disclosure

There has been AI assistance throughout the developement of this project. 
  - Assistance with website styling
  - Assistance with overlooking test cases
  - Assistance with merging front-end and back-end features
  - Explained concepts we were unfamiliar with
  - Gave suggestions on which pieces of code could be made more efficient

### How AI-generated code was verified
1. **Reading and understanding:** We read every generated code before committing, and asked for an explanation of anything unclear. No code was pushed that we could not understand.
2. **Automated tests:** We planned,  created, and ran tests that we then asked for any missing details that we could have missed. 
3. **Checking the tests themselves:** We broke the code on purpose (for example changing `>`
   to `>=` on the reference limit) and confirmed the matching test failed.
4. **Linting and building:** ran the linter and a production build with no errors.
5. **Manual testing:** used the app in the browser, including every mock error.
