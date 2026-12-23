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

1. `node scripts/build-discover-market-brands-browser.mjs` → `users/js/discover-market-national-brands.js` (ZA + international packs per `marketNationalBrandCatalog.js`) and refreshes `discover-sa-national-brands.js` (ZA only)
2. `node scripts/fetch-market-brand-discover-images.mjs --all` → logos (site favicon) + cover/product art under `users/assets/discover/{us-brands,…}/`; `--logos-only` retries missing favicons; rebuild browser bundle after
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

## Production provision (2026-12-18)

All **20** tenants provisioned via `railway run node scripts/provision-sa-discover-brands.mjs` (gate `SA-DISCOVER-BRANDS`, exit 0).

| Item | Value |
|------|--------|
| Portal login (per tenant) | Email `discover+{slug}@ziricai.com`, password `{slug}@2026` — `{slug}` = company id without `-za` (e.g. `fnb-za` → `discover+fnb@ziricai.com` / `fnb@2026`) |
| Apply / refresh logins | `railway run node scripts/set-sa-discover-brand-owner-credentials.mjs` |
| Tenant class | `DISCOVER DEMO` |
| Per tenant | Company Sarah (`client_support`), 3 KB docs (`about`, `offerings`, `sarah`), directory + SN-ID entity |
| Portal pattern | `https://app.ziricai.com/?company={companyId}` |

Re-run safely: `SA_BRANDS_SKIP_EXISTING=1 railway run node scripts/provision-sa-discover-brands.mjs` (refreshes directory + KB only when company docs exist).

### Publish blocked (“not eligible to be listed on Sarah Network”)

Provisioned brands use `DISCOVER DEMO` + `@ziricai.com` owners; **legacy API** classifies them as **TEST** unless allow-listed.

- **Fast (no deploy):** On the **API** Railway service, set `SARAH_NETWORK_PILOT_COMPANY_IDS` to include every brand id you publish (comma-separated, keep `smilemore-demo` if needed). All 20 ids end with `-za` (see table above).
- **Proper:** Deploy API with `networkEligibility.js` / `tenantClassification.js` fixes so SA catalogue + `DISCOVER DEMO` → eligible automatically.