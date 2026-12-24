import assert from "node:assert/strict";
import {
    resolvePersonalSarahModelPolicy,
    PERSONAL_SARAH_DEFAULT_MODEL,
} from "../services/sarah/personal/personalSarahModelPolicy.js";

const prev = { ...process.env };

function resetEnv() {
    delete process.env.OPENAI_MODEL;
    delete process.env.PERSONAL_SARAH_DEFAULT_MODEL;
    delete process.env.PERSONAL_SARAH_PREMIUM_MODEL;
    delete process.env.PERSONAL_SARAH_ALL_PREMIUM;
}

try {
    resetEnv();
    let p = resolvePersonalSarahModelPolicy();
    assert.equal(p.modelId, PERSONAL_SARAH_DEFAULT_MODEL);
    assert.equal(p.tier, "default");

    process.env.OPENAI_MODEL = "gpt-4.1";
    p = resolvePersonalSarahModelPolicy();
    assert.equal(p.modelId, "gpt-4.1");
    assert.equal(p.tier, "ops_override");

    resetEnv();
    p = resolvePersonalSarahModelPolicy({ entitlements: { sarahLimits: { premiumModels: true } } });
    assert.equal(p.modelId, "gpt-4o");
    assert.equal(p.tier, "premium");

    process.env.PERSONAL_SARAH_PREMIUM_MODEL = "gpt-4.1";
    p = resolvePersonalSarahModelPolicy({ entitlements: { sarahLimits: { premiumModels: true } } });
    assert.equal(p.modelId, "gpt-4.1");

    console.log("psi-01-model-policy.test.mjs OK");
} finally {
    process.env = prev;
}