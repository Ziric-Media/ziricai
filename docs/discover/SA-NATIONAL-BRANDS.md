# SA national brands — Discover demo catalogue

**Purpose:** Twenty well-known South African brands across food, banking, telecom, clothing, and hotels for Sarah App Discover UX and optional real tenant portals.

**Disclaimer:** Listings are built from **public website positioning** for demo/directory purposes. They are **not** official partner tenants until each brand is onboarded and verified.

## Catalogue

| Vertical | Company IDs |
|----------|-------------|
| Food & catering | `kfc-za`, `hungry-lion-za`, `chicken-licken-za`, `pedros-za` |
| Banking | `fnb-za`, `capitec-za`, `absa-za`, `tymebank-za` |
| Telecom | `vodacom-za`, `mtn-za`, `cellc-za` |
| Clothing | `mr-price-za`, `jet-za`, `edgars-za`, `ackermans-za`, `total-sports-za`, `studio-88-za` |
| Hotels | `sun-city-za`, `legacy-hotels-za`, `kingdom-hotel-za` |

Source of truth: `services/discover/saNationalBrandCatalog.js`

## Sarah App (mock / offline)

1. `node scripts/build-discover-sa-brands-browser.mjs` → `users/js/discover-sa-national-brands.js`
2. `node scripts/fetch-sa-brand-discover-images.mjs` → `users/assets/discover/sa-brands/*`
3. `index.html` loads `discover-sa-national-brands.js` before `mock-data.js`

## Production Discover + portals

```bash
# Images + browser bundle (dev)
node scripts/build-discover-sa-brands-browser.mjs
node scripts/fetch-sa-brand-discover-images.mjs

# Firestore tenants + KB + directory (requires Admin .env)
node scripts/provision-sa-discover-brands.mjs

# Directory seeds load automatically on API start (in-memory + Firestore hydrate).
# Full Firebase tenant + portal: run provision script when onboarding each brand.
```

Env:

- `SA_BRANDS_ONLY=kfc-za,fnb-za` — subset provision
- `SA_BRANDS_SKIP_EXISTING=1` — skip `provisionOperatorTenant` when company doc exists
- `DISCOVER_DEMO_OWNER_EMAIL` — shared demo owner (default `discover+brands@ziricai.com`)

After provision, portal URLs come from `portalUrlForCompany(companyId)`; Sarah Discover deep links: `https://sarah.ziricai.com/#discover/{companyId}`.