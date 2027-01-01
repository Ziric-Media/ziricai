/**
 * SC-01G.1 — Realtime provider usage aggregation + server validation.
 */
import assert from "node:assert/strict";
import {
    createSarahCallRealtimeUsageCollector,
    realtimeUsageToPayload,
    validateSarahCallRealtimeUsageFromBody,
    SARAH_CALL_USAGE_MAX_TOKENS,
} from "../services/sarah/call/sarahCallRealtimeUsageCollector.js";
import {
    createSarahCallRealtimeUsageCollector as createClientCollector,
    realtimeUsageToPayload as clientPayload,
} from "../users/js/sarah-call-realtime-usage.mjs";
import {
    clearSarahCallsForTests,
    createCallRecord,
    loadCall,
    saveCall,
} from "../services/sarah/call/sarahCallStore.js";
import { endSarahCall } from "../services/sarah/call/sarahCallService.js";
import {
    clearPersonalSarahTurnUsageStoreForTests,
    getPersonalSarahTurnUsage,
} from "../services/sarah/personal/personalSarahTurnUsageStore.js";
import { parseSarahCallProviderUsageFromBody } from "../services/sarah/call/sarahCallUsage.js";
import { sarahCallUsageTurnId } from "../services/sarah/call/sarahCallUsage.js";

process.env.STORAGE_BACKEND = "memory";
process.env.SARAH_CALL_ENABLED = "true";

const UID = "sc01g1-user";

function responseDone({ responseId = "resp_a", eventId = "evt_a", total = 100, input = 60, output = 40, inAudio = 10, outAudio = 20 }) {
    return {
        type: "response.done",
        event_id: eventId,
        response: {
            id: responseId,
            status: "completed",
            usage: {
                total_tokens: total,
                input_tokens: input,
                output_tokens: output,
                input_token_details: { audio_tokens: inAudio, text_tokens: input - inAudio },
                output_token_details: { audio_tokens: outAudio, text_tokens: output - outAudio },
            },
        },
    };
}

async function run() {
    clearSarahCallsForTests();
    clearPersonalSarahTurnUsageStoreForTests();

    const col = createSarahCallRealtimeUsageCollector();
    col.ingestRealtimeServerEvent(responseDone({}));
    const one = col.toRealtimeUsagePayload();
    assert.equal(one.input_tokens, 60);
    assert.equal(one.output_token_details.audio_tokens, 20);

    const col2 = createSarahCallRealtimeUsageCollector();
    col2.ingestRealtimeServerEvent(responseDone({ responseId: "r1", eventId: "e1", total: 100 }));
    col2.ingestRealtimeServerEvent(responseDone({ responseId: "r2", eventId: "e2", total: 250, input: 150, output: 100 }));
    const multi = col2.toRealtimeUsagePayload();
    assert.equal(multi.input_tokens, 150);
    assert.equal(multi.output_tokens, 100);

    const col3 = createSarahCallRealtimeUsageCollector();
    const dupEv = responseDone({ responseId: "rdup", eventId: "edup" });
    col3.ingestRealtimeServerEvent(dupEv);
    col3.ingestRealtimeServerEvent(dupEv);
    assert.equal(col3.getStats().responseCount, 1);

    assert.equal(createSarahCallRealtimeUsageCollector().toRealtimeUsagePayload(), null);

    const partial = realtimeUsageToPayload({ input_tokens: 0, output_tokens: 0 });
    assert.equal(partial, null);

    const audioOnly = realtimeUsageToPayload({
        input_tokens: 0,
        output_tokens: 0,
        input_token_details: { audio_tokens: 44 },
        output_token_details: { audio_tokens: 88 },
    });
    assert.equal(audioOnly.input_token_details.audio_tokens, 44);

    const validatedForbidden = validateSarahCallRealtimeUsageFromBody({
        realtimeUsage: { input_tokens: 10, output_tokens: 5, model: "hacked" },
    });
    assert.equal(validatedForbidden.rejected, true);

    const validatedBad = validateSarahCallRealtimeUsageFromBody({
        realtimeUsage: { input_tokens: SARAH_CALL_USAGE_MAX_TOKENS + 1, output_tokens: 1 },
    });
    assert.equal(validatedBad.rejected, true);

    const row = await createCallRecord({ uid: UID, scope: "personal", transcriptConsent: "declined" });
    let call = await loadCall(UID, row.callId);
    call = {
        ...call,
        status: "active",
        connectedAt: new Date().toISOString(),
        durationSec: 30,
        realtimeModel: "gpt-4o-realtime-preview-2024-12-17",
    };
    await saveCall(call);
    const verified = await endSarahCall(UID, row.callId, {
        realtimeUsage: {
            input_tokens: 1000,
            output_tokens: 400,
            input_token_details: { audio_tokens: 800 },
            output_token_details: { audio_tokens: 300 },
        },
    });
    assert.equal(verified.usageSummary.usageFinalisationStatus, "provider_reported");
    assert.ok(verified.usageSummary.estimatedProviderCostUsd > 0);

    clearPersonalSarahTurnUsageStoreForTests();
    clearSarahCallsForTests();
    const row2 = await createCallRecord({ uid: UID, scope: "personal", transcriptConsent: "declined" });
    call = {
        ...(await loadCall(UID, row2.callId)),
        status: "active",
        connectedAt: new Date().toISOString(),
        durationSec: 10,
        realtimeModel: "gpt-realtime-2.1",
    };
    await saveCall(call);
    const unverified = await endSarahCall(UID, row2.callId, {
        realtimeUsage: { input_tokens: 500, output_tokens: 200 },
    });
    assert.equal(unverified.usageSummary.usageFinalisationStatus, "provider_reported");
    assert.equal(unverified.usageSummary.estimatedProviderCostUsd, null);

    const row3 = await createCallRecord({ uid: "sc01g1-other", scope: "personal", transcriptConsent: "declined" });
    call = {
        ...(await loadCall("sc01g1-other", row3.callId)),
        status: "completed",
        connectedAt: new Date().toISOString(),
        durationSec: 5,
        realtimeModel: "gpt-realtime-2.1",
        usageFinalizedAt: null,
    };
    await saveCall(call);
    await endSarahCall("sc01g1-other", row3.callId, {});
    const noUsage = await endSarahCall("sc01g1-other", row3.callId, {});
    assert.ok(noUsage.usageSummary);
    const turn = await getPersonalSarahTurnUsage("sc01g1-other", sarahCallUsageTurnId(row3.callId));
    assert.equal(turn.sarahCall.usageFinalisationStatus, "duration_only");

    const row4 = await createCallRecord({ uid: UID, scope: "personal", transcriptConsent: "declined" });
    call = {
        ...(await loadCall(UID, row4.callId)),
        status: "completed",
        connectedAt: new Date().toISOString(),
        durationSec: 8,
        realtimeModel: "gpt-4o-realtime-preview-2024-12-17",
    };
    await saveCall(call);
    const { providerUsage: parsed, rejected } = parseSarahCallProviderUsageFromBody({
        realtimeUsage: { input_tokens: 20, output_tokens: 10 },
    });
    assert.equal(rejected, false);
    assert.equal(parsed.inputTokens, 20);
    await endSarahCall(UID, row4.callId, { realtimeUsage: { input_tokens: 20, output_tokens: 10 } });
    const dupEnd = await endSarahCall(UID, row4.callId, {
        realtimeUsage: { input_tokens: 99999, output_tokens: 99999 },
    });
    assert.equal(dupEnd.usageSummary.inputTokens, 20);

    const srv = createSarahCallRealtimeUsageCollector();
    const cli = createClientCollector();
    const fixture = responseDone({ total: 333, input: 200, output: 133 });
    srv.ingestRealtimeServerEvent(fixture);
    cli.ingestRealtimeServerEvent(fixture);
    assert.deepEqual(srv.toRealtimeUsagePayload(), cli.toRealtimeUsagePayload());

    const audioOnlyEnd = await (async () => {
        clearPersonalSarahTurnUsageStoreForTests();
        clearSarahCallsForTests();
        const r = await createCallRecord({ uid: UID, scope: "personal", transcriptConsent: "declined" });
        const c = {
            ...(await loadCall(UID, r.callId)),
            status: "active",
            connectedAt: new Date().toISOString(),
            durationSec: 12,
            realtimeModel: "gpt-realtime-2.1",
        };
        await saveCall(c);
        return endSarahCall(UID, r.callId, {
            realtimeUsage: {
                input_tokens: 0,
                output_tokens: 0,
                input_token_details: { audio_tokens: 50 },
                output_token_details: { audio_tokens: 40 },
            },
        });
    })();
    assert.equal(audioOnlyEnd.usageSummary.usageFinalisationStatus, "provider_reported");
    assert.equal(audioOnlyEnd.usageSummary.estimatedProviderCostUsd, null);
    assert.equal(audioOnlyEnd.usageSummary.inputAudioTokens, 50);

    console.log("sc-01g1-sarah-call-realtime-usage.test.mjs OK");
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});