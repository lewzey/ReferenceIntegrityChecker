from __future__ import annotations

from typing import List, Optional
from fastapi import FastAPI, APIRouter, HTTPException, status
from pydantic import BaseModel, Field
from reference import Reference
from parser import parse_bibliography
from export import export_bibliography

app = FastAPI(
    title="Reference Integrity Checker – Parsing & Export API",
    version="1.0.0",
)

# Versioned API router
api_v1 = APIRouter(prefix="/api/v1", tags=["Parsing & Export"])


# -------------------- Pydantic models --------------------
class ParseRequest(BaseModel):
    text: str = Field(..., min_length=1)


class ReferenceOut(BaseModel):
    authors: List[str]
    title: str
    doi: str
    year: Optional[int] = None
    publisher: Optional[str] = None
    is_complete: bool
    missing_fields: List[str]
    raw_text: Optional[str] = None

    @classmethod
    def from_reference(cls, ref: Reference) -> "ReferenceOut":
        return cls(
            authors=ref.authors,
            title=ref.title,
            doi=ref.doi,
            year=ref.year,
            publisher=ref.publisher,
            is_complete=ref.is_complete(),
            missing_fields=ref.missing_fields(),
            raw_text=ref.raw_text,
        )


class ParseResponse(BaseModel):
    count: int
    references: List[ReferenceOut]
    message: str


class ExportRequest(BaseModel):
    references: List[ReferenceOut]
    numbered: bool = False


class ExportResponse(BaseModel):
    bibliography: str
    count: int


# -------------------- Routes --------------------
@api_v1.get("/")
def root():
    return {
        "service": "Reference Integrity Checker – Person 3",
        "version": "v1",
        "endpoints": [
            "POST /api/v1/parse",
            "POST /api/v1/export",
            "GET  /api/v1/health",
        ],
    }


@api_v1.get("/health")
def health():
    return {"status": "ok"}


@api_v1.post("/parse", response_model=ParseResponse)
def parse_references(payload: ParseRequest):
    text = payload.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Input text cannot be empty.")

    try:
        refs = parse_bibliography(text)
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Failed to parse: {str(e)}")

    if not refs:
        raise HTTPException(status_code=400, detail="No references could be extracted.")

    return ParseResponse(
        count=len(refs),
        references=[ReferenceOut.from_reference(r) for r in refs],
        message=f"Successfully parsed {len(refs)} reference(s).",
    )


@api_v1.post("/export", response_model=ExportResponse)
def export_references(payload: ExportRequest):
    if not payload.references:
        raise HTTPException(status_code=400, detail="No references provided.")

    refs = [
        Reference(
            authors=item.authors,
            title=item.title,
            doi=item.doi,
            year=item.year,
            publisher=item.publisher,
            raw_text=item.raw_text,
        )
        for item in payload.references
    ]

    bibliography = export_bibliography(refs, numbered=payload.numbered)

    return ExportResponse(bibliography=bibliography, count=len(refs))


# Register the router
app.include_router(api_v1)