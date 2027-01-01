# SC-01K — Manifest diff audit (read-only)

**Date:** 2026-12-31  
**Author:** Cursor (implementation audit)  
**Deploy / push / production config:** **Not authorised**

## Programme status (Spencer checkpoint)

| Milestone | Status |
|-----------|--------|
| SC-01J | Accepted locally |
| SC-01K-A | Accepted locally |
| SC-01K-B | Accepted locally |
| SC-01K overall | **Open** (live WebRTC + Railway replica proof pending) |
| Manifest review | **This document** |
| Controlled UAT | Planned below — not executed |

---

## Gate 1 — Deployment scope vs working tree

Branch context: `recovery/sarah-tasks-integration` with large unrelated dirty tree. **Do not** blanket `railway up` or `deploy:sarah` from current workspace without staging **only** the paths below.

### A. Railway API — `docs/deployment/SC-01I_RAILWAY_ONLY_MANIFEST.md`

All **15** modules under `services/sarah/call/` exist on disk and match the manifest core table.

| Path | Git (snapshot) |
|------|----------------|
| `services/sarah/call/sarahCallConfig.js` | Modified |
| `services/sarah/call/sarahCallInstructions.js` | Modified |
| `services/sarah/call/sarahCallRealtimeService.js` | Modified |
| `services/sarah/call/sarahCallService.js` | Modified |
| `services/sarah/call/sarahCallStore.js` | Modified |
| `services/sarah/call/sarahCallCompanyAccess.js` | **Untracked (new)** |
| `services/sarah/call/sarahCallRealtimeTeardown.js` | **Untracked (new)** |
| `services/sarah/call/sarahCallRealtimeUsageCollector.js` | **Untracked (new)** |
| `services/sarah/call/sarahCallUsage.js` | **Untracked (new)** |
| `services/sarah/call/sarahCallToolGateway.js` | **Untracked (new)** |
| `services/sarah/call/sarahCallToolPolicy.js` | **Untracked (new)** |
| `services/sarah/call/sarahCallToolOrchestrator.js` | **Untracked (new)** |
| `services/sarah/call/sarahCallToolIdempotency.js` | **Untracked (new)** |
| `services/sarah/call/sarahCallRealtimeToolSchemas.js` | **Untracked (new)** |
| `services/sarah/call/sarahCallSdp.js` | Tracked (unchanged in scoped status) |

**API surface (verified):**

- `api/app.js` — `mountSarahCallRoutes(app)` present.
- `services/api/sarahCallRoutes.js` — modified; includes `POST …/tools/invoke`.

**Manifest gap — add to Railway dependency review (not yet in SC-01I table):**

| Path | Why |
|------|-----|
| `services/database/firestoreAdmin.js` | SC-01K-B emulator-safe Admin init; production path unchanged when creds present |
| `services/database/firestoreClient.js` | Transactions + `personalSarahDocRef` for idempotency |
| `services/audit/auditLog.js` | Tool + call audit events |

**Explicitly out of Railway runtime deploy bundle:**

| Path | Reason |
|------|--------|
| `test/sc-01*.mjs`, `test/sc-01k*.mjs`, etc. | Local/CI only (listed in manifest as optional) |
| `scripts/run-sc-01kb-firestore-emulator.mjs` | Emulator harness |
| `docs/architecture/SC-01*.md`, `docs/deployment/SC-01*.md` | Documentation |
| `firebase.json` `emulators` block | Local emulator only |
| `firebase-tools` in `package.json` `devDependencies` | **Not** required on Railway production image |

**Environment (deploy review checklist — no changes authorised now):**

| Variable | Deploy note |
|----------|-------------|
| `OPENAI_API_KEY` | Realtime |
| `STORAGE_BACKEND=firestore` | Required for durable idempotency on Railway |
| Firebase Admin creds | Required with Firestore backend |
| `SARAH_CALL_ENABLED` | Product gate |
| `SARAH_CALL_REALTIME_PROVIDER_TOOLS` | **Keep `false`** until controlled UAT authorises |

---

### B. Sarah frontend — `docs/deployment/SC-01I_RAILWAY_PLUS_SARAH_MANIFEST.md`

**users/ (source of truth for Netlify Sarah):**

| Path | Git |
|------|-----|
| `users/js/sarah-call.mjs` | Modified |
| `users/js/sarah-call-realtime-usage.mjs` | **Untracked (new)** |
| `users/js/sarah-call-realtime-tools.mjs` | **Untracked (new)** |
| `users/js/sarah-call-realtime-tool-events.mjs` | **Untracked (new)** |
| `users/js/sarah-call-tool-allowlist.mjs` | **Untracked (new)** |
| `users/js/live-bridge.mjs` | Modified (`invokeSarahCallTool`, route allowlist) |
| `users/js/app.js` | Modified (`invokeCallTool` hook, dev gate unchanged) |
| `users/css/sc-call.css` | Tracked (verify diff before deploy) |
| `users/index.html` | `#sc-call-root`, `sc-call.css`, company Call button present |

**Sync script (`scripts/sync-sarah-app-ux-from-users.mjs`):**

Copies all five `sarah-call*.mjs` + `sc-call.css`.  
`test/sarah-call-sync-manifest.test.mjs` — **passes** against current script.

**Critical parity gap (prototype / deploy:sarah):**

| Item | Status |
|------|--------|
| `prototype/sarah-app-ux/js/sarah-call.mjs` | Exists (likely stale vs `users/`) |
| `prototype/.../sarah-call-realtime-usage.mjs` | **Missing** on disk |
| `prototype/.../sarah-call-realtime-tools.mjs` | **Missing** |
| `prototype/.../sarah-call-realtime-tool-events.mjs` | **Missing** |
| `prototype/.../sarah-call-tool-allowlist.mjs` | **Missing** |

**Action before any Sarah deploy:** run `node scripts/sync-sarah-app-ux-from-users.mjs` and re-verify; update PLUS manifest prose (prototype table still lists only three files — **doc drift**).

**PLUS manifest doc drift:** `SC-01I_RAILWAY_PLUS_SARAH_MANIFEST.md` prototype section does not list SC-01K-A client modules; sync script is authoritative and is correct.

---

### C. SC-01 tests (local regression bundle)

| Test | Role |
|------|------|
| `sc-03-sarah-call.test.mjs` | Gateway/store |
| `sc-01g*`, `sc-01i*`, `sc-01j*`, `sc-01k*`, `sc-01ka*`, `sc-01kb*` | Programme milestones |
| `personal-sarah-voice-routes.test.mjs` | PSI-07 guard |
| `sarah-call-sync-manifest.test.mjs` | Sync coverage |

`npm run test:sc-01kb-firestore` — emulator only; not part of Railway deploy.

---

### D. Excluded from SC-01 deploy scope (do not stage with Sarah Call)

- `marketing/**`, `admin/**`, `app/**` WIP unless separately reviewed  
- `.*-wt/`, `.*-prestage/` (`.railwayignore` helps)  
- Unrelated `services/sarah/**` outside call + listed dependencies  
- Production enablement of `SARAH_CALL_REALTIME_PROVIDER_TOOLS` or home Call UI  

---

## Gate 2 — Controlled UAT plan (planning only; not authorised)

Separate gate from manifest review. **No deploy** until Spencer authorises UAT + environment flags.

### Preconditions

- Railway deploy of **Railway-only manifest** paths only (after clean commit).  
- Sarah deploy of **PLUS** paths after `sync-sarah-app-ux`.  
- `SARAH_CALL_REALTIME_PROVIDER_TOOLS=false` initially; enable only in a **dedicated** UAT window if authorised.  
- Home Call UI remains dev-gated (`sarahCallDev` / `localStorage`) unless explicitly enabled for UAT.

### Personal Sarah call

1. Sign in; dev-gate Call; short duplex call.  
2. Observe `oai-events`: document whether `response.function_call_arguments.done` / `response.done` tool shapes match `SC-01K_REALTIME_TOOL_EVENT_CONTRACT.md`.  
3. With provider tools **authorised**: allowlisted tool invoke → HTTP `tools/invoke` → audio follow-up.  
4. `response.done` / collector → `POST /end` with `realtimeUsage` → check `usageSummary` / idempotent `/end`.  
5. Transcript granted vs declined; call history row.  
6. Provider hangup / session cleanup (single replica first).

### Company Sarah call

1. Consumer-authorised company (discover + relationship + thread).  
2. Same provider-event + tool path; `searchCompanyKnowledge` / `platformHelp` only.  
3. Confirm company KB / reception context (e.g. dental vs generic) in tool results, not portal staff path.  
4. Wrong `companyId` in tool args → `403`.

### Tool / idempotency

1. Duplicate provider `call_id` → one execution, controlled output.  
2. Optional: two Railway instances + one call (multi-replica) — **not** covered by emulator.

### Sign-off artefacts

- Screenshots or logs: provider event samples (redacted).  
- Call ids, `toolExecutionLog`, usage turn ids.  
- Explicit go/no-go on `SARAH_CALL_REALTIME_PROVIDER_TOOLS` and home UI.

---

## Audit conclusion

| Question | Answer |
|----------|--------|
| Are manifest **core** paths implemented on disk? | **Yes** |
| Is sync script aligned with SC-01K client modules? | **Yes** (test passes) |
| Is prototype deploy tree in sync? | **No** — run sync before Sarah deploy |
| Is working tree safe to deploy as-is? | **No** — many untracked SC-01 files; large unrelated modifications |
| Ready for production? | **No** — SC-01K open; live WebRTC + replica proof pending |
| Deploy authorised? | **No** |

**Follow-up (2026-12-31):** Prototype synced; PLUS/Railway manifests updated; scoped lists in `docs/deployment/SC-01K_SCOPED_COMMIT_LIST.md`. **Still no stage/commit/deploy.**

**Next step (Spencer):** Authorise staging **Table A + B** only when ready; UAT remains a separate gate.