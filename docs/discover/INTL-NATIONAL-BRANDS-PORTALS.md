# International national brands — Discover portals

Same pattern as [SA-NATIONAL-BRANDS.md](./SA-NATIONAL-BRANDS.md): catalogue tenants with **company portals** on `app.ziricai.com`.

## Portal login (per tenant)

| Field | Pattern |
|--------|---------|
| Email | `discover+{slug}@ziricai.com` |
| Password | `{slug}@2026` |
| `{slug}` | Company id **without** the trailing `-{country}` code (e.g. `fairprice-sg` → `fairprice`) |
| Portal URL | `https://app.ziricai.com/?company={companyId}` |

### Spencer banner batch (provisioned Dec 2026)

| Company | ID | Email | Password |
|---------|-----|--------|----------|
| Chicken Inn | `chicken-inn-zw` | discover+chicken-inn@ziricai.com | chicken-inn@2026 |
| FairPrice | `fairprice-sg` | discover+fairprice@ziricai.com | fairprice@2026 |
| ICBC | `icbc-cn` | discover+icbc@ziricai.com | icbc@2026 |
| Java House | `java-house-ke` | discover+java-house@ziricai.com | java-house@2026 |
| Barclays | `barclays-gb` | discover+barclays@ziricai.com | barclays@2026 |
| Airtel | `airtel-in` | discover+airtel@ziricai.com | airtel@2026 |
| Commonwealth Bank | `commbank-au` | discover+commbank@ziricai.com | commbank@2026 |
| DBS | `dbs-sg` | discover+dbs@ziricai.com | dbs@2026 |
| Bunnings | `bunnings-au` | discover+bunnings@ziricai.com | bunnings@2026 |
| GTBank | `gtbank-ng` | discover+gtbank@ziricai.com | gtbank@2026 |
| Equity Bank | `equity-ke` | discover+equity@ziricai.com | equity@2026 |
| Access Bank | `access-bank-ng` | discover+access-bank@ziricai.com | access-bank@2026 |
| Coles | `coles-au` | discover+coles@ziricai.com | coles@2026 |
| Changi Airport Group | `changi-sg` | discover+changi@ziricai.com | changi@2026 |
| CBZ | `cbz-zw` | discover+cbz@ziricai.com | cbz@2026 |
| Econet Wireless | `econet-zw` | discover+econet@ziricai.com | econet@2026 |
| Grab | `grab-sg` | discover+grab@ziricai.com | grab@2026 |

## Provision (production Firebase)

```bash
# Tenants + directory + KB + network entity
railway run node scripts/provision-intl-discover-brands.mjs

# Per-tenant Firebase Auth passwords (discover+slug / slug@2026)
railway run node scripts/set-discover-brand-owner-credentials.mjs
```

Subset:

```bash
INTL_BRANDS_ONLY=fairprice-sg,dbs-sg railway run node scripts/provision-intl-discover-brands.mjs
INTL_BRANDS_SKIP_EXISTING=1 railway run node scripts/provision-intl-discover-brands.mjs
```

Catalogue source: `services/discover/marketNationalBrandCatalog.js`. Portal draft saves sync to Sarah Discover via `discoverPortalEntryMerge.js` (`getMarketNationalBrand`).