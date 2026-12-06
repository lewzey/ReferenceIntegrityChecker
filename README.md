# Reference Integrity Checker

The Reference Integrity Checker helps writers review the references in a research document. Users paste their reference list, and the system checks each reference against bibliographic metadata from [Crossref](https://www.crossref.org/), comparing the title, authors, year, publication and DOI with the records it finds.

The system flags incomplete references, possible errors, duplicates and references it cannot confidently match. It is a tool to help users **review** their citations. It does not decide whether a reference is genuine or fabricated: a reference that cannot be found may simply be missing from the connected sources.

## Features

- Paste a reference list as plain text (APA 7, one reference per line)
- Input checks before submitting: empty input, size limits and references with no year
- Preview of what was read from each reference before it is checked
- Lookup of each reference in Crossref, by DOI or by title and authors
- Clear status for each reference:
  - **Confirmed match**: the details agree with a confidently matched record
  - **Possible match**: a likely record was found, but needs review
  - **Mismatch**: a likely record was found, but some details differ
  - **Not located**: no confident match was found in the connected sources
  - **Verification unavailable**: the lookup could not be completed because of a service problem
- Extra flags that can appear alongside any status: **incomplete** (important fields missing) and **possible duplicate**
- Side-by-side view of the submitted details and the retrieved record, with a link to the source
- Manual correction of reference details, and export of the corrected bibliography
- Handling of Crossref errors, timeouts and rate limits
- No permanent storage of submitted references

## How it works

1. The user pastes their reference list into the submission page.
2. The backend splits and reads (parses) each reference into fields: authors, title, year, publication and DOI.
3. The user reviews what was read, and can go back and edit the list.
4. The backend looks up each reference on Crossref and compares the fields.
5. The results page shows the status of each reference, the record it was compared with, and lets the user correct and export the list.

## Tech stack

| Part | Technology |
| --- | --- |
| Frontend | React (JavaScript) with Vite |
| Backend | Python, Flask |
| Communication | REST API with JSON |
| Metadata provider | Crossref REST API |
| Data storage | None. References are processed only while a request is running |
| Testing | Vitest and React Testing Library (frontend), Pytest (backend) |
| CI | GitHub Actions |

## Architecture

The project is a modular monolith: one React frontend and one Flask backend, with the backend split into separate modules for parsing and export, metadata lookup, and verification.

| Endpoint | Purpose |
| --- | --- |
| `POST /api/parse` | Turns pasted text into structured references |
| `POST /api/verify` | Looks up references on Crossref and compares them |
| `POST /api/export` | Generates the corrected bibliography for download |
| `GET /api/health` | Health check for deployment (optional) |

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

The frontend uses a **mock backend** by default, so it works without Flask running. This is controlled by `frontend/.env.development`:

```
VITE_USE_MOCK_API=true    # fake responses in the browser
VITE_USE_MOCK_API=false   # real Flask backend on http://localhost:5000
```

Other commands:

| Command | What it does |
| --- | --- |
| `npm run build` | Builds the production version into `frontend/dist` |
| `npm run lint` | Checks the code with oxlint |

## Still to add

- [ ] **Backend setup:** installing Python dependencies and running Flask (Persons 3, 4, 5)
- [ ] **Configuration:** environment variables for the backend, such as the Crossref contact email (Person 4)
- [ ] **Testing instructions:** running the frontend and backend tests (everyone)
- [ ] **CI:** what GitHub Actions checks on each push and pull request (Person 4)
- [ ] **API documentation:** request and response formats for each endpoint (Person 3 for parse and export, Person 5 for verify)
- [ ] **Reference data model:** the fields of a reference and how missing values are shown (Person 3)
- [ ] **Matching and statuses:** how references are matched, confidence rules and known limitations (Person 5)
- [ ] **Architecture diagram** (Person 4)
- [ ] **Privacy and data retention:** what is stored, what is sent to Crossref and what is deleted (Person 3)
- [ ] **Hosting and deployment** instructions (Person 4)
- [ ] **Maintaining and extending:** adding citation styles, input formats or metadata providers (everyone)
- [ ] **Design decisions and trade-offs**, or a link to the design document (everyone)
- [ ] **Prioritized feature list**, with what is out of scope (everyone)
- [ ] **Team members and responsibilities**
- [ ] **Use of AI tools**, if the course requires it to be disclosed
