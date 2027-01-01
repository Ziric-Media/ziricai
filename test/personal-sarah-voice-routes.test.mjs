#!/usr/bin/env node
/**
 * PSI-07 — Personal Sarah voice routes must be mounted (Listen 404 regression).
 */
import assert from "node:assert/strict";
import express from "express";

const {
    mountPersonalSarahVoiceRoutes,
    PERSONAL_SARAH_VOICE_ROUTE_SPECS,
} = await import("../services/api/personalSarahRoutes.js");

const app = express();
app.use(express.json());
mountPersonalSarahVoiceRoutes(app);

const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
});
const { port } = server.address();

try {
    for (const spec of PERSONAL_SARAH_VOICE_ROUTE_SPECS) {
        const init = { method: spec.method, headers: { Accept: "application/json" } };
        if (spec.method === "POST") {
            init.headers["Content-Type"] = "application/json";
            init.body = JSON.stringify(spec.path.includes("speak") ? { text: "hi" } : {});
        }
        const res = await fetch(`http://127.0.0.1:${port}${spec.path}`, init);
        assert.notEqual(res.status, 404, `${spec.method} ${spec.path} must be mounted (got ${res.status})`);
    }
    console.log("personal-sarah-voice-routes.test.mjs: ok");
} finally {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
}