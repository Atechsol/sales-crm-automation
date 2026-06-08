import smtplib
import os
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime
from .database import get_client

db = get_client()

_ws_connections: set = set()


def register_ws(ws):
    _ws_connections.add(ws)


def unregister_ws(ws):
    _ws_connections.discard(ws)


async def push_to_clients(payload: dict):
    import json

    dead = set()
    for ws in _ws_connections:
        try:
            await ws.send_text(json.dumps(payload))
        except Exception:
            dead.add(ws)
    _ws_connections -= dead


def send_email(to: str, subject: str, body: str):
    host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    port = int(os.getenv("SMTP_PORT", 587))
    user = os.getenv("SMTP_USER")
    pwd = os.getenv("SMTP_PASS")

    if not user or not pwd:
        print(f"[notifier] SMTP not configured — skipping email to {to}")
        return

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = user
    msg["To"] = to
    msg.attach(MIMEText(body, "html"))

    with smtplib.SMTP(host, port) as s:
        s.starttls()
        s.login(user, pwd)
        s.sendmail(user, to, msg.as_string())
    print(f"[notifier] Email sent to {to}: {subject}")


async def fire_reminder(reminder: dict):
    lead = (
        db.table("leads")
        .select("*")
        .eq("id", reminder["lead_id"])
        .single()
        .execute()
        .data
    )
    if not lead:
        return

    subject = f"Follow-up reminder: {lead['name']} ({lead['company']})"
    body = f"""
        <p>Hi {lead.get('assigned_to', 'team')},</p>
        <p>This is a reminder to follow up with <strong>{lead['name']}</strong>
        from <strong>{lead['company']}</strong>.</p>
        <p>Current status: <strong>{lead['status'].upper()}</strong></p>
        <p>Email: {lead['email']}</p>
    """

    channel = reminder.get("channel", "email")

    if channel in ("email", "both") and lead.get("assigned_to"):
        send_email(lead["assigned_to"], subject, body)

    if channel in ("push", "both"):
        await push_to_clients(
            {
                "type": "reminder",
                "lead_id": lead["id"],
                "name": lead["name"],
                "company": lead["company"],
                "status": lead["status"],
                "message": f"Follow up with {lead['name']} at {lead['company']}",
            }
        )

    db.table("reminders").update(
        {
            "last_fired_at": datetime.utcnow().isoformat(),
            "next_due_at": None,
        }
    ).eq("id", reminder["id"]).execute()
