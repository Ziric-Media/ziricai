# International Sarah — UAT checklist (Spencer)

Branch: `recovery/sarah-tasks-integration` · PR [#4](https://github.com/Ziric-Media/ziricai/pull/4) · Head: `82174aa` (Dec 2026).

Production: **Sarah** https://sarah.ziricai.com · **API** https://ziricai-production.up.railway.app

## 1. Profile country

1. Sign in → **Profile** → set **Country** (e.g. US, IN, NG, ZA).
2. Hard refresh (or clear site data if country stuck).
3. Confirm News setup shows regions aligned to country.

## 2. Home (after ≥1 chat session)

Four cards × four bullets: **News**, **Tasks** (incl. gov hints), **Network**, **Learning**.

## 3. Discover demo listings

| Country | Expect |
|---------|--------|
| ZA | 20 SA national brands + live listings |
| US, AE, CN, IN, NG, KE, GB, SG, MY, AU, CA, ZW | 6 demo brands each + live listings |
| Other / unset | Live listings; demo pack only when country matches |

Covers and favicons: `users/assets/discover/{xx}-brands/` (rebuild: `node scripts/build-discover-market-brands-browser.mjs`).

## 4. Learn

**Your level & curriculum** block; save profile. API:  
`/api/platform/education/market-options?country=XX`

Curriculum seeds: 13 countries under `data/education/` (see `test/education-curriculum-seeds.test.mjs`).

## 5. Tasks → Government

Department list matches profile country (ZA full list; NG, KE, GB, US, AE, IN, SG, MY, AU, etc. via `governmentMarketDirectory`).

## 6. Asset refresh (optional)

```bash
node scripts/fetch-market-brand-discover-images.mjs --country=US --force
node scripts/build-discover-market-brands-browser.mjs
npm run sync:sarah-ux && npm run deploy:sarah
```

## 7. Merge PR #4

CI: 13/13 on head. After merge: Railway auto-deploy from `main` if configured; else `npx @railway/cli up` from `main`. Redeploy Sarah from `main` users/.