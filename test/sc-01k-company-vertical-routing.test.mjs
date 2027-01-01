/**
 * SC-01K — Company Sarah call tools use reception vertical context (not PUBLIC_RECEPTION shortcut).
 */
import assert from "node:assert/strict";
import { SARAH_PERSONA } from "../services/sarah/sarahPersona.js";
import { buildCompanySarahCallToolContext } from "../services/sarah/call/sarahCallToolOrchestrator.js";
import { buildCompanyReceptionContext } from "../services/sarah/network/companyReceptionContext.js";
import {
    clearBusinessDirectoryForTests,
    hydrateBusinessDirectory,
} from "../services/users/businessDirectoryService.js";
import { SMILEMORE_DEMO_COMPANY_ID } from "../services/dental/smilemorePractice.js";
import { EDUCARE_COMPANY_ID } from "../services/education/educareDefaults.js";
import { BABES_CAR_SALES_COMPANY_ID } from "../services/automotive/babesCarSalesBootstrap.js";
import {
    applyConsumerAction,
    clearNetworkConnectionsForTests,
} from "../services/network/connectionService.js";
import { ensureOrgEntity, getOrgEntityByCompanyId } from "../services/network/networkIdentityService.js";
import { openUserConversation } from "../services/users/userConversationService.js";

process.env.STORAGE_BACKEND = "memory";

const UID = "sc01k-vertical";

async function prepCompany(companyId, displayName) {
    await ensureOrgEntity(companyId, { displayName });
    const entity = await getOrgEntityByCompanyId(companyId);
    await applyConsumerAction(UID, entity.snId, "follow");
    await openUserConversation(UID, companyId, { consumerDisplayName: "Guest" });
}

async function run() {
    clearNetworkConnectionsForTests();
    clearBusinessDirectoryForTests();
    await hydrateBusinessDirectory();

    await prepCompany(SMILEMORE_DEMO_COMPANY_ID, "Smile More");
    const dental = await buildCompanySarahCallToolContext(
        { uid: UID, companyId: SMILEMORE_DEMO_COMPANY_ID, conversationId: null },
        { firstName: "Jo" }
    );
    assert.equal(dental.persona, SARAH_PERSONA.COMPANY_RECEPTION);
    assert.equal(dental.surface, "sarah_app_call");
    assert.ok(dental.dentalPracticePrompt, "dental vertical prompt expected for Smile More");
    assert.ok(dental.kbSummary?.knowledgeBaseId);

    const educareReception = await buildCompanyReceptionContext(EDUCARE_COMPANY_ID, UID, {
        consumerDisplayName: "Jo",
    });
    assert.equal(educareReception.persona, SARAH_PERSONA.COMPANY_RECEPTION);
    assert.ok(educareReception.kbSummary?.digest !== undefined);

    const automotiveReception = await buildCompanyReceptionContext(BABES_CAR_SALES_COMPANY_ID, UID, {
        consumerDisplayName: "Jo",
    });
    assert.equal(automotiveReception.persona, SARAH_PERSONA.COMPANY_RECEPTION);
    assert.equal(automotiveReception.companyId, BABES_CAR_SALES_COMPANY_ID);
    assert.ok(!automotiveReception.dentalPracticePrompt, "automotive must not receive dental prompt");

    console.log("sc-01k-company-vertical-routing.test.mjs OK");
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});