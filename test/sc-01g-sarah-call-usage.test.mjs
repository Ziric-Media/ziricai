/**
 * SC-01G — Sarah Call usage attribution (HYBRID sarah_call module).
 */
import assert from "node:assert/strict";
import { HYBRID_MODULE } from "../services/ai/hybridModelRouter.js";
import {
    clearSarahCallsForTests,
    createCallRecord,
    loadCall,
} from "../services/sarah/call/sarahCallStore.js";
import { endSarahCall } from "../services/sarah/call/sarahCallService.js";
import {
    finalizeSarahCallUsage,
    parseSarahCallProviderUsage,
    sarahCallUsageTurnId,
} from "../services/sarah/call/sarahCallUsage.js";
import {
    clearPersonalSarahTurnUsageStoreForTests,
    getPersonalSarahTurnUsage,
} from "../services/sarah/personal/personalSarahTurnUsageStore.js";

process.env.STORAGE_BACKEND = "memory";
process.env.SARAH_CALL_ENABLED = "true";

const UID = "sc01g-user";

async function run() {
    clearSarahCallsForTests();
    clearPersonalSarahTurnUsageStoreForTests();

    const row = await createCallRecord({
        uid: UID,
        scope: "company",
        companyId: "co_demo",
        companyName: "Demo Co",
        transcriptConsent: "declined",
    });
    const active = {
        ...(await loadCall(UID, row.callId)),
        status: "active",
        connectedAt: new Date(Date.now() - 120_000).toISOString(),
        durationSec: 120,
        realtimeModel: "gpt-4o-realtime-preview-2024-12-17",
        providerSessionRef: "sess_mock",
    };
    const { saveCall } = await import("../services/sarah/call/sarahCallStore.js");
    await saveCall(active);

    const turnId = sarahCallUsageTurnId(row.callId);
    assert.match(turnId, /^pturn_call_/);

    const parsed = parseSarahCallProviderUsage({
        realtimeUsage: {
            input_tokens: 1000,
            output_tokens: 400,
            input_token_details: { audio_tokens: 800 },
            output_token_details: { audio_tokens: 300 },
        },
    });
    assert.equal(parsed.inputTokens, 1000);
    assert.equal(parsed.outputAudioTokens, 300);

    const first = await finalizeSarahCallUsage(active, { providerUsage: parsed });
    assert.equal(first.ok, true);
    assert.equal(first.duplicate, undefined);
    assert.equal(active.usageTurnId, turnId);
    assert.equal(active.usageSummary.capabilityModule, HYBRID_MODULE.SARAH_CALL);
    assert.equal(active.usageSummary.companyId, "co_demo");
    assert.equal(active.usageSummary.durationSec, 120);
    assert.equal(active.usageSummary.usageFinalisationStatus, "provider_reported");
    assert.ok(active.usageSummary.estimatedProviderCostUsd > 0);

    const stored = await getPersonalSarahTurnUsage(UID, turnId);
    assert.equal(stored.capabilityModule, HYBRID_MODULE.SARAH_CALL);
    assert.equal(stored.sarahCall.callId, row.callId);
    assert.equal(stored.sarahCall.scope, "company");
    assert.equal(stored.inputTokens, 1000);
    assert.equal(stored.outputTokens, 400);

    const second = await finalizeSarahCallUsage(active, { providerUsage: parsed });
    assert.equal(second.duplicate, true);

    clearSarahCallsForTests();
    clearPersonalSarahTurnUsageStoreForTests();
    const row2 = await createCallRecord({ uid: UID, scope: "personal", transcriptConsent: "declined" });
    const active2 = {
        ...(await loadCall(UID, row2.callId)),
        status: "completed",
        connectedAt: new Date().toISOString(),
        durationSec: 15,
        realtimeModel: "gpt-realtime-2.1",
    };
    await saveCall(active2);

    const ended = await endSarahCall(UID, row2.callId, {});
    assert.equal(ended.usageSummary.capabilityModule, HYBRID_MODULE.SARAH_CALL);
    assert.equal(ended.usageSummary.usageFinalisationStatus, "duration_only");
    assert.equal(ended.usageSummary.estimatedProviderCostUsd, null);

    const dupEnd = await endSarahCall(UID, row2.callId, {});
    assert.equal(dupEnd.usageSummary?.usageTurnId, sarahCallUsageTurnId(row2.callId));

    const turnRow = await getPersonalSarahTurnUsage(UID, sarahCallUsageTurnId(row2.callId));
    assert.equal(turnRow.creditsCalculated, null);
    assert.equal(turnRow.estimatedProviderCostUsd, null);

    console.log("sc-01g-sarah-call-usage.test.mjs OK");
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});