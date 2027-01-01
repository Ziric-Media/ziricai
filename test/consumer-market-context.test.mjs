import test from "node:test";
import assert from "node:assert/strict";
import {
    sarahNewsRegionsForCountryCode,
    inferDiscoverListingMarketCountry,
    discoverListingMatchesConsumerMarket,
    normalizeCountryCode,
} from "../services/users/consumerMarketContext.js";

test("India news regions", () => {
    assert.deepEqual(sarahNewsRegionsForCountryCode("IN"), ["in", "world"]);
});

test("China news regions", () => {
    assert.deepEqual(sarahNewsRegionsForCountryCode("CN"), ["cn", "world"]);
});

test("Nigeria news regions", () => {
    assert.deepEqual(sarahNewsRegionsForCountryCode("NG"), ["ng", "africa", "world"]);
});

test("UAE news regions", () => {
    assert.deepEqual(sarahNewsRegionsForCountryCode("AE"), ["ae", "world"]);
});

test("Singapore news regions", () => {
    assert.deepEqual(sarahNewsRegionsForCountryCode("SG"), ["sg", "sea", "world"]);
});

test("UK and US news regions", () => {
    assert.deepEqual(sarahNewsRegionsForCountryCode("GB"), ["gb", "world"]);
    assert.deepEqual(sarahNewsRegionsForCountryCode("US"), ["us", "world"]);
});

test("discover listing market inference", () => {
    assert.equal(inferDiscoverListingMarketCountry({ location: "Mumbai, India" }), "IN");
    assert.equal(inferDiscoverListingMarketCountry({ companyId: "demo-za" }), "ZA");
});

test("discover market filter legacy SA listings", () => {
    const legacy = { companyId: "educare", location: "Sandton" };
    assert.equal(discoverListingMatchesConsumerMarket(legacy, "ZA"), true);
    assert.equal(discoverListingMatchesConsumerMarket(legacy, "IN"), false);
});

test("normalize country names", () => {
    assert.equal(normalizeCountryCode("India"), "IN");
    assert.equal(normalizeCountryCode("cn"), "CN");
});