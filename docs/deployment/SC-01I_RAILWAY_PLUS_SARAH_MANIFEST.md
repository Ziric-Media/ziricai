# SC-01I — Railway + Sarah frontend deployment manifest

Includes **all paths in** `SC-01I_RAILWAY_ONLY_MANIFEST.md`, plus Sarah consumer static deploy (`npm run deploy:sarah` → `users/`).

## Additional — Sarah Call client (users/)

| Path |
|------|
| `users/js/sarah-call.mjs` |
| `users/js/sarah-call-realtime-usage.mjs` |
| `users/js/sarah-call-realtime-tools.mjs` |
| `users/js/sarah-call-realtime-tool-events.mjs` |
| `users/js/sarah-call-tool-allowlist.mjs` |
| `users/css/sc-call.css` |
| `users/js/live-bridge.mjs` (Sarah Call API proxies) |
| `users/js/app.js` (`bindSarahCallUi`, `SARAH_CALL_HOME_UI_ENABLED`) |
| `users/index.html` (`#sc-call-root` shell if present) |

## Prototype parity (before deploy:sarah verify step)

| Path |
|------|
| `scripts/sync-sarah-app-ux-from-users.mjs` |
| `prototype/sarah-app-ux/js/sarah-call.mjs` |
| `prototype/sarah-app-ux/js/sarah-call-realtime-usage.mjs` |
| `prototype/sarah-app-ux/js/sarah-call-realtime-tools.mjs` |
| `prototype/sarah-app-ux/js/sarah-call-realtime-tool-events.mjs` |
| `prototype/sarah-app-ux/js/sarah-call-tool-allowlist.mjs` |
| `prototype/sarah-app-ux/css/sc-call.css` |

Run: `node scripts/sync-sarah-app-ux-from-users.mjs` then `node test/sarah-call-sync-manifest.test.mjs`.

**Note:** Sync also copies `live-bridge.mjs` and `app.js` into prototype; Sarah Call deploy parity for tools requires the five `sarah-call*.mjs` paths above plus `live-bridge.mjs` (invoke route).

## Feature flags (product decision — not changed by SC-01I)

- Home Call UI: `SARAH_CALL_HOME_UI_ENABLED` in `users/js/app.js` (still dev-gated until Spencer enables)
- Dev entry: `?sarahCallDev=1` / `localStorage.sarah_call_dev_ui=1`

## Test (local)

All Railway-only tests (including `test/sc-01j-tool-orchestrator.test.mjs`) plus sync manifest test.

## Excluded

Unrelated dirty-tree files in marketing/admin/app; do not blanket-commit or deploy entire working tree.