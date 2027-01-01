/**
 * SC-01J — Sarah Call tool orchestrator (Personal + Company).
 */
import assert from "node:assert/strict";
import {
    clearSarahCallsForTests,
    createCallRecord,
    loadCall,
    saveCall,
} from "../services/sarah/call/sarahCallStore.js";
import { invokeSarahCallTool } from "../services/sarah/call/sarahCallToolGateway.js";
import { clearSarahCallToolIdempotencyForTests } from "../services/sarah/call/sarahCallToolIdempotency.js";
import {
    applyConsumerAction,
    clearNetworkConnectionsForTests,
} from "../services/network/connectionService.js";
import { ensureOrgEntity, getOrgEntityByCompanyId } from "../services/network/networkIdentityService.js";
import { SMILEMORE_DEMO_COMPANY_ID } from "../services/dental/smilemorePractice.js";
import {
    clearBusinessDirectoryForTests,
    hydrateBusinessDirectory,
} from "../services/users/businessDirectoryService.js";
import { openUserConversation } from "../services/users/userConversationService.js";
import { initSarahTools } from "../services/sarah/tools/index.js";

process.env.STORAGE_BACKEND = "memory";
process.env.SARAH_CALL_ENABLED = "true";

const UID = "sc01j-user";
const PROFILE = { firstName: "Jo", preferredName: "Jo" };

async function run() {
    initSarahTools();
    clearSarahCallsForTests();
    clearSarahCallToolIdempotencyForTests();
    clearBusinessDirectoryForTests();
    clearNetworkConnectionsForTests();
    await hydrateBusinessDirectory();

    const personal = await createCallRecord({
        uid: UID,
        scope: "personal",
        transcriptConsent: "declined",
    });
    let pCall = await loadCall(UID, personal.callId);
    pCall = {
        ...pCall,
        status: "active",
        connectedAt: new Date().toISOString(),
        relatedSessionId: "psess_test",
    };
    await saveCall(pCall);

    await assert.rejects(
        () => invokeSarahCallTool(UID, personal.callId, { toolName: "createPersonalReminder", arguments: {} }, PROFILE),
        (e) => e.code === "SARAH_CALL_TOOL_FORBIDDEN"
    );

    const personalRes = await invokeSarahCallTool(
        UID,
        personal.callId,
        { toolName: "listKnowledgeSections", arguments: {}, idempotencyKey: "k1" },
        PROFILE
    );
    assert.equal(personalRes.result.success, true);
    assert.equal(personalRes.result.scope, "personal");

    const dup = await invokeSarahCallTool(
        UID,
        personal.callId,
        { toolName: "listKnowledgeSections", arguments: {}, idempotencyKey: "k1" },
        PROFILE
    );
    assert.equal(dup.result.duplicate, true);

    await ensureOrgEntity(SMILEMORE_DEMO_COMPANY_ID, { displayName: "Smile More" });
    const entity = await getOrgEntityByCompanyId(SMILEMORE_DEMO_COMPANY_ID);
    await applyConsumerAction(UID, entity.snId, "follow");
    const conv = await openUserConversation(UID, SMILEMORE_DEMO_COMPANY_ID, { consumerDisplayName: "Jo" });

    const company = await createCallRecord({
        uid: UID,
        scope: "company",
        companyId: SMILEMORE_DEMO_COMPANY_ID,
        conversationId: conv.id,
        transcriptConsent: "declined",
    });
    let cCall = await loadCall(UID, company.callId);
    cCall = { ...cCall, status: "active", connectedAt: new Date().toISOString() };
    await saveCall(cCall);

    const companyRes = await invokeSarahCallTool(
        UID,
        company.callId,
        { toolName: "platformHelp", arguments: {}, idempotencyKey: "ph1" },
        PROFILE
    );
    assert.equal(companyRes.result.success, true);
    assert.equal(companyRes.result.scope, "company");

    await assert.rejects(
        () =>
            invokeSarahCallTool(
                UID,
                company.callId,
                { toolName: "searchCompanyKnowledge", arguments: { companyId: "wrong-co", query: "hours" } },
                PROFILE
            ),
        (e) => e.code === "COMPANY_CALL_FORBIDDEN"
    );

    pCall = await loadCall(UID, personal.callId);
    assert.ok(Array.isArray(pCall.toolExecutionLog));
    assert.ok(pCall.toolExecutionLog.some((e) => e.toolName === "listKnowledgeSections"));

    console.log("sc-01j-tool-orchestrator.test.mjs OK");
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});