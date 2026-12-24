#!/usr/bin/env node
/**
 * Writes users/js/discover-market-national-brands.js (ZA + US + AE + CN).
 * Also refreshes discover-sa-national-brands.js for backward compatibility.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { listSaNationalBrands, toMockDiscoverCard } from "../services/discover/saNationalBrandCatalog.js";
import { INTL_DISCOVER_MARKET_CODES, mockDiscoverCardsForMarket } from "../services/discover/marketNationalBrandCatalog.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

/** @type {Record<string, object[]>} */
const byMarket = {
    ZA: listSaNationalBrands().map(toMockDiscoverCard),
};
for (const code of INTL_DISCOVER_MARKET_CODES) {
    byMarket[code] = mockDiscoverCardsForMarket(code);
}

const marketJs = `/** Auto-generated — run: node scripts/build-discover-market-brands-browser.mjs */
window.DISCOVER_MARKET_NATIONAL_BRANDS = ${JSON.stringify(byMarket, null, 2)};
window.DISCOVER_SA_NATIONAL_BRANDS = window.DISCOVER_MARKET_NATIONAL_BRANDS.ZA || [];
`;

const targets = [
    path.join(ROOT, "users", "js", "discover-market-national-brands.js"),
    path.join(ROOT, "prototype", "sarah-app-ux", "js", "discover-market-national-brands.js"),
    path.join(ROOT, "users", "js", "discover-sa-national-brands.js"),
    path.join(ROOT, "prototype", "sarah-app-ux", "js", "discover-sa-national-brands.js"),
];

const saOnlyJs = `/** Auto-generated — run: node scripts/build-discover-market-brands-browser.mjs */
window.DISCOVER_SA_NATIONAL_BRANDS = ${JSON.stringify(byMarket.ZA, null, 2)};
`;

for (const out of targets.slice(0, 2)) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, marketJs, "utf8");
    console.log(`Wrote ${out}`);
}
for (const out of targets.slice(2)) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, saOnlyJs, "utf8");
    console.log(`Wrote ${out} (${byMarket.ZA.length} ZA listings)`);
}

for (const code of Object.keys(byMarket)) {
    console.log(`  ${code}: ${byMarket[code].length} listings`);
}