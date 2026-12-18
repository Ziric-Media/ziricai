#!/usr/bin/env node
/**
 * Writes users/js/discover-sa-national-brands.js from saNationalBrandCatalog.js
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { listSaNationalBrands, toMockDiscoverCard } from "../services/discover/saNationalBrandCatalog.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const targets = [
    path.join(ROOT, "users", "js", "discover-sa-national-brands.js"),
    path.join(ROOT, "prototype", "sarah-app-ux", "js", "discover-sa-national-brands.js"),
];

const cards = listSaNationalBrands().map(toMockDiscoverCard);

const js = `/** Auto-generated — run: node scripts/build-discover-sa-brands-browser.mjs */
window.DISCOVER_SA_NATIONAL_BRANDS = ${JSON.stringify(cards, null, 2)};
`;

for (const out of targets) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, js, "utf8");
    console.log(`Wrote ${out} (${cards.length} listings)`);
}