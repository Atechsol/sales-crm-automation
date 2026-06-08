from dataclasses import dataclass, field
from datetime import datetime
from typing import Optional
from enum import Enum


class LeadStatus(str, Enum):
    NEW = "new"
    CONTACTED = "contacted"
    QUALIFIED = "qualified"
    PROPOSAL = "proposal"
    REVIEW = "review"
    WON = "won"
    LOST = "lost"


class ReminderChannel(str, Enum):
    EMAIL = "email"
    PUSH = "push"
    BOTH = "both"


@dataclass
class Lead:
    id: Optional[str] = None
    name: str = ""
    email: str = ""
    company: str = ""
    phone: Optional[str] = None
    status: LeadStatus = LeadStatus.NEW
    assigned_to: Optional[str] = None
    source: Optional[str] = None
    notes: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


@dataclass
class Reminder:
    id: Optional[str] = None
    lead_id: str = ""
    channel: ReminderChannel = ReminderChannel.EMAIL
    interval_hours: int = 24
    last_fired_at: Optional[datetime] = None
    next_due_at: Optional[datetime] = None
    is_active: bool = True
    created_at: Optional[datetime] = None


@dataclass
class ReviewOffer:
    id: Optional[str] = None
    lead_id: str = ""
    counter_price: Optional[float] = None
    revised_terms: Optional[str] = None
    offer_expiry: Optional[datetime] = None
    accepted: Optional[bool] = None
    created_at: Optional[datetime] = None


@dataclass
class StatusLog:
    id: Optional[str] = None
    lead_id: str = ""
    from_status: Optional[str] = None
    to_status: str = ""
    changed_by: Optional[str] = None
    note: Optional[str] = None
    created_at: Optional[datetime] = None


@dataclass
class Note:
    id: Optional[str] = None
    lead_id: str = ""
    body: str = ""
    created_by: Optional[str] = None
    created_at: Optional[datetime] = None
