import assert from "node:assert/strict";
import {
    buildWindowedChatHistory,
    refreshSessionConversationSummary,
} from "../services/sarah/personal/psi/conversationIntelligence.js";

const session = {
    id: "ps-1",
    context: {},
    messages: Array.from({ length: 40 }, (_, i) => ({
        role: i % 2 ? "assistant" : "user",
        content: `m${i}`,
    })),
};

const { turns, contextAddon } = buildWindowedChatHistory(session);
assert.ok(turns.length <= 28);
assert.equal(turns[0].content, "m12");

refreshSessionConversationSummary(session, "hello world", "reply here");
assert.ok(session.context.psiConversationSummary.includes("hello world"));

console.log("psi-02-conversation.test.mjs OK");