# Spencer GitHub restore points

Manual checkpoints so Sarah UX/API state can be recovered from GitHub. Agents should append a row after each pushed backup (see `.cursor/rules/spencer-github-backup-cadence.mdc`).

| Date (UTC+2) | Branch | Commit | Notes |
|--------------|--------|--------|-------|
| 2026-01-01 | `recovery/sarah-tasks-integration` | `75d5bb3` | Sarah Call Android SDP/WebRTC + Profile L same-origin API (`live-bridge`); SW v112; Netlify sarah `6b3711d0` |
| 2026-01-01 | `recovery/sarah-tasks-integration` | `069eacf` | Sarah Call production ship: connect/barge-in UX, home Call UI, consumer memory fallback; Railway prod + Netlify sarah `6b370c68` |
| 2026-12-31 | `recovery/sarah-tasks-integration` | `89c51a5` | SC-01K Table A+B checkpoint: Sarah Call runtime (tools, idempotency, usage, company auth), client + prototype sync; not deploy/UAT sign-off |
| 2026-12-23 | `recovery/sarah-tasks-integration` | `82174aa` | International Sarah: country News/Discover/Learn/Home SHI; 12 intl Discover packs + images; 13 curriculum seeds; PR #4; Sarah Netlify `6b2bbd7cd` |
| 2026-12-20 | `recovery/sarah-tasks-integration` | `7e01dd6` | Discover Reviews shell v4 + SW v106; portal Discover profile gallery-only (no Products block); Sarah + app Netlify deploy |
| 2026-12-18 | `recovery/sarah-tasks-integration` | `fd30b09` | SA Discover brands: prototype mirror + deploy scripts; 20 tenants provisioned; Sarah Netlify `6b24fd18` |
| 2026-12-17 | `recovery/sarah-tasks-integration` | `3e95d5d` | Company Sarah ACTIVE MODE in-chat sales (portal, reception, WhatsApp); Railway `fb38b109` |
| 2026-12-17 | `recovery/sarah-tasks-integration` | `0508216` | Company Sarah sales/marketing agent prompts (portal, reception, Call); Realtime model + Sarah App call bridge; Railway `f1462ae4` |
| 2026-12-17 | `recovery/sarah-tasks-integration` | `e9aa883` | HYBRID-03 per-turn usage attribution (module, modelCallDetails, USD); attachment enrich in turn; HYBRID-02/04 docs; Railway upload `90508905` from `9bf510c` tree |
| 2026-12-17 | `recovery/sarah-tasks-integration` | `3783d11` | HYBRID-01 model routing + News rewrite cache; Sarah Learning/voice/chat media; Railway + Sarah deploy |
| 2026-12-13 | `recovery/sarah-tasks-integration` | `7afccb9` | Status Post Studio (MC + company portal Sarah Status); status media video/GIF up to 10 MB; profile + chat-media upload fixes; ZiricAI seed library; app + admin deploy |
| 2026-12-13 | `recovery/sarah-tasks-integration` | `7060dc8` | SEED: Mission Control Seeded Profiles (avatar/banner/post media), governance APIs, starter library + provision script; Sarah profile flicker (SW v107); Railway + MC deploy |
| 2026-12-12 | `recovery/sarah-tasks-integration` | `8a2e69e` | Same-origin `/api/users/public/:uid/avatar` proxy + CSP-safe img fallbacks (SW v105) |
| 2026-12-12 | `recovery/sarah-tasks-integration` | `cb07207` | Status feed avatars via Admin Firestore + client hydrate (SW v104); Railway + Sarah deploy |
| 2026-12-12 | `recovery/sarah-tasks-integration` | `b2c57c3` | Status feed avatars + cross-user post media + quieter feed refresh (SW v103); Railway + Sarah deploy |
| 2026-12-12 | `recovery/sarah-tasks-integration` | `fa25dca` | SN-02 Network core APIs + Sarah profile @handle UI; SN-01 docs approved; Railway + Sarah deploy |
| 2026-12-12 | `recovery/sarah-tasks-integration` | `aa815c3` | Status ⋮ post menu (edit/delete/save/report), profile badge + upload layout, consumer post PATCH/DELETE |
| 2026-12-12 | `recovery/sarah-tasks-integration` | `fd23e15` | Profile cover/avatar, compose on profile, public profile URL, feed shuffle, approved badge |
| 2026-12-12 | `recovery/sarah-tasks-integration` | `81b1467` | Profile vs Settings, USD billing display, geo→News, MC consumer verification badge |
| 2026-12-11 | `recovery/sarah-tasks-integration` | `989c3ed` | COST-02–06 cost control, usageTurn, Sarah UX usage transparency, COMMERCIAL-01 + ACCEPT docs |
| 2026-12-10 | `recovery/sarah-tasks-integration` | `58855c6` | US-02 Credits/Billing UI; Sarah News scroll/images/fulltext; VOX pronunciation; SWI entity research prefetch |
| 2026-12-09 | `recovery/sarah-tasks-integration` | `d63bf8d` | Discover hero carousel, verified badge, tenant reviews, news infinite scroll + RSS expansion, follower labels |
| 2026-12-08 | `recovery/sarah-tasks-integration` | `dbb554a` | Sarah Learning SL-03–05: CAPS seed, Learn API, Learning home UX; includes prior SDP `68ef2da` |
| 2026-12-08 | `recovery/sarah-tasks-integration` | `3f0ff53` | Sarah Call SC-03 paused: home Call hidden; SDP/stale-session fixes; see `docs/architecture/SARAH_CALL_RESUME.md` |
| 2026-12-07 | `recovery/sarah-tasks-integration` | `edce34f` | Sarah Call SC-03: gateway, Realtime WebRTC UI, SC-00–SC-02 docs; separate from Sarah Voice |
| 2026-12-07 | `recovery/sarah-tasks-integration` | `235a915` | SDP-00–05 Document Studio: PDF engine, My Documents hub, research citations, Sarah Tasks research → PDF |
| 2026-12-07 | `recovery/sarah-tasks-integration` | `d43e8be` | Subscription profile backup/recovery; company voice transcript hidden; narration whiter backdrop |
| 2026-12-07 | `recovery/sarah-tasks-integration` | `caa8f76` | Company voice = Personal Listen/Read; hide voice transcripts; subscription change guards; whiter narration overlay; optimistic voice post |
| 2026-12-06 | `recovery/sarah-tasks-integration` | `355b4a7` | Sarah voice UX: company Listen/mic, chat media `/content` playback, MK persist UI, news formatting, compose stack, narration player, TTS prefetch |

## Cadence

- Target: **at least every 3 days** while active product work is in progress, or immediately after a large UX deploy tranche when Spencer asks to save.