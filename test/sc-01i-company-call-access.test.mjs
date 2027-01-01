/**
 * SC-01I — Company Sarah call consumer authorization.
 */
import assert from "node:assert/strict";
import { SMILEMORE_DEMO_COMPANY_ID } from "../services/dental/smilemorePractice.js";
import {
    clearBusinessDirectoryForTests,
    hydrateBusinessDirectory,
} from "../services/users/businessDirectoryService.js";
import { assertConsumerAuthorizedForCompanySarahCall } from "../services/sarah/call/sarahCallCompanyAccess.js";
import { startSarahCall } from "../services/sarah/call/sarahCallService.js";
import { clearSarahCallsForTests } from "../services/sarah/call/sarahCallStore.js";
import {
    applyConsumerAction,
    applyBusinessAction,
    clearNetworkConnectionsForTests,
    CONNECTION_STATES,
    getConsumerCompanyConnection,
} from "../services/network/connectionService.js";
import { ensureOrgEntity, getOrgEntityByCompanyId } from "../services/network/networkIdentityService.js";
import { openUserConversation } from "../services/users/userConversationService.js";

process.env.STORAGE_BACKEND = "memory";
process.env.SARAH_CALL_ENABLED = "true";

const UID = "sc01i-member";

async function run() {
    clearBusinessDirectoryForTests();
    clearNetworkConnectionsForTests();
    clearSarahCallsForTests();
    await hydrateBusinessDirectory();
    await ensureOrgEntity(SMILEMORE_DEMO_COMPANY_ID, { displayName: "Smile More" });
    const entity = await getOrgEntityByCompanyId(SMILEMORE_DEMO_COMPANY_ID);
    assert.ok(entity?.snId);

    await assert.rejects(
        () => assertConsumerAuthorizedForCompanySarahCall(UID, SMILEMORE_DEMO_COMPANY_ID),
        (e) => e.code === "COMPANY_CALL_NOT_AUTHORIZED"
    );

    await applyConsumerAction(UID, entity.snId, "follow");
    const auth = await assertConsumerAuthorizedForCompanySarahCall(UID, SMILEMORE_DEMO_COMPANY_ID);
    assert.equal(auth.connection.state, CONNECTION_STATES.FOLLOWING);

    const conv = await openUserConversation(UID, SMILEMORE_DEMO_COMPANY_ID, {
        consumerDisplayName: "Test",
    });
    const viaConv = await assertConsumerAuthorizedForCompanySarahCall(UID, SMILEMORE_DEMO_COMPANY_ID, {
        conversationId: conv.id,
    });
    assert.equal(viaConv.conversation.id, conv.id);

    await assert.rejects(
        () =>
            assertConsumerAuthorizedForCompanySarahCall(UID, SMILEMORE_DEMO_COMPANY_ID, {
                conversationId: "missing-conversation",
            }),
        (e) => e.code === "CONVERSATION_NOT_FOUND"
    );

    await assert.rejects(
        () => assertConsumerAuthorizedForCompanySarahCall(UID, "not-a-real-company-id"),
        (e) => e.code === "COMPANY_NOT_DISCOVERABLE"
    );

    await assert.rejects(
        () =>
            startSarahCall(
                "sc01i-stranger",
                { firstName: "S" },
                { scope: "company", companyId: SMILEMORE_DEMO_COMPANY_ID, sdp: "v=0\no=- 0 0 IN IP4 127.0.0.1\n" }
            ),
        (e) => e.code === "COMPANY_CALL_NOT_AUTHORIZED"
    );

    const BLOCKED_UID = "sc01i-blocked";
    await applyConsumerAction(BLOCKED_UID, entity.snId, "follow");
    const blockedConn = await getConsumerCompanyConnection(BLOCKED_UID, SMILEMORE_DEMO_COMPANY_ID);
    assert.ok(blockedConn?.connectionId);
    await applyBusinessAction(SMILEMORE_DEMO_COMPANY_ID, blockedConn.connectionId, "block");
    await assert.rejects(
        () => assertConsumerAuthorizedForCompanySarahCall(BLOCKED_UID, SMILEMORE_DEMO_COMPANY_ID),
        (e) => e.code === "CONNECTION_UNAVAILABLE"
    );

    console.log("sc-01i-company-call-access.test.mjs OK");
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});