from apscheduler.schedulers.asyncio import AsyncIOScheduler
from datetime import datetime, timedelta
from .database import get_client
from .notifier import fire_reminder

scheduler = AsyncIOScheduler()
db = get_client()


async def _check_reminders():
    now = datetime.utcnow().isoformat()
    due = (
        db.table("reminders")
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
            db.table("reminders").update(
                {
                    "last_fired_at": datetime.utcnow().isoformat(),
                    "next_due_at": next_due,
                }
            ).eq("id", reminder["id"]).execute()
        except Exception as e:
            print(f"[scheduler] Error firing reminder {reminder['id']}: {e}")


def start():
    scheduler.add_job(_check_reminders, "interval", minutes=1, id="reminder_check")
    scheduler.start()
    print("[scheduler] Started — checking reminders every 60s")


def stop():
    scheduler.shutdown()
