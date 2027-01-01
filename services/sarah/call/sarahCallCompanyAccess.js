/**
 * SC-01I — Consumer Company Sarah call authorization (discoverability alone is insufficient).
 */
import { assertCompanyDiscoverableAsync } from "../../users/businessDirectoryService.js";
import {
    getUserConversationByCompany,
    getUserConversationById,
} from "../../users/userConversationService.js";
import {
    assertNotBlockedByBusiness,
    getConsumerCompanyConnection,
    CONNECTION_STATES,
} from "../../network/connectionService.js";
import { auditLog } from "../../audit/auditLog.js";

const RELATIONSHIP_OK = new Set([
    CONNECTION_STATES.FOLLOWING,
    CONNECTION_STATES.SUBSCRIBED,
    CONNECTION_STATES.CONNECT_REQUESTED,
    CONNECTION_STATES.CONNECTED,
]);

/**
 * @param {string} uid
 * @param {string} companyId
 * @param {{ conversationId?: string|null }} [opts]
 */
export async function assertConsumerAuthorizedForCompanySarahCall(uid, companyId, opts = {}) {
    const cid = String(companyId || "").trim();
    const consumerUid = String(uid || "").trim();
    if (!consumerUid || !cid) {
        throw Object.assign(new Error("companyId required for company calls"), {
            status: 400,
            code: "COMPANY_ID_REQUIRED",
        });
    }

    const entry = await assertCompanyDiscoverableAsync(cid);
    await assertNotBlockedByBusiness(consumerUid, cid);

    let conversation = getUserConversationByCompany(consumerUid, cid);
    const requestedConvId = String(opts.conversationId || "").trim();
    if (requestedConvId) {
        const byId = getUserConversationById(consumerUid, requestedConvId);
        if (byId.companyId !== cid) {
            auditLog("sarah_call.company_denied", {
                uid: consumerUid,
                companyId: cid,
                reason: "conversation_company_mismatch",
            });
            throw Object.assign(new Error("Conversation does not match this company"), {
                status: 403,
                code: "COMPANY_CALL_FORBIDDEN",
            });
        }
        conversation = byId;
    }

    const connection = await getConsumerCompanyConnection(consumerUid, cid);
    const hasRelationship = Boolean(connection && RELATIONSHIP_OK.has(connection.state));
    const hasConversation = Boolean(conversation);

    if (!hasConversation && !hasRelationship) {
        auditLog("sarah_call.company_denied", {
            uid: consumerUid,
            companyId: cid,
            reason: "no_consumer_relationship",
        });
        throw Object.assign(new Error("Follow this business or start a chat before calling Company Sarah"), {
            status: 403,
            code: "COMPANY_CALL_NOT_AUTHORIZED",
        });
    }

    return { entry, conversation, connection };
}