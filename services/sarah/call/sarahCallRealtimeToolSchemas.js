/**
 * SC-01K — OpenAI Realtime tool schemas for Sarah Call (allowlisted subset only).
 */
import { SARAH_PERSONA } from "../sarahPersona.js";
import { PERSONAL_SARAH_TOOL_DEFINITIONS } from "../personal/personalSarahTools.js";
import { getOpenAIToolDefinitions } from "../toolRegistry.js";
import { initSarahTools } from "../tools/index.js";
import { SARAH_CALL_PERSONAL_TOOLS, SARAH_CALL_COMPANY_TOOLS } from "./sarahCallToolPolicy.js";

function pickPersonalDefs() {
    const allowed = new Set(SARAH_CALL_PERSONAL_TOOLS);
    return PERSONAL_SARAH_TOOL_DEFINITIONS.filter((t) => allowed.has(t.function?.name));
}

function pickCompanyDefs() {
    initSarahTools();
    const allowed = new Set(SARAH_CALL_COMPANY_TOOLS);
    const ctx = {
        persona: SARAH_PERSONA.COMPANY_RECEPTION,
        surface: "sarah_app_call",
        role: "agent",
    };
    return getOpenAIToolDefinitions(ctx).filter((t) => allowed.has(t.function?.name));
}

/**
 * @param {"personal"|"company"} scope
 */
export function buildSarahCallRealtimeToolDefinitions(scope) {
    return scope === "company" ? pickCompanyDefs() : pickPersonalDefs();
}