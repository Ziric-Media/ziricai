import assert from "node:assert/strict";
import {
    effectiveDiscoverDirectoryEntry,
    isPortalSyncedDiscoverTenant,
} from "../services/discover/discoverPortalEntryMerge.js";

assert.ok(isPortalSyncedDiscoverTenant({ companyId: "kfc-za", seeded: true }));

const merged = effectiveDiscoverDirectoryEntry({
    companyId: "studio-88-za",
    seeded: true,
    coverUrl: "https://sarah.ziricai.com/assets/discover/sa-brands/studio-88-za-cover.jpg",
    shortDescription: "Catalog blurb",
    draft: {
        coverUrl: "/api/network/v1/listing-media/studio-cover/content",
        shortDescription: "Portal short description",
        gallery: [{ imageUrl: "/api/network/v1/listing-media/g1/content" }],
    },
});

assert.equal(merged.coverUrl, "/api/network/v1/listing-media/studio-cover/content");
assert.equal(merged.shortDescription, "Portal short description");
assert.equal(merged.gallery.length, 1);

console.log("discover-portal-entry-merge.test.mjs: ok");