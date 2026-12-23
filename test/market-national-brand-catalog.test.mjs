import assert from "node:assert/strict";
import {
    buildIntlMarketBrandDirectoryEntries,
    listIntlMarketNationalBrands,
    mockDiscoverCardsForMarket,
} from "../services/discover/marketNationalBrandCatalog.js";

assert.equal(listIntlMarketNationalBrands("US").length, 6);
assert.equal(listIntlMarketNationalBrands("AE").length, 6);
assert.equal(listIntlMarketNationalBrands("CN").length, 6);
assert.equal(listIntlMarketNationalBrands("ZA").length, 0);

const usCards = mockDiscoverCardsForMarket("US");
assert.equal(usCards[0].marketCountry, "US");
assert.match(usCards[0].image, /market-placeholder/);

const dir = buildIntlMarketBrandDirectoryEntries();
assert.equal(dir.length, 18);
assert.equal(dir.find((e) => e.companyId === "starbucks-us")?.country, "US");

console.log("market-national-brand-catalog.test.mjs: ok");