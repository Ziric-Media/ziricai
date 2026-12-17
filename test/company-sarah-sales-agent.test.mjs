import test from "node:test";
import assert from "node:assert/strict";
import { buildSarahSystemPrompt } from "../services/sarah/prompts/systemPrompt.js";
import {
    COMPANY_SARAH_SALES_AGENT_RULES,
    isCompanySalesOrMarketingRequest,
} from "../services/sarah/company/companySarahSalesAgentGuidance.js";
import { SARAH_PERSONA } from "../services/sarah/sarahPersona.js";

test("detects sell and market requests", () => {
    assert.ok(isCompanySalesOrMarketingRequest("Help me market this product to schools"));
    assert.ok(isCompanySalesOrMarketingRequest("Sell our dental plan to this client"));
    assert.equal(isCompanySalesOrMarketingRequest("What are your opening hours?"), false);
});

test("portal company prompt includes sales agent rules", () => {
    const prompt = buildSarahSystemPrompt({
        companyId: "tenant-demo",
        companyName: "Demo Motors",
        role: "owner",
        surface: "portal-sales",
        pageContext: { module: "sales" },
    });
    assert.match(prompt, /sales & marketing agent/i);
    assert.ok(prompt.includes("consultative sales agent"));
});

test("company reception uses reception prompt plus sales rules", () => {
    const prompt = buildSarahSystemPrompt({
        companyId: "tenant-demo",
        companyName: "Demo School",
        persona: SARAH_PERSONA.COMPANY_RECEPTION,
        surface: "company_app",
        consumerDisplayName: "Parent",
    });
    assert.match(prompt, /AI reception assistant for Demo School/i);
    assert.match(prompt, /consultative sales agent/i);
});