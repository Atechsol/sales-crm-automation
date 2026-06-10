from fastapi import APIRouter, HTTPException, Query
from typing import Optional
from ..database import get_client
from ..schemas import (
    LeadCreate,
    LeadUpdate,
    LeadStatusUpdate,
    LeadOut,
    NoteCreate,
    NoteOut,
)
from ..models import LeadStatus

router = APIRouter(prefix="/leads", tags=["leads"])
db = get_client()


@router.get("/status-counts")
def status_counts():
    counts = {}
    for status in LeadStatus:
        res = db.table("leads").select("id", count="exact").eq("status", status.value).execute()
        counts[status.value] = res.count or 0
    return counts


@router.get("", response_model=list[LeadOut])
def list_leads(
    status: Optional[LeadStatus] = Query(None),
    assigned_to: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
):
    q = db.table("leads").select("*")
    if status:
        q = q.eq("status", status.value)
    if assigned_to:
        q = q.eq("assigned_to", assigned_to)
    if search:
        q = q.ilike("name", f"%{search}%")
    res = q.order("created_at", desc=True).execute()
    return res.data


@router.post("", response_model=LeadOut, status_code=201)
def create_lead(payload: LeadCreate):
    existing = db.table("leads").select("id").eq("email", payload.email).execute()
    if existing.data:
        raise HTTPException(409, "Lead with this email already exists")
    res = db.table("leads").insert(payload.model_dump()).execute()
    return res.data[0]


@router.get("/{lead_id}", response_model=LeadOut)
def get_lead(lead_id: str):
    res = db.table("leads").select("*").eq("id", lead_id).single().execute()
    if not res.data:
        raise HTTPException(404, "Lead not found")
    return res.data


@router.patch("/{lead_id}", response_model=LeadOut)
def update_lead(lead_id: str, payload: LeadUpdate):
    data = {k: v for k, v in payload.model_dump().items() if v is not None}
    res = db.table("leads").update(data).eq("id", lead_id).execute()
    return res.data[0]


@router.patch("/{lead_id}/status", response_model=LeadOut)
def update_status(lead_id: str, payload: LeadStatusUpdate):
    lead = db.table("leads").select("status").eq("id", lead_id).single().execute()
    if not lead.data:
        raise HTTPException(404, "Lead not found")

    if payload.status == LeadStatus.LOST:
        open_review = (
            db.table("review_offers")
            .select("id")
            .eq("lead_id", lead_id)
            .is_("accepted", "null")
            .execute()
        )
        if not open_review.data:
            raise HTTPException(400, "Create a review offer before marking as lost")

    db.table("leads").update({"status": payload.status.value}).eq(
        "id", lead_id
    ).execute()
    db.table("status_logs").insert(
        {
            "lead_id": lead_id,
            "from_status": lead.data["status"],
            "to_status": payload.status.value,
            "changed_by": payload.changed_by,
            "note": payload.note,
        }
    ).execute()

    return db.table("leads").select("*").eq("id", lead_id).single().execute().data


@router.get("/{lead_id}/timeline")
def get_timeline(lead_id: str):
    logs = (
        db.table("status_logs")
        .select("*")
        .eq("lead_id", lead_id)
        .order("created_at")
        .execute()
    )
    notes = (
        db.table("notes")
        .select("*")
        .eq("lead_id", lead_id)
        .order("created_at")
        .execute()
    )
    return {"status_logs": logs.data, "notes": notes.data}


@router.post("/{lead_id}/notes", response_model=NoteOut, status_code=201)
def add_note(lead_id: str, payload: NoteCreate):
    res = (
        db.table("notes").insert({"lead_id": lead_id, **payload.model_dump()}).execute()
    )
    return res.data[0]
