# Sarah Call — programme index

**Product:** Sarah App · **Owner:** ZiricAI  
**Distinction:** **Sarah Voice** (PSI-07 turn-based) ≠ **Sarah Call** (real-time duplex programme)

---

## Milestone status

| ID | Name | Status |
|----|------|--------|
| SC-00 | Read-only audit | **Accepted** |
| SC-01 | Product + architecture specs | **Accepted** |
| SC-02 | UX design | **Accepted** 2026-12-07 (`SARAH_CALL_SC02_UX_DESIGN.md`) |
| SC-03 | Technical implementation | **In progress** — gateway + UI + Realtime negotiate (`SARAH_CALL_SC03_IMPLEMENTATION.md`) |
| SC-04 | Personal integration + test | Not started |
| SC-05 | Company integration + test | Not started |
| SC-06 | Mobile / privacy / reliability | Not started |
| SC-07 | Controlled release | Not started |

**Outstanding ops:** Production deploy parity vs audit commit `56d7512` (Railway / Netlify).

---

## Locked product decisions

- Personal + Company launch; Calls history; consent-gated transcripts; no default raw audio; in-app only; Sarah Voice unchanged; intelligence boundaries; company vertical routing preserved.

---

## Documents

| Doc | Purpose |
|-----|---------|
| [SARAH_CALL_SC01_PRODUCT_REQUIREMENTS.md](./SARAH_CALL_SC01_PRODUCT_REQUIREMENTS.md) | SC-01A |
| [SARAH_CALL_SC01_TECHNICAL_ARCHITECTURE.md](./SARAH_CALL_SC01_TECHNICAL_ARCHITECTURE.md) | SC-01B |
| [SARAH_CALL_SC01_DATA_SECURITY.md](./SARAH_CALL_SC01_DATA_SECURITY.md) | SC-01C |
| [SARAH_CALL_SC01_UX_REQUIREMENTS.md](./SARAH_CALL_SC01_UX_REQUIREMENTS.md) | SC-01D |
| [SARAH_CALL_SC02_UX_DESIGN.md](./SARAH_CALL_SC02_UX_DESIGN.md) | SC-02 design |

---

## SC-00 audit summary (reference)

Sarah Voice = MediaRecorder + `/api/personal-sarah/voice/transcribe|speak` + Listen; `streamingDuplex: false`. No WebRTC in main tree. Company chat routes via `companyReceptionChatService.js`.