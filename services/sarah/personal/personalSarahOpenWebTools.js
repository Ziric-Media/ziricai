/**
 * Personal Sarah — live open web search and page read (beyond Sarah News RSS).
 */
import { personalSarahOpenWebEnabled, readOpenWebPage, searchOpenWeb } from "../openWeb/openWebSearchService.js";
import {
    formatOpenWebPageForPersonalSarah,
    formatOpenWebSearchForPersonalSarah,
} from "./personalSarahConversationVoice.js";
import { enrichQueryWithUserLocale, resolvePersonalSarahUserLocale } from "./personalSarahUserLocale.js";

export const PERSONAL_SARAH_OPEN_WEB_TOOL_DEFINITIONS = [
    {
        type: "function",
        function: {
            name: "searchOpenWeb",
            description:
                "Search the public internet (Brave primary index, optional Exa deep retrieval, Google News RSS, Wikipedia, DuckDuckGo). Use for local politics, elections, coalition talks, current events in the user's country, definitions, facts, how-to, local services and prices — **prefer this over Sarah News** for local/current affairs. Automatically biases toward the user's profile country/city. Results are third-party retrieval, not verified fact.",
            parameters: {
                type: "object",
                properties: {
                    query: { type: "string", description: "Search query in natural language" },
                    maxResults: { type: "number", description: "Max snippets (1-10, default 6)" },
                },
                required: ["query"],
            },
        },
    },
    {
        type: "function",
        function: {
            name: "readOpenWebPage",
            description:
                "Fetch and read the main text of a public https web page the user linked or that appeared in search results. Use for detail beyond search snippets.",
            parameters: {
                type: "object",
                properties: {
                    url: { type: "string", description: "Full https URL" },
                },
                required: ["url"],
            },
        },
    },
];

export async function executePersonalSarahOpenWebTool(toolName, ctx, args = {}) {
    if (!ctx.uid) {
        return { success: false, tool: toolName, error: "Not signed in" };
    }
    if (!personalSarahOpenWebEnabled()) {
        return {
            success: false,
            tool: toolName,
            error: "Open web access is disabled on the server.",
        };
    }
    if (toolName === "searchOpenWeb") {
        const query = String(args.query || "").trim();
        if (!query) {
            return { success: false, tool: toolName, error: "query is required" };
        }
        try {
            const locale = resolvePersonalSarahUserLocale(ctx);
            const enriched = enrichQueryWithUserLocale(query, locale);
            const payload = await searchOpenWeb(enriched, {
                maxResults: args.maxResults,
                localeHint: locale,
                includeGoogleNews: true,
                usageOrigin: "tool",
            });
            let message = formatOpenWebSearchForPersonalSarah(payload);
            if (payload.fromTurnCache) {
                message = `(Reused open-web results from this turn — no extra search.)\n\n${message}`;
            }
            return {
                success: payload.ok,
                tool: toolName,
                message,
                data: payload,
            };
        } catch (err) {
            return { success: false, tool: toolName, error: err.message || "Search failed" };
        }
    }
    if (toolName === "readOpenWebPage") {
        const url = String(args.url || "").trim();
        if (!url) {
            return { success: false, tool: toolName, error: "url is required" };
        }
        try {
            const payload = await readOpenWebPage(url, { usageOrigin: "tool" });
            let message = formatOpenWebPageForPersonalSarah(payload);
            if (payload.fromTurnCache) {
                message = `(Reused page text from this turn — no extra fetch.)\n\n${message}`;
            }
            return {
                success: payload.ok,
                tool: toolName,
                message,
                data: payload,
            };
        } catch (err) {
            return { success: false, tool: toolName, error: err.message || "Could not read page" };
        }
    }
    return { success: false, tool: toolName, error: `Unknown open web tool: ${toolName}` };
}