from fastapi import APIRouter, Header, HTTPException, Request
import os
import uuid
from ..database import get_client

router = APIRouter(prefix="/webhooks", tags=["webhooks"])
db = get_client()

WEBHOOK_SECRET = os.environ.get("SHEET_WEBHOOK_SECRET", "")

COLUMN_ALIASES = {
    "lead_name": "name",
    "full_name": "name",
    "email_address": "email",
    "lead_source": "source",
    "organisation": "company",
    "phone_number": "phone",
}


@router.post("/sheet")
async def sheet_webhook(request: Request, x_crm_secret: str = Header(None)):
    if WEBHOOK_SECRET and x_crm_secret != WEBHOOK_SECRET:
        raise HTTPException(401, "Invalid secret")

    body = await request.json()
    row = body.get("row", body)

    row = {k.strip().lower().replace(" ", "_"): v for k, v in row.items()}
    row = {COLUMN_ALIASES.get(k, k): v for k, v in row.items()}

    name = str(row.get("name", "") or "").strip()
    email = str(row.get("email", "") or "").strip().lower()

    if not name and not email:
        raise HTTPException(400, "name or email required")

    if not name:
        name = email.split("@")[0]

    if not email:
        email = f"noemail_{uuid.uuid4().hex[:10]}@import.local"

    existing = db.table("leads").select("id").eq("email", email).execute()
    if existing.data:
        return {"action": "skipped", "reason": "email exists"}

    try:
        db.table("leads").insert({
            "name": name,
            "email": email,
            "company": str(row.get("company", "") or ""),
            "phone": str(row["phone"]) if row.get("phone") else None,
            "source": str(row["source"]) if row.get("source") else None,
            "assigned_to": str(row["assigned_to"]) if row.get("assigned_to") else None,
            "status": str(row.get("status", "new")),
        }).execute()
        return {"action": "created"}
    except Exception as e:
        raise HTTPException(500, str(e))
