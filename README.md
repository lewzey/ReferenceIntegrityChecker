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
- Extra labels alongside the status:
  - **Incomplete**: the reference is missing a title, authors, year, publication or DOI
  - **Possible duplicate**: another reference in the list has the same DOI or title
- A summary of how many references need attention, and why
- A message for each reference explaining the result
- The Crossref record each reference was compared with, with any differing fields marked and a link to the source
- Manual correction of reference details on the results page
- Copy or download (.txt) the corrected reference list
- Handling of Crossref errors and timeouts
- No permanent storage of submitted references

## How it works

1. The user pastes their reference list into the submission page.
2. The backend splits and reads (parses) each reference into fields: authors, title, year, publication and DOI.
3. The user reviews what was read, and can go back and edit the list.
4. The backend looks up each reference on Crossref and compares the fields.
5. The results page shows the status of each reference and why, and the Crossref record it was compared with. The user can correct details, then copy or download the list.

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


## Hosting

The app is hosted on [Render](https://render.com) as two services, both deployed from the `main` branch. Every push to `main` redeploys them.

**Backend (Web Service)**

| Setting | Value |
| --- | --- |
| Root Directory | `backend` |
| Runtime | Python 3 |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `gunicorn main:app --bind 0.0.0.0:$PORT --timeout 120` |
| Environment variable | `PYTHON_VERSION` = `3.12.7` |
| Health Check Path | `/api/v1/health` |

`--timeout 120` matters: checking many references against Crossref can take longer than gunicorn's default of 30 seconds.

**Frontend (Static Site)**

| Setting | Value |
| --- | --- |
| Root Directory | `frontend` |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` |
| Environment variable | `NODE_VERSION` = `22` |

Add a rewrite rule so the frontend can reach the backend on the same address:

| Source | Destination | Action |
| --- | --- | --- |
| `/api/*` | `https://<backend-name>.onrender.com/api/*` | Rewrite |

The free backend sleeps after about 15 minutes without use and can take up to a minute to wake up. Open `/api/v1/health` on the backend first to wake it before a demo.

## Maintaining

**Run all checks before pushing**

```
cd frontend
npm test
npm run lint
npm run build

cd ../backend
pytest
```

**Updating dependencies**

- Frontend: `npm outdated` lists old packages. Update with `npm update`, then run the checks above.
- Backend: versions are pinned in `requirements.txt`. `pip list --outdated` lists old packages. Change the version in `requirements.txt`, run `pip install -r requirements.txt`, then run `pytest`.

**Things to keep in sync**

- The reference limit is set in both `frontend/src/utils/validation.js` and `backend/main.py` (`MAX_REFERENCES`).
- If the backend's responses change, update `frontend/src/api/client.js` (which converts them for the frontend) and `frontend/src/api/mockApi.js` (which copies them for the mock).
- How strict matching is can be changed with the settings at the top of `backend/externalBiblio.py` (`SEARCH_ROWS`, `MIN_TITLE_SIMILARITY`, `MAX_YEAR_DIFFERENCE`) and in `compareReference` in `backend/verification.py`.

## Extending

**Adding another metadata source** (e.g. OpenAlex or DataCite)

1. In `backend/externalBiblio.py`, add a lookup function that returns `(200, Reference)` when it finds a record, or `(404, message)` when it does not, like `lookupDoi` and `searchRef`.
2. Call it from `findRecord`, for example when Crossref returns 404.
3. `compareReference` in `backend/verification.py` works with any `Reference`, so it does not need changing.
4. In `frontend/src/api/client.js`, `toResult` sets the source name to Crossref. Change it to use the source the backend reports.

**Adding another input format** (e.g. BibTeX or RIS)

1. In `backend/parser.py`, add a function that turns the input into a list of `Reference` objects.
2. In the `/api/v1/parse` route in `backend/main.py`, choose the parser, for example from a `format` field in the request.
3. In the frontend, `frontend/src/utils/validation.js` counts references as one per line. Update it for the new format, and add a way to pick the format on the submission page.

**Adding a status**

1. Return it from `compareReference` in `backend/verification.py`.
2. Map it in `STATUS_NAMES` in `frontend/src/api/client.js`.
3. Add its label in `frontend/src/utils/status.js` and its colour in `frontend/src/components/StatusBadge.css`.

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
