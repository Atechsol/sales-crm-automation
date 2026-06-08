import pandas as pd
from .database import get_client

db = get_client()


def fetch_sheet(url: str) -> list[dict]:
    try:
        sheet_id = url.split("/d/")[1].split("/")[0]
        csv_url = f"https://docs.google.com/spreadsheets/d/{sheet_id}/export?format=csv"
        df = pd.read_csv(csv_url)
        df.columns = [c.strip().lower().replace(" ", "_") for c in df.columns]
        df["email"] = df["email"].str.strip().str.lower()
        df = df.dropna(subset=["email"]).drop_duplicates(subset=["email"])
        return df.to_dict(orient="records")
    except Exception as e:
        raise ValueError(f"Could not fetch Google Sheet: {e}")


def sync_sheet(url: str) -> dict:
    rows = fetch_sheet(url)
    existing = {r["email"] for r in db.table("leads").select("email").execute().data}
    new_rows = [r for r in rows if r.get("email") not in existing]

    imported = 0
    for row in new_rows:
        try:
            db.table("leads").insert(
                {
                    "name": str(row.get("name", "")),
                    "email": row["email"],
                    "company": str(row.get("company", "")),
                    "status": "new",
                }
            ).execute()
            imported += 1
        except Exception:
            pass

    return {
        "total_in_sheet": len(rows),
        "imported": imported,
        "skipped": len(rows) - imported,
    }
