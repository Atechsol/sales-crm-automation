from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime
from .models import LeadStatus, ReminderChannel

# ── Leads ────────────────────────────────────────────────────────────────────


class LeadCreate(BaseModel):
    name: str
    email: EmailStr
    company: str
    phone: Optional[str] = None
    assigned_to: Optional[str] = None
    source: Optional[str] = None


class LeadUpdate(BaseModel):
    name: Optional[str] = None
    company: Optional[str] = None
    phone: Optional[str] = None
    assigned_to: Optional[str] = None


class LeadStatusUpdate(BaseModel):
    status: LeadStatus
    note: Optional[str] = None
    changed_by: Optional[str] = None


class LeadOut(BaseModel):
    id: str
    name: str
    email: str
    company: str
    phone: Optional[str]
    status: LeadStatus
    assigned_to: Optional[str]
    source: Optional[str]
    created_at: datetime
    updated_at: datetime


# ── Reminders ────────────────────────────────────────────────────────────────


class ReminderCreate(BaseModel):
    channel: ReminderChannel = ReminderChannel.EMAIL
    interval_hours: int = 24


class ReminderUpdate(BaseModel):
    channel: Optional[ReminderChannel] = None
    interval_hours: Optional[int] = None
    is_active: Optional[bool] = None


class ReminderOut(BaseModel):
    id: str
    lead_id: str
    channel: ReminderChannel
    interval_hours: int
    last_fired_at: Optional[datetime]
    next_due_at: Optional[datetime]
    is_active: bool


# ── Review offer ─────────────────────────────────────────────────────────────


class ReviewOfferCreate(BaseModel):
    counter_price: Optional[float] = None
    revised_terms: Optional[str] = None
    offer_expiry: Optional[datetime] = None


class ReviewOfferUpdate(BaseModel):
    accepted: bool


class ReviewOfferOut(BaseModel):
    id: str
    lead_id: str
    counter_price: Optional[float]
    revised_terms: Optional[str]
    offer_expiry: Optional[datetime]
    accepted: Optional[bool]
    created_at: datetime


# ── Notes ────────────────────────────────────────────────────────────────────


class NoteCreate(BaseModel):
    body: str
    created_by: Optional[str] = None


class NoteOut(BaseModel):
    id: str
    lead_id: str
    body: str
    created_by: Optional[str]
    created_at: datetime


# ── Import ───────────────────────────────────────────────────────────────────


class ImportResult(BaseModel):
    imported: int
    skipped: int
    errors: list[str] = []
