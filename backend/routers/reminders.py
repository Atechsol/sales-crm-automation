from fastapi import APIRouter, HTTPException
from datetime import datetime, timedelta
from ..database import get_client
from ..schemas import ReminderCreate, ReminderUpdate, ReminderOut

router = APIRouter(prefix="/leads", tags=["reminders"])
db = get_client()


def _next_due(interval_hours: int) -> str:
    return (datetime.utcnow() + timedelta(hours=interval_hours)).isoformat()


@router.get("/{lead_id}/reminders", response_model=list[ReminderOut])
def list_reminders(lead_id: str):
    res = db.table("reminders").select("*").eq("lead_id", lead_id).execute()
    return res.data


@router.post("/{lead_id}/reminders", response_model=ReminderOut, status_code=201)
def create_reminder(lead_id: str, payload: ReminderCreate):
    lead = db.table("leads").select("id").eq("id", lead_id).single().execute()
    if not lead.data:
        raise HTTPException(404, "Lead not found")

    res = (
        db.table("reminders")
        .insert(
            {
                "lead_id": lead_id,
                "channel": payload.channel.value,
                "interval_hours": payload.interval_hours,
                "next_due_at": _next_due(payload.interval_hours),
                "is_active": True,
            }
        )
        .execute()
    )
    return res.data[0]


@router.patch("/{lead_id}/reminders/{reminder_id}", response_model=ReminderOut)
def update_reminder(lead_id: str, reminder_id: str, payload: ReminderUpdate):
    data = {k: v for k, v in payload.model_dump().items() if v is not None}
    if "channel" in data:
        data["channel"] = data["channel"].value
    if "interval_hours" in data:
        data["next_due_at"] = _next_due(data["interval_hours"])
    res = (
        db.table("reminders")
        .update(data)
        .eq("id", reminder_id)
        .eq("lead_id", lead_id)
        .execute()
    )
    if not res.data:
        raise HTTPException(404, "Reminder not found")
    return res.data[0]


@router.delete("/{lead_id}/reminders/{reminder_id}", status_code=204)
def delete_reminder(lead_id: str, reminder_id: str):
    db.table("reminders").delete().eq("id", reminder_id).eq(
        "lead_id", lead_id
    ).execute()
