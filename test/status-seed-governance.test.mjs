/**
 * SEED-02 — Status seed accounts governance.
 */
process.env.STORAGE_BACKEND = "memory";
process.env.PLATFORM_API_KEY = "test-seed-platform-key";

import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { mountStatusSeedRoutes } from "../services/api/statusSeedRoutes.js";
import { clearStatusSeedAccountsForTests } from "../services/platformGovernance/statusSeedAccountService.js";
import { clearConsumerProfilesForPlatformTests } from "../services/users/consumerProfileService.js";
import {
    clearConsumerStatusPostsForTests,
    listMergedPublicStatusFeed,
} from "../services/network/networkConsumerStatusPostService.js";

const API_HEADERS = {
    "Content-Type": "application/json",
    "x-platform-api-key": process.env.PLATFORM_API_KEY,
};

async function withApp(fn) {
    const app = express();
    app.use(express.json({ limit: "2mb" }));
    mountStatusSeedRoutes(app);
    const server = app.listen(0);
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;
    try {
        await fn(base);
    } finally {
        await new Promise((r) => server.close(r));
    }
}

test("provision seed, publish post, appears in merged feed", async () => {
    clearStatusSeedAccountsForTests();
    clearConsumerProfilesForPlatformTests();
    clearConsumerStatusPostsForTests();

    await withApp(async (base) => {
        const prov = await fetch(`${base}/api/platform/governance/status-seeds/provision`, {
            method: "POST",
            headers: API_HEADERS,
            body: JSON.stringify({
                programmeId: "status_starter_v1",
                slug: "businessspotlight",
                displayName: "Business Spotlight",
                category: "business",
                profile: {
                    firstName: "Business",
                    lastName: "Spotlight",
                    preferredName: "Business Spotlight",
                    phone: "+27123456789",
                    city: "Johannesburg",
                    country: "South Africa",
                    countryCode: "ZA",
                },
                networkPerson: { headline: "SMB tips", bio: "Fictional starter profile." },
            }),
        });
        assert.equal(prov.status, 201);
        const provJson = await prov.json();
        const uid = provJson.data.account.uid;
        assert.ok(uid);

        const postRes = await fetch(`${base}/api/platform/governance/status-seeds/${uid}/posts`, {
            method: "POST",
            headers: API_HEADERS,
            body: JSON.stringify({
                body: "Welcome to our starter community on Sarah Status.",
                publish: "now",
                contentKind: "announcement",
            }),
        });
        assert.equal(postRes.status, 201);
        const postJson = await postRes.json();
        assert.equal(postJson.data.post.status, "published");
        assert.equal(postJson.data.post.publishSource, "mission_control");

        const feed = await listMergedPublicStatusFeed({ limit: 20 });
        assert.ok(feed.some((p) => p.body?.includes("starter community")));
    });
});

test("paused seed cannot publish", async () => {
    clearStatusSeedAccountsForTests();
    clearConsumerProfilesForPlatformTests();
    clearConsumerStatusPostsForTests();

    await withApp(async (base) => {
        const prov = await fetch(`${base}/api/platform/governance/status-seeds/provision`, {
            method: "POST",
            headers: API_HEADERS,
            body: JSON.stringify({
                slug: "pausedco",
                displayName: "Paused Co",
                category: "creator",
                profile: { firstName: "Paused", lastName: "Account", preferredName: "Paused Co", phone: "+27111111111", city: "Cape Town", country: "South Africa", countryCode: "ZA" },
            }),
        });
        const uid = (await prov.json()).data.account.uid;

        const pause = await fetch(`${base}/api/platform/governance/status-seeds/${uid}/pause`, {
            method: "POST",
            headers: API_HEADERS,
        });
        assert.equal(pause.status, 200);

        const postRes = await fetch(`${base}/api/platform/governance/status-seeds/${uid}/posts`, {
            method: "POST",
            headers: API_HEADERS,
            body: JSON.stringify({ body: "Should fail", publish: "now" }),
        });
        assert.equal(postRes.status, 403);
    });
});