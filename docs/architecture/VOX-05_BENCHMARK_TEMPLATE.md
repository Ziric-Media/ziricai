# VOX-05 — TTS provider benchmark template

Run automated slice:

```bash
node scripts/vox-05-tts-benchmark.mjs
node scripts/vox-05-tts-benchmark.mjs --openai   # requires OPENAI_API_KEY
```

Manual columns (1–5) for each phrase:

| Provider | Tatenda sentence | Mhoroi sentence | DJ Ollah sentence | Ministry sentence |
|----------|------------------|-----------------|-------------------|-------------------|
| OpenAI `shimmer` | | | | |
| Azure (if tested) | | | | |
| Google (if tested) | | | | |

Use **display** text in UI; note whether VOX speak-forms were applied (`POST .../pronunciation/preview`).