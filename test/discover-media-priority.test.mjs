import assert from "node:assert/strict";
import {
    isDiscoverDemoCoverUrl,
    isDiscoverListingMediaUrl,
    pickBestDiscoverCoverUrl,
} from "../services/discover/discoverMediaPriority.js";

assert.ok(isDiscoverListingMediaUrl("/api/network/v1/listing-media/abc/content"));
assert.ok(!isDiscoverListingMediaUrl("https://sarah.ziricai.com/assets/discover/sa-brands/mtn-za-cover.jpg"));

assert.ok(isDiscoverDemoCoverUrl("assets/discover/market-placeholder-cover.svg"));
assert.ok(isDiscoverDemoCoverUrl("https://picsum.photos/seed/x/1200/675"));
assert.ok(!isDiscoverDemoCoverUrl("https://sarah.ziricai.com/assets/discover/sa-brands/mtn-za-cover.jpg"));

const portal = pickBestDiscoverCoverUrl({
    companyId: "mtn-za",
    coverUrl: "https://sarah.ziricai.com/assets/discover/sa-brands/mtn-za-cover.jpg",
    gallery: [{ imageUrl: "/api/network/v1/listing-media/upload-1/content" }],
});
assert.equal(portal, "/api/network/v1/listing-media/upload-1/content");

console.log("discover-media-priority.test.mjs: ok");