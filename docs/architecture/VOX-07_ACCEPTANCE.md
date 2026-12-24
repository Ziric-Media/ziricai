# VOX-07 — Voice pronunciation acceptance (Spencer UAT)

**Surface:** [sarah.ziricai.com](https://sarah.ziricai.com) → Personal Sarah → **Listen**  
**API:** Railway `ziricai` (VOX routes under `/api/personal-sarah/voice/pronunciation/*`)

---

## Automated gate (CI / local)

```bash
node --test test/vox-pronunciation.test.mjs
```

Pass = all tests green.

---

## Manual scoring (1–5 per item)

Score **5** = natural Zimbabwean name/word; **3** = understandable; **1** = clearly wrong.

| ID | Action | Pass when |
|----|--------|-----------|
| VOX-UAT-01 | Listen to: “Dr. Tatenda Mavetera is Zimbabwe's ICT Minister.” | Tatenda + Mavetera not anglicised gibberish |
| VOX-UAT-02 | Listen to: “Mhoroi — mangwanani from Harare.” | Greeting + place improved vs pre-VOX |
| VOX-UAT-03 | Open Listen → **Fix a name** → word `Tatenda`, speak `Tah-TEN-dah-test` → save → Listen again | Hear customised form |
| VOX-UAT-04 | Profile → Voice pronunciation list shows saved override | Override persisted after reload |
| VOX-UAT-05 | `GET` lexicon (signed in) returns ≥30 entries | Dictionary deployed |

---

## Regression

After deploy, run:

```bash
node scripts/verify-personal-sarah-voice-routes.mjs
npm run test:vox
```

---

## Recording backlog (VOX-04)

When native speakers record clips, drop MP3s in `users/assets/vox/reference/` per `referenceAudioManifest.json` and set `status` to `verified`.