/**
 * PSI-02 — conversation continuity, history windowing, session summaries.
 */
import {
    getPersonalSarahSessionHistory,
    getPersonalSarahSessionForUser,
    listPersonalSarahSessions,
} from "../personalSarahSessionStore.js";

const DEFAULT_TURN_CAP = 28;

function turnCap() {
    return Math.min(Math.max(Number(process.env.PERSONAL_SARAH_HISTORY_TURNS) || DEFAULT_TURN_CAP, 8), 80);
}

export const PSI_CONVERSATION_RULES_BLOCK = `Conversational intelligence (PSI-02):
- Treat follow-ups ("that", "the three pillars", "what you said") as referring to this thread first; ask one clarifying question only if genuinely ambiguous.
- Prefer continuity: briefly acknowledge what you already covered before adding new detail.
- Match depth to the user's ask — short follow-ups get focused answers; open-ended asks may use structure.
- When cross-session context is provided, use it for personalization without blending unrelated chat threads.`;

export async function buildCrossSessionContextBlock(userId, excludeSessionId) {
    if (!userId) return "";
    const summaries = await listPersonalSarahSessions(userId, { limit: 10 });
    const lines = [];
    for (const row of summaries) {
        if (row.id === excludeSessionId) continue;
        const full = await getPersonalSarahSessionForUser(userId, row.id);
        const sum = String(full?.context?.psiConversationSummary || "").trim();
        const preview = String(row.lastMessagePreview || "").trim();
        const body = sum || preview;
        if (!body) continue;
        lines.push(`- «${row.title || "Chat"}»: ${body.slice(0, 220)}`);
        if (lines.length >= 6) break;
    }
    if (!lines.length) return "";
    return `Other recent Personal Sarah chats (continuity only — current thread is separate):\n${lines.join("\n")}`;
}

/**
 * @param {object} session
 * @returns {{ turns: { role: string, content: string }[], contextAddon: string }}
 */
export function buildWindowedChatHistory(session) {
    const all = getPersonalSarahSessionHistory(session);
    const cap = turnCap();
    const earlier = String(session?.context?.psiConversationSummary || "").trim();
    let turns = all;
    if (all.length > cap) {
        turns = all.slice(-cap);
    }
    const parts = [];
    if (earlier) {
        parts.push(`Earlier in this conversation (summary): ${earlier}`);
    }
    return { turns, contextAddon: parts.join("\n") };
}

/** Rolling heuristic summary — no extra model call. */
export function refreshSessionConversationSummary(session, userMessage, assistantReply) {
    if (!session) return;
    const userSnippet = String(userMessage || "").replace(/\s+/g, " ").trim().slice(0, 100);
    const botSnippet = String(assistantReply || "").replace(/\s+/g, " ").trim().slice(0, 140);
    if (!userSnippet && !botSnippet) return;
    const line = `Last: user — "${userSnippet}"; Sarah — "${botSnippet}".`;
    const prev = String(session.context?.psiConversationSummary || "").trim();
    const merged = prev ? `${prev} ${line}` : line;
    session.context = {
        ...(session.context || {}),
        psiConversationSummary: merged.slice(-1400),
        psiSummaryUpdatedAt: new Date().toISOString(),
    };
}