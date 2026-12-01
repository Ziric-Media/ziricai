#!/usr/bin/env node
import assert from "node:assert/strict";

process.env.STORAGE_BACKEND = "memory";

const companyId = `rostec-chat-${Date.now()}`;
const { createCompany } = await import("../services/tenants/companyService.js");
const { bootstrapRostecCollegeProfile } = await import("../services/education/rostecTenantBootstrap.js");
const { seedRostecKnowledge } = await import("../services/education/seedRostecKnowledge.js");
const {
    expandCollegeKnowledgeQuery,
    retrieveCollegeInstitutionKnowledge,
    shouldRunCollegeInstitutionReceptionChat,
} = await import("../services/education/collegeInstitutionChatTools.js");
const { shouldRunCollegeReceptionChat } = await import("../services/sarah/company/companyReceptionCollegeChat.js");

await import("../services/storage/storageAdapter.js").then((m) => m.getStorageAdapter());

await createCompany(companyId, {
    name: "Rosetec Chat Test",
    status: "active",
    ownerUid: "owner",
    settings: { education: { organisationType: "college", college: { enabled: true } } },
});
await bootstrapRostecCollegeProfile(companyId);
await seedRostecKnowledge(companyId);

assert.ok(expandCollegeKnowledgeQuery("Whst subjects fo u offer?").includes("programmes"));
assert.equal(await shouldRunCollegeInstitutionReceptionChat(companyId), true);
assert.equal(await shouldRunCollegeReceptionChat(companyId), true);

const bundle = await retrieveCollegeInstitutionKnowledge(companyId, "what courses at rustenburg");
assert.ok(bundle.context.length > 500, "anchor + search should load programme KB");
assert.match(bundle.context, /Engineering Studies|ROSTEC-PRG/i);

console.log("rostec-college-chat-knowledge.test.mjs OK");