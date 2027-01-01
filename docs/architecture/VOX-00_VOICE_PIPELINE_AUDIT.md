# VOX-00 — Sarah Voice pipeline audit

**Date:** 2026-12-10  
**Programme:** PSI-07 Sarah Voice · **VOX** Zimbabwe / Shona pronunciation workstream  

---

## Pipeline today

| Stage | Component | Notes |
|-------|-----------|--------|
| **Input (mic)** | `POST /api/personal-sarah/voice/transcribe` | OpenAI Whisper (`OPENAI_WHISPER_MODEL`) |
| **Output (Listen)** | `POST /api/personal-sarah/voice/speak` | OpenAI TTS (`PERSONAL_SARAH_TTS_MODEL`, voice `PERSONAL_SARAH_TTS_VOICE`, default `shimmer`) |
| **Client** | `users/js/app.js` — chunked prefetch, narration overlay | Sends **display** text to API; server applies VOX layer |
| **Routing** | `live-bridge.mjs` | Voice paths call Railway directly (Netlify proxy timeout) |
| **Cache** | Server LRU + client `psiTtsCache` | Keyed on display text |

## Provider language support (Shona)

| Provider | Shona TTS | Notes |
|----------|-----------|--------|
| OpenAI TTS | Not listed | English-multilingual model; relies on **speak-form hints** (VOX-03) |
| Azure | `sn-ZW` STT; limited TTS voices | Benchmark in VOX-05 |
| Google Cloud TTS | No Shona voice in public catalogue | Benchmark in VOX-05 |

## Gaps addressed by VOX-01–07

1. No structured dictionary → `vox/shonaPronunciationDictionary.json`  
2. No name/language detection → `shonaLanguageDetection.js`  
3. No user corrections → `pronunciationPreferencesService.js` + UI sheet  
4. No reference audio → `referenceAudioManifest.json` + `/assets/vox/reference/`  
5. No acceptance tests → `test/vox-pronunciation.test.mjs` + `VOX-07_ACCEPTANCE.md`  

## Env vars

| Variable | Default | Purpose |
|----------|---------|---------|
| `PERSONAL_SARAH_VOICE_TTS` | `true` | Kill-switch Listen |
| `PERSONAL_SARAH_TTS_MODEL` | `tts-1` | OpenAI TTS model |
| `PERSONAL_SARAH_TTS_VOICE` | `shimmer` | Voice id |
| `PERSONAL_SARAH_TTS_MAX_CHARS` | `2200` | Clip length |
| `OPENAI_API_KEY` | — | Required for mic + Listen |