# Google Sheets Bidirectional Sync — Design Spec

**Date:** 2026-05-31  
**Status:** Approved  
**Conflict resolution:** CRM wins  
**Sync mode:** Per-mutation, real-time both directions  

---

## Overview

Connect a Google Sheet as a live sales data mirror. Changes in the sheet flow into the CRM instantly via a webhook. Changes in the CRM push to the sheet immediately via the Google Sheets API. CRM is source of truth — on conflict, CRM values overwrite sheet values.

---

## Architecture

```
Google Sheet
  │  (Apps Script onEdit trigger)
  ▼
POST /webhooks/sheet          ← new FastAPI endpoint
  │  upsert lead (CRM wins)
  ▼
Supabase leads table
  │  (every create/update in CRM)
  ▼
GoogleSheetsClient.write_row()  ← new service
  │  Service Account auth
  ▼
Google Sheet (row updated)
```

---

## Components

### 1. `/webhooks/sheet` endpoint (`backend/routers/webhook.py`)

- `POST /webhooks/sheet`
- Payload from Apps Script: `{ row: { name, email, company, phone, assigned_to, source, status } }`
- Logic:
  - Validate required fields (`email` required)
  - Look up lead by `email`
  - If not found: insert as new lead with status `new`
  - If found: update only fields that are NOT `id`, `created_at` — CRM `updated_at` always wins (skip update if sheet row `updated_at` < lead `updated_at`)
- Returns `{ action: "created" | "updated" | "skipped" }`
- No auth header required (Apps Script sends a shared secret in header `X-CRM-Secret` matched against `SHEET_WEBHOOK_SECRET` env var)

### 2. `GoogleSheetsClient` (`backend/sheets_sync.py`)

Replaces / extends existing `sheets.py`.

```python
class GoogleSheetsClient:
    def __init__(self, credentials_json: str, sheet_id: str): ...
    def write_lead(self, lead: dict) -> None: ...      # upsert row by email
    def ensure_header(self) -> None: ...               # write header row if sheet is empty
```

- Auth: `google-auth` + `gspread` library (Service Account JSON from env)
- Sheet structure: row per lead, columns in order:
  `id | name | email | company | phone | status | assigned_to | source | updated_at`
- `write_lead`: find row where column C (email) matches, update in place; if not found, append new row
- Called after every successful lead create/update in `leads.py` and `import_leads.py` routers

### 3. Sheet trigger (Apps Script)

Snippet to paste into sheet via Extensions → Apps Script:

```javascript
const CRM_WEBHOOK = 'http://YOUR_SERVER/webhooks/sheet';
const SECRET = 'your-secret-here';

function onEdit(e) {
  const sheet = e.source.getActiveSheet();
  const row = sheet.getRange(e.range.getRow(), 1, 1, 9).getValues()[0];
  const [id, name, email, company, phone, status, assigned_to, source, updated_at] = row;
  if (!email) return;

  UrlFetchApp.fetch(CRM_WEBHOOK, {
    method: 'POST',
    contentType: 'application/json',
    headers: { 'X-CRM-Secret': SECRET },
    payload: JSON.stringify({ row: { name, email, company, phone, status, assigned_to, source } }),
    muteHttpExceptions: true,
  });
}
```

### 4. Environment variables (`.env` additions)

```
GOOGLE_SERVICE_ACCOUNT_JSON={"type":"service_account","project_id":"..."}
GOOGLE_SHEET_ID=1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms
SHEET_WEBHOOK_SECRET=some-random-secret
```

---

## Data Flow

### Sheet → CRM (lead edited in sheet)

1. Sales rep edits a cell in Google Sheet
2. Apps Script `onEdit` fires, POSTs row to `/webhooks/sheet`
3. Backend validates secret header
4. Looks up lead by email
5. If CRM `updated_at` > row's implied edit time → skip (CRM wins)
6. Otherwise upsert lead fields
7. Upsert triggers CRM → Sheet write (see below) — idempotent, no loop since values match

### CRM → Sheet (lead updated in CRM)

1. Any lead create/update in CRM completes in Supabase
2. Router calls `sheets_sync.write_lead(lead_dict)` synchronously (fast, <200ms)
3. `GoogleSheetsClient` finds row by email, updates all columns
4. If row not found, appends new row

---

## Error Handling

- `GoogleSheetsClient` failures: log error, do NOT fail the CRM request (sheet sync is best-effort)
- Webhook bad secret: return 401
- Webhook missing email: return 400
- Sheet API rate limit (100 req/100s per user): wrap in retry with exponential backoff (max 3 attempts)
- Sheet not found / permissions error: surface in server logs with clear message

---

## Setup Steps

1. Create Google Service Account in Google Cloud Console
2. Download JSON key → paste into `GOOGLE_SERVICE_ACCOUNT_JSON` in `.env`
3. Share the Google Sheet with the service account email (Editor access)
4. Copy Sheet ID from URL → paste into `GOOGLE_SHEET_ID` in `.env`
5. Set `SHEET_WEBHOOK_SECRET` to any random string
6. Open sheet → Extensions → Apps Script → paste the trigger snippet
7. Replace `CRM_WEBHOOK` and `SECRET` in the script
8. Save and authorize the script
9. Restart backend (`uvicorn backend.main:app --reload`)

---

## Dependencies to add (`requirements.txt`)

```
gspread>=6.0.0
google-auth>=2.0.0
```

---

## Files Changed / Created

| File | Change |
|------|--------|
| `backend/routers/webhook.py` | New — webhook endpoint |
| `backend/sheets_sync.py` | New — GoogleSheetsClient |
| `backend/routers/__init__.py` | Add webhook router |
| `backend/main.py` | Include webhook router |
| `backend/routers/leads.py` | Call `write_lead` after create/update |
| `backend/routers/import_leads.py` | Call `write_lead` after each import |
| `.env` | Add 3 new vars |
| `requirements.txt` | Add gspread, google-auth |

---

## Out of Scope

- Frontend UI for managing sheet connections
- Multiple sheet support
- Deleting leads from sheet deleting from CRM
- Column reordering / custom column mapping
