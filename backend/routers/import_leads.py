from fastapi import APIRouter, UploadFile, File, HTTPException
from pydantic import BaseModel
import pandas as pd
import io
import uuid
import json
import os
from ..database import get_client
from ..schemas import ImportResult

router = APIRouter(prefix="/import", tags=["import"])
db = get_client()

REQUIRED_COLS = {"name"}
OPTIONAL_COLS = {"email", "phone", "company", "assigned_to", "source"}

_config_path = os.path.join(os.path.dirname(__file__), "..", "..", "config.json")
try:
    with open(_config_path) as f:
        _cfg = json.load(f)
    COLUMN_ALIASES: dict = _cfg.get("column_mappings", {})
except Exception:
    COLUMN_ALIASES = {}

COLUMN_ALIASES.update({
    "lead_name": "name",
    "lead_source": "source",
})


def _normalise(df: pd.DataFrame) -> pd.DataFrame:
    df.columns = [c.strip().lower().replace(" ", "_") for c in df.columns]
    df = df.rename(columns=COLUMN_ALIASES)
    missing = REQUIRED_COLS - set(df.columns)
    if missing:
        raise ValueError(f"Missing required columns: {missing}")
    keep = list(REQUIRED_COLS | (OPTIONAL_COLS & set(df.columns)))
    df = df[keep]
    if "email" not in df.columns:
        df["email"] = ""
    if "company" not in df.columns:
        df["company"] = ""
    df["name"] = df["name"].astype(str).str.strip()
    df["email"] = df["email"].fillna("").astype(str).str.strip().str.lower()
    df = df[df["name"].str.len() > 0]
    return df.drop_duplicates(subset=["name"])


@router.post("/file", response_model=ImportResult)
async def import_file(file: UploadFile = File(...)):
    content = await file.read()
    try:
        if file.filename.endswith(".csv"):
            df = pd.read_csv(io.BytesIO(content))
        else:
            df = pd.read_excel(io.BytesIO(content))
        df = _normalise(df)
    except ValueError as e:
        raise HTTPException(400, str(e))
    except Exception as e:
        raise HTTPException(422, f"Could not parse file: {e}")

    return _upsert_leads(df)


class SheetImport(BaseModel):
    url: str


@router.post("/sheet", response_model=ImportResult)
def import_sheet(payload: SheetImport):
    try:
        sheet_id = payload.url.split("/d/")[1].split("/")[0]
        csv_url = f"https://docs.google.com/spreadsheets/d/{sheet_id}/export?format=csv"
        df = pd.read_csv(csv_url)
        df = _normalise(df)
    except IndexError:
        raise HTTPException(400, "Invalid Google Sheets URL")
    except Exception as e:
        raise HTTPException(422, f"Could not fetch sheet: {e}")

    return _upsert_leads(df)


def _upsert_leads(df: pd.DataFrame) -> ImportResult:
    imported, skipped, errors = 0, 0, []
    existing_emails = {r["email"] for r in db.table("leads").select("email").execute().data if r["email"]}
    existing_names = {r["name"].strip().lower() for r in db.table("leads").select("name").execute().data}
    rows = df.to_dict(orient="records")
    for row in rows:
        raw_email = row.get("email", "") or ""
        name = str(row.get("name", ""))
        name_key = name.strip().lower()
        if (raw_email and raw_email in existing_emails) or (not raw_email and name_key in existing_names):
            skipped += 1
            continue
        email = raw_email if raw_email else f"noemail_{uuid.uuid4().hex[:10]}@import.local"
        try:
            db.table("leads").insert(
                {
                    "name": name,
                    "email": email,
                    "company": str(row.get("company", "")),
                    "phone": (
                        str(row["phone"])
                        if "phone" in row and pd.notna(row["phone"])
                        else None
                    ),
                    "assigned_to": (
                        str(row["assigned_to"])
                        if "assigned_to" in row and pd.notna(row["assigned_to"])
                        else None
                    ),
                    "source": (
                        str(row["source"])
                        if "source" in row and pd.notna(row["source"])
                        else None
                    ),
                    "status": "new",
                }
            ).execute()
            existing_emails.add(email)
            existing_names.add(name_key)
            imported += 1
        except Exception as e:
            err_str = str(e)
            if "23505" in err_str or "duplicate key" in err_str.lower():
                skipped += 1
            else:
                errors.append(f"{name}: {e}")

    return ImportResult(imported=imported, skipped=skipped, errors=errors)
