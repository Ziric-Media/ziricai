import test from "node:test";
import assert from "node:assert/strict";
import {
    listSaNationalBrands,
    buildSaNationalBrandDirectoryEntries,
    toMockDiscoverCard,
} from "../services/discover/saNationalBrandCatalog.js";

test("SA national brand catalog has 20 listings across verticals", () => {
    const brands = listSaNationalBrands();
    assert.equal(brands.length, 20);
    const verticals = new Set(brands.map((b) => b.vertical));
    assert.ok(verticals.has("food"));
    assert.ok(verticals.has("banking"));
    assert.ok(verticals.has("telecom"));
    assert.ok(verticals.has("clothing"));
    assert.ok(verticals.has("hotels"));
});

test("directory and mock cards include products", () => {
    const brand = listSaNationalBrands().find((b) => b.companyId === "kfc-za");
    assert.ok(brand);
    const dir = buildSaNationalBrandDirectoryEntries().find((e) => e.companyId === "kfc-za");
    assert.ok(dir.products?.length >= 3);
    assert.equal(dir.discoverability, "public");
    const card = toMockDiscoverCard(brand);
    assert.equal(card.categories[0], "food");
    assert.ok(card.products.length >= 3);
});