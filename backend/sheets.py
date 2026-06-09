import pandas as pd
import uuid
from .database import get_client

db = get_client()

COLUMN_ALIASES = {
    "lead_name": "name",
    "lead_source": "source",
    "full_name": "name",
    "email_address": "email",
    "organisation": "company",
}


def _fetch_csv(url: str) -> pd.DataFrame:
    sheet_id = url.split("/d/")[1].split("/")[0]
    csv_url = f"https://docs.google.com/spreadsheets/d/{sheet_id}/export?format=csv"
    df = pd.read_csv(csv_url)
    df.columns = [c.strip().lower().replace(" ", "_") for c in df.columns]
    return df.rename(columns=COLUMN_ALIASES)


def poll_sheet(url: str) -> dict:
    try:
        df = _fetch_csv(url)
    except Exception as e:
        print(f"[sheets] fetch failed: {e}")
        return {"imported": 0, "skipped": 0}

    if "name" not in df.columns:
        print("[sheets] no name column found after alias mapping")
        return {"imported": 0, "skipped": 0}

    if "email" not in df.columns:
        df["email"] = ""
    if "company" not in df.columns:
        df["company"] = ""

    df["name"] = df["name"].astype(str).str.strip()
    df["email"] = df["email"].fillna("").astype(str).str.strip().str.lower()
    df = df[df["name"].str.len() > 0].drop_duplicates(subset=["name"])

    existing_emails = {r["email"] for r in db.table("leads").select("email").execute().data if r["email"]}
    existing_names = {r["name"].strip().lower() for r in db.table("leads").select("name").execute().data}

    imported = skipped = 0
    for row in df.to_dict(orient="records"):
        raw_email = row.get("email", "") or ""
        name = str(row.get("name", ""))
        name_key = name.strip().lower()

        if (raw_email and raw_email in existing_emails) or (not raw_email and name_key in existing_names):
            skipped += 1
            continue

        email = raw_email if raw_email else f"noemail_{uuid.uuid4().hex[:10]}@import.local"

        try:
            db.table("leads").insert({
                "name": name,
                "email": email,
                "company": str(row.get("company", "")),
                "phone": str(row["phone"]) if row.get("phone") and str(row["phone"]) not in ("nan", "") else None,
                "source": str(row["source"]) if row.get("source") and str(row["source"]) not in ("nan", "") else None,
                "status": "new",
            }).execute()
            existing_emails.add(email)
            existing_names.add(name_key)
            imported += 1
        except Exception as e:
            err = str(e)
            if "23505" in err or "duplicate key" in err.lower():
                skipped += 1

    print(f"[sheets] poll done — imported={imported} skipped={skipped}")
    return {"imported": imported, "skipped": skipped}


def fetch_sheet(url: str) -> list[dict]:
    return _fetch_csv(url).to_dict(orient="records")


def sync_sheet(url: str) -> dict:
    return poll_sheet(url)
