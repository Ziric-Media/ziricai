import assert from "node:assert/strict";
import {
    buildIntlMarketBrandDirectoryEntries,
    listIntlMarketNationalBrands,
    mockDiscoverCardsForMarket,
} from "../services/discover/marketNationalBrandCatalog.js";

for (const code of ["US", "AE", "CN", "IN", "NG", "KE", "GB", "SG", "MY", "AU", "CA", "ZW"]) {
    assert.equal(listIntlMarketNationalBrands(code).length, 6, code);
}
assert.equal(listIntlMarketNationalBrands("ZA").length, 0);

const usCards = mockDiscoverCardsForMarket("US");
assert.equal(usCards[0].marketCountry, "US");
assert.ok(usCards[0].image.includes("assets/discover/"));

const dir = buildIntlMarketBrandDirectoryEntries();
assert.equal(dir.length, 72);
assert.equal(dir.find((e) => e.companyId === "jio-in")?.country, "IN");
assert.equal(dir.find((e) => e.companyId === "starbucks-us")?.country, "US");

console.log("market-national-brand-catalog.test.mjs: ok");