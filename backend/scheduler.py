from apscheduler.schedulers.asyncio import AsyncIOScheduler
from datetime import datetime, timedelta
import asyncio
import os
from .database import get_client
from .notifier import fire_reminder
from .sheets import poll_sheet

scheduler = AsyncIOScheduler()
db = get_client()

SHEET_URL = os.environ.get("GOOGLE_SHEET_URL", "")


async def _check_reminders():
    now = datetime.utcnow().isoformat()
    due = await asyncio.to_thread(
        lambda: db.table("reminders")
        .select("*")
        .eq("is_active", True)
        .lte("next_due_at", now)
        .execute()
    )

    for reminder in due.data or []:
        try:
            await fire_reminder(reminder)
            interval = reminder.get("interval_hours", 24)
            next_due = (datetime.utcnow() + timedelta(hours=interval)).isoformat()
            await asyncio.to_thread(
                lambda r=reminder, nd=next_due: db.table("reminders").update(
                    {
                        "last_fired_at": datetime.utcnow().isoformat(),
                        "next_due_at": nd,
                    }
                ).eq("id", r["id"]).execute()
            )
        except Exception as e:
            print(f"[scheduler] Error firing reminder {reminder['id']}: {e}")


async def _poll_sheet():
    if SHEET_URL:
        await asyncio.to_thread(poll_sheet, SHEET_URL)


def start():
    scheduler.add_job(_check_reminders, "interval", minutes=1, id="reminder_check")
    if SHEET_URL:
        scheduler.add_job(_poll_sheet, "interval", minutes=5, id="sheet_poll")
        print("[scheduler] Sheet polling enabled — every 5 min")
    scheduler.start()
    print("[scheduler] Started — checking reminders every 60s")


def stop():
    scheduler.shutdown()
