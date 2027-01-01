/**
 * PSP-02 Phase A — Personal Sarah My Knowledge tools.
 */
process.env.STORAGE_BACKEND = "memory";

import assert from "node:assert/strict";
import { upsertKnowledgeSection } from "../services/users/personalKnowledgeService.js";
import { executePersonalSarahTool } from "../services/sarah/personal/personalSarahTools.js";

const uid = "u-psp02-a";
const ctx = { uid, consumerProfile: { preferredName: "Spencer" } };

await upsertKnowledgeSection(uid, "career", {
    content: JSON.stringify({
        version: 1,
        category: "work",
        data: { summary: "Mining engineer with fifteen years in Rustenburg." },
    }),
    sarahMayUse: true,
});
await upsertKnowledgeSection(uid, "documents", {
    content: "Secret doc note",
    sarahMayUse: false,
});

const list = await executePersonalSarahTool("listKnowledgeSections", ctx, {});
assert.equal(list.success, true);
assert.ok(list.data.counts.authorizedWithContent >= 1);
assert.ok(list.message.includes("Career"));

const readOk = await executePersonalSarahTool("readKnowledgeSection", ctx, { sectionKey: "career" });
assert.equal(readOk.success, true);
assert.ok(readOk.message.includes("Mining engineer"));

const readLocked = await executePersonalSarahTool("readKnowledgeSection", ctx, { sectionKey: "documents" });
assert.equal(readLocked.success, true);
assert.ok(readLocked.message.includes("Sarah may use") || readLocked.data?.authorized === false);

const search = await executePersonalSarahTool("searchMyKnowledge", ctx, { query: "mining" });
assert.equal(search.success, true);
assert.ok(search.data.matches.some((m) => m.sectionKey === "career"));

console.log("psp-02-phase-a-knowledge-tools.test.mjs OK");