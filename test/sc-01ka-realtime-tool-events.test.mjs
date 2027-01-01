/**
 * SC-01K-A — Realtime provider tool event contract + client processor (local).
 */
import assert from "node:assert/strict";
import {
    parseCompletedFunctionCallFromEvent,
    validateToolArguments,
    isIgnoredPartialToolEvent,
    createSarahCallRealtimeToolEventProcessor,
} from "../users/js/sarah-call-realtime-tool-events.mjs";
import { isSarahCallToolAllowedOnClient } from "../users/js/sarah-call-tool-allowlist.mjs";

const DOCS_ARGS_DONE = {
    type: "response.function_call_arguments.done",
    event_id: "event_args_done_1",
    response_id: "resp_1",
    item_id: "item_1",
    call_id: "call_doc_example",
    name: "listKnowledgeSections",
    arguments: "{}",
};

const DOCS_RESPONSE_DONE = {
    type: "response.done",
    event_id: "event_resp_done_1",
    response: {
        id: "resp_2",
        status: "completed",
        output: [
            {
                type: "function_call",
                status: "completed",
                name: "searchCompanyKnowledge",
                call_id: "call_from_response_done",
                arguments: '{"question":"hours"}',
            },
        ],
    },
};

const DELTA = {
    type: "response.function_call_arguments.delta",
    event_id: "event_delta",
    call_id: "call_partial",
    delta: '{"que',
};

function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
}

async function run() {
    assert.ok(isIgnoredPartialToolEvent(DELTA));
    assert.equal(parseCompletedFunctionCallFromEvent(DELTA), null);

    const fromArgs = parseCompletedFunctionCallFromEvent(DOCS_ARGS_DONE);
    assert.equal(fromArgs.toolName, "listKnowledgeSections");
    assert.equal(fromArgs.providerCallId, "call_doc_example");
    assert.equal(fromArgs.source, "response.function_call_arguments.done");

    const fromResp = parseCompletedFunctionCallFromEvent(DOCS_RESPONSE_DONE);
    assert.equal(fromResp.providerCallId, "call_from_response_done");

    assert.equal(validateToolArguments('{"a":1}').ok, true);
    assert.equal(validateToolArguments("{not-json").ok, false);

    assert.equal(isSarahCallToolAllowedOnClient("listKnowledgeSections", "personal"), true);
    assert.equal(isSarahCallToolAllowedOnClient("createPersonalReminder", "personal"), false);
    assert.equal(isSarahCallToolAllowedOnClient("platformHelp", "company"), true);

    const sent = [];
    let callActive = true;
    const processor = createSarahCallRealtimeToolEventProcessor({
        enabled: true,
        allowedTools: new Set(["listKnowledgeSections"]),
        isCallActive: () => callActive,
        sendOaiEvent: (p) => sent.push(p),
        invokeTool: async () => ({ result: { success: true, tool: "listKnowledgeSections" } }),
    });

    await processor.ingestRealtimeServerEvent(DOCS_ARGS_DONE);
    assert.ok(sent.some((p) => p.type === "conversation.item.create"));
    assert.ok(sent.some((p) => p.type === "response.create"));
    const outputEv = sent.find((p) => p.item?.type === "function_call_output");
    assert.equal(outputEv.item.call_id, "call_doc_example");

    const beforeDup = sent.length;
    await processor.ingestRealtimeServerEvent(DOCS_ARGS_DONE);
    assert.equal(sent.length, beforeDup, "duplicate provider event must not re-invoke");

    sent.length = 0;
    const badJson = {
        ...DOCS_ARGS_DONE,
        event_id: "event_bad_json",
        call_id: "call_bad_json",
        arguments: "{broken",
    };
    await processor.ingestRealtimeServerEvent(badJson);
    const badOut = sent.find((p) => p.item?.call_id === "call_bad_json");
    assert.ok(badOut);
    const parsedOut = JSON.parse(badOut.item.output);
    assert.equal(parsedOut.success, false);

    sent.length = 0;
    await processor.ingestRealtimeServerEvent({
        ...DOCS_ARGS_DONE,
        event_id: "event_forbidden",
        call_id: "call_forbidden",
        name: "createPersonalReminder",
        arguments: "{}",
    });
    const forb = sent.find((p) => p.item?.call_id === "call_forbidden");
    assert.ok(forb);
    assert.equal(JSON.parse(forb.item.output).code, "SARAH_CALL_TOOL_FORBIDDEN");

    sent.length = 0;
    callActive = false;
    await processor.ingestRealtimeServerEvent({
        ...DOCS_ARGS_DONE,
        event_id: "event_late",
        call_id: "call_late",
    });
    assert.equal(sent.length, 0, "late events after call end must not execute");

    sent.length = 0;
    callActive = true;
    const slow = createSarahCallRealtimeToolEventProcessor({
        enabled: true,
        allowedTools: new Set(["listKnowledgeSections"]),
        isCallActive: () => true,
        invokeTimeoutMs: 40,
        sendOaiEvent: (p) => sent.push(p),
        invokeTool: () => new Promise(() => {}),
    });
    await slow.ingestRealtimeServerEvent({
        ...DOCS_ARGS_DONE,
        event_id: "event_timeout",
        call_id: "call_timeout",
    });
    const tout = sent.find((p) => p.item?.call_id === "call_timeout");
    assert.ok(tout);
    assert.equal(JSON.parse(tout.item.output).code, "CLIENT_TOOL_TIMEOUT");

    const cancelled = createSarahCallRealtimeToolEventProcessor({
        enabled: true,
        allowedTools: new Set(["listKnowledgeSections"]),
        isCallActive: () => true,
        sendOaiEvent: (p) => sent.push(p),
        invokeTool: async () => ({ result: { success: true } }),
    });
    cancelled.ingestRealtimeServerEvent({ type: "response.cancelled", response_id: "resp_cancel_1" });
    await cancelled.ingestRealtimeServerEvent({
        ...DOCS_ARGS_DONE,
        event_id: "event_cancelled_fc",
        response_id: "resp_cancel_1",
        call_id: "call_cancelled",
    });
    const cancOut = sent.find((p) => p.item?.call_id === "call_cancelled");
    assert.ok(cancOut);
    assert.equal(JSON.parse(cancOut.item.output).code, "RESPONSE_CANCELLED");

    console.log("sc-01ka-realtime-tool-events.test.mjs OK");
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});