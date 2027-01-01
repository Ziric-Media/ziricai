# VOX — Zimbabwe voice pronunciation programme (PSI-07 workstream)

| Phase | Deliverable | Status |
|-------|-------------|--------|
| **VOX-00** | Pipeline audit | [VOX-00_VOICE_PIPELINE_AUDIT.md](./VOX-00_VOICE_PIPELINE_AUDIT.md) |
| **VOX-01** | Structured dictionary | `services/sarah/personal/psi/vox/shonaPronunciationDictionary.json` |
| **VOX-02** | Language / name detection | `shonaLanguageDetection.js` |
| **VOX-03** | Processing layer | `pronunciationProcessingLayer.js` (display vs speak) |
| **VOX-04** | Reference audio catalog | `referenceAudioManifest.json` + `users/assets/vox/reference/` |
| **VOX-05** | TTS benchmark harness | `scripts/vox-05-tts-benchmark.mjs` |
| **VOX-06** | User overrides + API + UI | `pronunciationPreferencesService.js`, Listen sheet |
| **VOX-07** | Acceptance | [VOX-07_ACCEPTANCE.md](./VOX-07_ACCEPTANCE.md), `test/vox-pronunciation.test.mjs` |

**Ongoing:** expand dictionary; record VOX-04 clips; compare providers in VOX-05 with Spencer ear scores.