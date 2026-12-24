# Status starter images (SEED-03)

Optional JPEG/PNG files referenced from `STATUS_STARTER_V1_SEED_LIBRARY.json`:

```
docs/content/assets/seeds/{slug}/01.jpg … 04.jpg
```

The provision script skips missing files and publishes text-only posts. Add licensed or original artwork per slug when ready.

Refresh JSON from the source module:

```bash
node scripts/export-status-starter-library-json.mjs
```