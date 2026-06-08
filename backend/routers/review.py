from fastapi import APIRouter, HTTPException
from ..database import get_client
from ..schemas import ReviewOfferCreate, ReviewOfferUpdate, ReviewOfferOut

router = APIRouter(prefix="/leads", tags=["review"])
db = get_client()


@router.get("/{lead_id}/review", response_model=list[ReviewOfferOut])
def list_reviews(lead_id: str):
    res = (
        db.table("review_offers")
        .select("*")
        .eq("lead_id", lead_id)
        .order("created_at", desc=True)
        .execute()
    )
    return res.data


@router.post("/{lead_id}/review", response_model=ReviewOfferOut, status_code=201)
def create_review(lead_id: str, payload: ReviewOfferCreate):
    lead = db.table("leads").select("id", "status").eq("id", lead_id).single().execute()
    if not lead.data:
        raise HTTPException(404, "Lead not found")
    if lead.data["status"] not in ("proposal", "review"):
        raise HTTPException(400, "Review offer only valid at Proposal or Review stage")

    data = payload.model_dump()
    if data.get("offer_expiry"):
        data["offer_expiry"] = data["offer_expiry"].isoformat()

    res = db.table("review_offers").insert({"lead_id": lead_id, **data}).execute()

    db.table("leads").update({"status": "review"}).eq("id", lead_id).execute()
    db.table("status_logs").insert(
        {
            "lead_id": lead_id,
            "from_status": lead.data["status"],
            "to_status": "review",
            "note": f"Review offer created: {payload.revised_terms or 'see offer'}",
        }
    ).execute()

    return res.data[0]


@router.patch("/{lead_id}/review/{offer_id}", response_model=ReviewOfferOut)
def resolve_review(lead_id: str, offer_id: str, payload: ReviewOfferUpdate):
    res = (
        db.table("review_offers")
        .update({"accepted": payload.accepted})
        .eq("id", offer_id)
        .eq("lead_id", lead_id)
        .execute()
    )
    if not res.data:
        raise HTTPException(404, "Review offer not found")

    new_status = "won" if payload.accepted else "lost"
    db.table("leads").update({"status": new_status}).eq("id", lead_id).execute()
    db.table("status_logs").insert(
        {
            "lead_id": lead_id,
            "from_status": "review",
            "to_status": new_status,
            "note": f"Review offer {'accepted' if payload.accepted else 'rejected'}",
        }
    ).execute()

    return res.data[0]
