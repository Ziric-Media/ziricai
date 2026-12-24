/**
 * SARAH-COST-02 / COST-03 — prompt and history efficiency.
 */
import { getPersonalSarahTurnResearchBudget } from "./personalSarahResearchBudget.js";

const DEFAULT_HISTORY_CAP = 28;
const HEAVY_SYSTEM_THRESHOLD = 22_000;

/**
 * @param {string} block
 */
export function capResearchPrefetchBlock(block = "") {
    const budget = getPersonalSarahTurnResearchBudget();
    const max = budget?.maxPrefetchChars || 16_000;
    const text = String(block || "");
    if (text.length <= max) return text;
    return `${text.slice(0, max)}\n\n(Prefetch truncated for context size — use tool evidence only if a specific gap remains.)`;
}

/**
 * @param {number} systemPromptChars
 * @param {number} [defaultCap]
 */
export function historyTurnCapForSystemSize(systemPromptChars, defaultCap = DEFAULT_HISTORY_CAP) {
    if (systemPromptChars < HEAVY_SYSTEM_THRESHOLD) return defaultCap;
    return Math.max(8, Math.floor(defaultCap * 0.6));
}

const TOOL_SLIM_MARKER = "[Earlier tool output omitted — see system prefetch / prior tool summary.]";

/**
 * Slim older tool messages so later model rounds resend less JSON.
 * @param {Array<{ role: string, content?: string, tool_calls?: unknown }>} messages
 */
export function slimPriorToolMessages(messages) {
    if (!Array.isArray(messages) || messages.length < 6) return messages;
    const toolIdx = [];
    for (let i = 0; i < messages.length; i++) {
        if (messages[i]?.role === "tool") toolIdx.push(i);
    }
    if (toolIdx.length <= 2) return messages;
    const keepFull = new Set(toolIdx.slice(-2));
    return messages.map((m, i) => {
        if (m?.role !== "tool" || keepFull.has(i)) return m;
        const raw = String(m.content || "");
        if (raw.length < 900) return m;
        return {
            ...m,
            content: JSON.stringify({
                slimmed: true,
                preview: `${raw.slice(0, 400)}…`,
                note: TOOL_SLIM_MARKER,
            }),
        };
    });
}

/**
 * @param {string} toolName
 * @param {object} result
 */
export function formatToolResultForModelLoop(toolName, result) {
    const raw = JSON.stringify(result);
    if (raw.length <= 6_000) return raw;
    const message = String(result?.message || result?.error || "").slice(0, 2_000);
    return JSON.stringify({
        tool: toolName,
        success: result?.success,
        message,
        slimmed: true,
        note: "Full tool payload trimmed for context — key facts above.",
    });
}