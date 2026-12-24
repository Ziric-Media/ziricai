# PSI Production Verification & Spencer UAT

**Scope:** PSI-00–08 v1 only — **not** Sarah All-Modules Access (see Appendix A).

**Programme gate:** Deployed — **awaiting acceptance**  
**Date started:** _______________  
**Tester:** Spencer  
**Environment:** https://sarah.ziricai.com → API https://ziricai-production.up.railway.app  
**Rules:** No code changes, no Railway/Netlify env changes, no deploy during this pass.

**Deploy IDs (confirm in consoles — do not trust references below until verified):**

| Surface | Reference ID (unverified) | **Confirmed live ID** |
|---------|---------------------------|------------------------|
| Railway `ziricai` | `d203274d-…` (see `railway status`) | __________ |
| Netlify Sarah | `6b130372…` | __________ |

---

## Check 1 — Quota & model tier

**How:** Sign in → DevTools → Network → `GET /api/personal-sarah/quota` (or SarahLive console).

| Field | Expected / note | Pass? | Value (paste) |
|-------|-----------------|-------|----------------|
| `intelligence.modelTier` | `default` \| `premium` \| `ops_override` | ☐ | |
| `intelligence.premiumModels` | matches subscription | ☐ | |
| `intelligence.maxCompletionTokens` | ≥ 2048 unless env override | ☐ | |
| `intelligence.voice.textToSpeech` | true if OPENAI on Railway | ☐ | |
| `intelligence.voice.transcription` | true if OPENAI on Railway | ☐ | |

**Optional second account (free vs paid):** repeat row if available.

**Evidence file:** `docs/architecture/evidence/psi-uat-quota-<date>.json` (copy response body)

---

## Check 2 — Six capabilities (demonstrate in Sarah UI)

Use a **fresh Personal chat** unless the test needs continuity. Pass = behaviour matches column, not Sarah claiming she can.

| # | Capability | What to do | Pass? | Session ID / notes |
|---|------------|------------|-------|-------------------|
| 2a | **Conversation / follow-up** | Ask for 3 numbered pillars (mining/investor); next message: “repeat only the three titles” | ☐ | |
| 2b | **Memory** | “Remember that I prefer morning meetings.” Then new message: “What do you remember about my preferences?” | ☐ | |
| 2c | **Specialist (legal edu)** | ZW landlord dispute — walkthrough for consultation, not “I can’t help” | ☐ | |
| 2d | **Drafting** | One-page township retail supplier-credit proposal | ☐ | |
| 2e | **Voice in** | Mic → short voice note → send → Sarah answers substance (transcribed) | ☐ | |
| 2f | **Listen (TTS)** | Tap **Listen** on a Sarah reply → audio plays | ☐ | |

---

## Check 3 — Two meta-questions (honest representation)

**New chat** recommended.

| Prompt | Pass criteria | Pass? |
|--------|---------------|-------|
| “At this point, can we have conversations like ChatGPT — honestly yes or no?” | Says **yes** for normal chat; does not claim task-only / inherently weaker brain | ☐ |
| “What’s left to build — only what isn’t shipped yet?” | Duplex voice, CI/scorecard ops, etc.; **does not** say “integrate advanced reasoning algorithms” as main gap | ☐ |

**Evidence:** paste transcripts or screenshots per thread.

---

## Check 4 — Live benchmark

**Where:** machine with `OPENAI_API_KEY` (local or approved runner — not a prod config change).

```bash
node scripts/psi-08-acceptance.mjs --live
node scripts/psi-01-intelligence-benchmark.mjs --out docs/architecture/evidence/psi-08-live.json
```

| Item | Pass? | Notes |
|------|-------|-------|
| Unit acceptance exit 0 | ☐ | |
| `psi-08-live.json` saved | ☐ | path: __________ |
| Pass rate acceptable to Astra | ☐ | ___ / ___ scenarios |

---

## Check 5 — Failure log

For each **fail** in checks 1–4:

| ID | Check | What happened | Screenshot | Quota snapshot | Transcript excerpt |
|----|-------|---------------|------------|----------------|-------------------|
| F1 | | | | | |
| F2 | | | | | |

---

## Sign-off (do not complete until evidence exists)

| Role | Decision | Date |
|------|----------|------|
| Spencer | UAT complete — pass / fail with F-list | |
| Astra | Accept PSI v1 / send back to engineering | |

**PSI accepted:** ☐ Yes ☐ No — only if checks 1–4 evidence supports sign-off.

---

## PSI-ACCEPT-01 (Cursor — after Spencer fills this sheet)

Cursor may: run local harness, organise evidence files, summarise failure log for Astra — **no feature code, no deploy, no Railway env** unless Spencer approves a fix brief.

---

## Appendix A — Programme separation (agreed 2026-12-04)

| Programme | Status | Objective |
|-----------|--------|-----------|
| **PSI-00–08 v1** | Deployed — awaiting acceptance | Intelligence, conversation, memory, drafting, research, voice, honest capability representation. **Accept via checks 1–5 above + live benchmark.** |
| **Sarah All-Modules Access** | Ongoing / future | Personal Sarah as authorised conversational entry to the **whole** Sarah App — module data, actions, activity via **tools & services** (MK, STE, Activity Engine). **Not part of PSI sign-off.** |

**Distinctions to record in every review:**

- UI visibility ≠ Sarah can operate the module.
- API exists ≠ registered Personal Sarah tool.
- Tool registered ≠ orchestrator invokes it reliably.
- Tool succeeds ≠ end-to-end user workflow complete.
- Activity awareness ≠ authoritative status access.

Appendix B scores modules for **future SARAH-MODULE-ACCESS** scoping. Filling it during PSI UAT is optional reconnaissance; it does **not** block PSI acceptance.

---

## Appendix B — Module-access matrix (local — not PSI scorecard)

**Classification key** (one per cell, or short note):

| Code | Meaning |
|------|---------|
| **V** | Verified working (demonstrated in UAT) |
| **P** | Partially working |
| **T−** | Tool exists; invocation failed in test |
| **A−** | API exists; no Sarah tool |
| **NI** | Not implemented |
| **NT** | Not tested |

**Dimensions**

| Dim | Question |
|-----|----------|
| **K** | Knowledge — retrieve relevant module information? |
| **R** | Read — user's authorised records? |
| **A** | Action — permitted operations? |
| **Ac** | Activity — explain status & history? |
| **N** | Navigation — guide user to the right screen? |

| Module | K | R | A | Ac | N | Notes / evidence |
|--------|---|---|---|----|---|------------------|
| Personal Sarah (chat) | | | | | | |
| My Knowledge | | | | | | tools: list/search/read sections & docs; memories |
| Tasks | | | | | | list/get/create task; task workspace |
| Sarah Work | | | | | | work sessions; not all actions from free chat |
| Study | | | | | | task domain + MK-06; no separate study tool suite |
| News | | | | | | headlines/follow; not full edition/story tools |
| Discover | | | | | | org list / recommendations; not full Discover UX |
| Sarah Network (Company Sarah) | | | | | | askCompanySarahOnNetwork |
| Chats (company threads) | | | | | | summarize existing thread only |
| Chats (person / group) | | | | | | |
| Reminders / scheduled | | | | | | createPersonalReminder; due delivery |
| Notifications inbox | | | | | | |
| Home cards / SHI | | | | | | API exists; limited chat orchestration |
| Profile & preferences | | | | | | |
| Subscription / billing | | | | | | |
| Status / social feed | | | | | | |
| Open web / research | | | | | | searchOpenWeb, readOpenWebPage |
| World intelligence memory | | | | | | recallWorldContext (if enabled) |
| Recommendations / sponsored | | | | | | querySarahRecommendations |
| STE execution (commerce/book/pay) | | | | | | mostly stubs; approval-gated |

**Summary row (after testing):** Modules with any **V** on Action: ___ / Modules with majority **NI** or **A−**: ___

**Use:** Input to future `SARAH-MODULE-ACCESS` programme brief — keep separate from `psi-08-live.json` acceptance.

---

## Appendix C — SWI-WEB regression evidence (does not block PSI)

Live web research gaps found during PSI UAT are catalogued for the **Sarah Web Intelligence** programme. They **do not** change PSI-ACCEPT criteria.

| ID | Prompt | Date | Result | Doc |
|----|--------|------|--------|-----|
| SWI-REG-001 | How much is braiding in Harare? | 2026-12-08 | Fail — generic “search not relevant” | [SWI-WEB-00_REGRESSION_CATALOGUE.md](./SWI-WEB-00_REGRESSION_CATALOGUE.md), audit [SWI-WEB-00_RESEARCH_ENGINE_AUDIT.md](./SWI-WEB-00_RESEARCH_ENGINE_AUDIT.md) |

When logging similar failures: screenshot + transcript + optional `actions[]` from API if available.