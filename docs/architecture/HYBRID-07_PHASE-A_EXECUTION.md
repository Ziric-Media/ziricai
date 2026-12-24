# HYBRID-07 Phase A — execution record

**Date started:** 2026-12-17  
**Production deployment:** `90508905-2a24-431f-9383-695f3348b090`  
**API:** `https://ziricai-production.up.railway.app`  
**Phase B (push/deploy):** **Not authorised**

## Agent execution (Cursor)

| Step | Result | Notes |
|------|--------|-------|
| Health `GET /api/health` | **Pass** | `200` / `status: ok` |
| Firebase ID token in agent `.env` | **Absent** | No `HYBRID07_ID_TOKEN` / `SARAH_NEWS_ID_TOKEN` |
| Browser Sarah session | **Unavailable** | No authenticated Sarah tab in agent browser |
| Authenticated usage tests | **Blocked** | Requires Spencer-local token |

**Conclusion:** Phase A **cannot be completed by the agent** without a local Firebase ID token. Use the runner below on a machine where you are signed in to Sarah.

## Spencer-local runner (tokens never leave your machine)

```powershell
cd C:\Users\cash\OneDrive\DOCUMENTS\PROJECTS\ziricai
$env:HYBRID07_ID_TOKEN = "<paste Firebase ID token from DevTools — do not commit>"
# Optional: $env:HYBRID07_LEARNING_SESSION_ID = "<learning session id>"
node scripts/hybrid-07-phase-a-prod.mjs
```

Paste **redacted** JSON output (the script already trims `usageTurn` to attribution fields).

### Manual gates (same pass)

| # | Gate | How |
|---|------|-----|
| 1 | Personal `usageTurn` complete | Runner `personal_chat` |
| 2 | Persisted = response | Runner asserts GET `usage/turns/:turnId` |
| 3 | Learning `sarah_learning` | Runner or `HYBRID07_LEARNING_SESSION_ID` |
| 4 | Attachment vision | Sarah app image message → redact `modelCallDetails` |
| 5 | OpenAI reconcile | Dashboard completions vs sum `modelCalls` |

## Evidence table (fill after Spencer run)

| Test | Pass/Fail | Redacted summary |
|------|-----------|------------------|
| Personal chat attribution | | |
| Persisted turn match | | |
| Learning attribution | | |
| Attachment vision | | |
| OpenAI reconcile | | |

## Acceptance

**HYBRID-05 / Phase A production acceptance:** **Pending** until the evidence table is filled with **Pass** on rows 1–3 and documented reconcile (4–5 as applicable).

**Phase B** remains a separate authorisation after Phase A evidence is satisfactory.