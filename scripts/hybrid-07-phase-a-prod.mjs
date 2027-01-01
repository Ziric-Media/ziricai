#!/usr/bin/env node
/**
 * HYBRID-07 Phase A — authenticated production usage verification.
 *
 * Token stays local — never commit or paste full Bearer values.
 *
 *   set HYBRID07_ID_TOKEN=<firebase id token>
 *   node scripts/hybrid-07-phase-a-prod.mjs
 *
 * Optional:
 *   HYBRID07_LEARNING_SESSION_ID=<uuid>  — learning chat smoke
 *   HYBRID07_API=https://ziricai-production.up.railway.app
 */
import assert from "node:assert/strict";

const API = String(process.env.HYBRID07_API || "https://ziricai-production.up.railway.app").replace(/\/$/, "");
const token = String(process.env.HYBRID07_ID_TOKEN || process.env.SARAH_NEWS_ID_TOKEN || "").trim();

function pickUsage(u) {
    if (!u) return null;
    return {
        turnId: u.turnId,
        model: u.model,
        intelligenceTier: u.intelligenceTier,
        capabilityModule: u.capabilityModule,
        modelCalls: u.modelCalls,
        modelCallDetails: (u.modelCallDetails || []).map((r) => ({
            callIndex: r.callIndex,
            model: r.model,
            round: r.round,
            inputTokens: r.inputTokens,
            outputTokens: r.outputTokens,
            capabilityModule: r.capabilityModule,
        })),
        inputTokens: u.inputTokens,
        outputTokens: u.outputTokens,
        estimatedProviderCostUsd: u.estimatedProviderCostUsd,
        modelRouting: u.modelRouting,
    };
}

function fieldsMatch(a, b) {
    const pa = pickUsage(a);
    const pb = pickUsage(b);
    return JSON.stringify(pa) === JSON.stringify(pb);
}

async function api(method, path, body) {
    const res = await fetch(`${API}${path}`, {
        method,
        headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(120_000),
    });
    const json = await res.json().catch(() => ({}));
    return { status: res.status, json };
}

async function checkHealth() {
    const res = await fetch(`${API}/api/health`, { signal: AbortSignal.timeout(20_000) });
    const body = await res.json().catch(() => ({}));
    assert.equal(res.status, 200);
    assert.equal(body.status, "ok");
    return body.timestamp;
}

async function personalChatSmoke() {
    const { status, json } = await api("POST", "/api/personal-sarah/chat", {
        message: "Hi Sarah — HYBRID-07 Phase A attribution smoke.",
    });
    assert.equal(status, 200, `personal chat HTTP ${status}: ${JSON.stringify(json).slice(0, 200)}`);
    const usage = json.usageTurn;
    assert.ok(usage?.turnId, "usageTurn.turnId missing");
    assert.ok(usage?.model, "usageTurn.model missing");
    assert.ok(usage?.intelligenceTier != null, "usageTurn.intelligenceTier missing");
    assert.equal(usage.capabilityModule, "personal_sarah", "expected personal_sarah module");
    assert.ok(Number(usage.modelCalls) >= 1, "modelCalls");
    assert.ok(Array.isArray(usage.modelCallDetails), "modelCallDetails");
    assert.ok(typeof usage.estimatedProviderCostUsd === "number", "estimatedProviderCostUsd");

    const { status: gStatus, json: gJson } = await api("GET", `/api/personal-sarah/usage/turns/${usage.turnId}`);
    assert.equal(gStatus, 200, `usage GET ${gStatus}`);
    assert.ok(fieldsMatch(usage, gJson.usageTurn), "persisted usageTurn differs from chat response");

    return pickUsage(usage);
}

async function learningSmoke(sessionId) {
    const { status, json } = await api("POST", `/api/personal-sarah/learning/sessions/${sessionId}/chat`, {
        message: "HYBRID-07 learning attribution smoke — one short sentence please.",
    });
    assert.equal(status, 200, `learning chat HTTP ${status}: ${JSON.stringify(json).slice(0, 200)}`);
    const usage = json.usageTurn;
    assert.equal(usage?.capabilityModule, "sarah_learning", "learning capabilityModule");
    return pickUsage(usage);
}

async function listLearningSessions() {
    const { status, json } = await api("GET", "/api/personal-sarah/learning/sessions?limit=5");
    if (status !== 200) return null;
    const sessions = json.sessions || [];
    return sessions[0]?.id || sessions[0]?.sessionId || null;
}

async function main() {
    if (!token) {
        console.error(
            "HYBRID-07 Phase A blocked: set HYBRID07_ID_TOKEN (Firebase ID token) in your shell — not in repo."
        );
        process.exit(2);
    }

    const healthTs = await checkHealth();
    console.log(JSON.stringify({ phase: "A", api: API, health: healthTs, deploymentNote: "90508905 until redeploy" }, null, 2));

    const personal = await personalChatSmoke();
    console.log(JSON.stringify({ test: "personal_chat", usageTurn: personal }, null, 2));

    let learningId = String(process.env.HYBRID07_LEARNING_SESSION_ID || "").trim();
    if (!learningId) learningId = await listLearningSessions();
    if (learningId) {
        const learning = await learningSmoke(learningId);
        console.log(JSON.stringify({ test: "learning_chat", sessionId: learningId, usageTurn: learning }, null, 2));
    } else {
        console.log(JSON.stringify({ test: "learning_chat", skipped: "no session id — set HYBRID07_LEARNING_SESSION_ID" }));
    }

    console.log(
        JSON.stringify({
            test: "attachment_vision",
            skipped: "manual — send image in Sarah app; confirm modelCallDetails vision model and round -1",
        })
    );
    console.log(
        JSON.stringify({
            test: "openai_reconcile",
            manual:
                "Compare OpenAI dashboard completions in this window to sum(modelCalls) from tests above (+ any vision if attachment tested).",
        })
    );
    console.log("hybrid-07-phase-a-prod.mjs: ok");
}

main().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
});