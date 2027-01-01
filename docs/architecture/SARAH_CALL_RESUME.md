# Sarah Call — pause / resume (SC-03)

**Paused:** 2026-12-08 (Spencer — hide home Call UI until programme resumes).

## Try GPT Live / Realtime now (no home-button deploy)

Saved client + API code is still in the repo. OpenAI Realtime is wired: browser WebRTC → `POST /api/sarah-call/sessions` → `negotiateRealtimeCall` → OpenAI `/v1/realtime/calls`.

1. Sign in on **https://sarah.ziricai.com?sarahCallDev=1** (or set `localStorage.sarah_call_dev_ui = '1'` and reload).
2. Open **Personal Sarah** → use the **Call** control (and Calls in the drawer).
3. Choose transcript consent → **Start call** → allow microphone → you should hear Sarah via Realtime audio.

`live-bridge.mjs` routes Sarah Call APIs to Railway directly (same pattern as voice) after sync/deploy; until Sarah Netlify deploy, calls may still work via the site proxy (45s client timeout on start).

## Turn Call back on (home)

1. In `users/js/app.js`, set `SARAH_CALL_HOME_UI_ENABLED = true` (search for that constant).
2. Sync and deploy Sarah: `node scripts/sync-sarah-app-ux-from-users.mjs` then `npm run deploy:sarah`.
3. Confirm API on Railway has latest `services/sarah/call/*` (`railway up -d -y` from repo root if needed).

No need to re-implement SC-03; code remains in repo, only home entry points are hidden.

## Where we left off

| Area | Status |
|------|--------|
| **API** | `/api/sarah-call/*` on Railway (SC-03). OpenAI Realtime multipart negotiate fixed (native FormData + manual fallback). |
| **Client** | `users/js/sarah-call.mjs` — WebRTC, ringback, skip preflight to connecting shell, SDP normalize + `answerSdpB64`, end session on client connect failure, Retry with `replaceActive`. |
| **Stale sessions** | Server auto-clears abandoned `connecting` / `active` calls (`sarahCallStore.js` `isCallSessionStale`). |
| **Last UAT errors** | (1) “You already have an active call” after failed SDP apply — mitigated by stale cleanup + client `/end`. (2) `setRemoteDescription` / `ice-pwd` Invalid SDP — mitigated by CRLF normalize + base64 answer transport. **Needs real-phone retest when resumed.** |
| **Not in scope / noise** | `/api/network/v1/my-notification-preferences` 404 (route registered, not implemented); client stops polling after first 404. Simulator Firebase OAuth / service-worker warnings. |
| **Programme next** | SC-04/05 orchestrator + company router; SC-06/07 mobile hardening + release gate; production UAT duplex call. |

## Key files

- Client: `users/js/sarah-call.mjs`, `users/js/app.js` (`bindSarahCallUi`, `SARAH_CALL_HOME_UI_ENABLED`), `users/js/live-bridge.mjs`, `users/css/sc-call.css`
- API: `services/api/sarahCallRoutes.js`, `services/sarah/call/sarahCallService.js`, `sarahCallRealtimeService.js`, `sarahCallSdp.js`, `sarahCallConfig.js`
- Docs: `SARAH_CALL_SC03_IMPLEMENTATION.md`, programme SC-00–SC-02 under `docs/architecture/SARAH_CALL_*`

## Env (Railway)

- `OPENAI_API_KEY` — required for Realtime
- `SARAH_CALL_ENABLED` — default on (`true` unless `false`)
- Optional: `SARAH_CALL_REALTIME_MODEL`, `SARAH_CALL_VOICE`, `SARAH_CALL_MAX_DURATION_SEC`

## Last known deploys (before pause)

- Sarah Netlify: production https://sarah.ziricai.com (checkpoint commit will supersede hash)
- Railway API: manual `railway up` from local tree