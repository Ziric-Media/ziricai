/**
 * Sarah orchestrator — OpenAI function-calling conversation loop + demo fallback.
 * Gate 1 baseline: a336ab0 + public landing guards and degraded demo fallback.
 */
import OpenAI from "openai";
import { bootstrapEnv } from "../env/startupEnv.js";
import { buildSarahSystemPrompt } from "./prompts/systemPrompt.js";
import { getOpenAIToolDefinitions, executeTool } from "./toolRegistry.js";
import { initSarahTools } from "./tools/index.js";
import {
    getOrCreateSarahSession,
    appendSarahMessage,
    recordSarahAction,
    getSarahSessionHistory,
    getSarahSessionContext,
    setSarahSessionContext,
} from "./sarahSessionStore.js";
import {
    matchPlatformQuestion,
    getPlatformAnswer,
    PLATFORM_DEFAULT_REPLY,
} from "./platformKnowledge.js";
import { SARAH_PERSONA, resolvePersonaFromSurface } from "./sarahPersona.js";
import { isPortalClientSurface, moduleKeyFromPortalSurface } from "./portalSarahSurfaces.js";
import {
    deferUiHintsForConsent,
    isNavigationConsentDecline,
    isNavigationConsentYes,
    shouldSkipNavigationDefer,
} from "./navigationConsent.js";
import { sanitizeNavigateUiHints } from "./portalNavigation.js";
import { can } from "./permissions.js";
import {
    applyFinanceSarahSessionStickiness,
    shouldPersistFinanceSessionScope,
    SARAH_SESSION_MODULE_SCOPE_FINANCE,
    financeSarahTurnSystemAddendum,
    isFinanceCollectionsQuestion,
} from "./financeSarahToolPolicy.js";
import { industryPresetTurnSystemAddendum } from "../platform/industryPresetContext.js";
import { enhanceAutomotiveOpsStatusReply } from "./automotiveOpsStatusReply.js";
import { resolveCompanySarahModelRoute } from "../ai/hybridModelRouter.js";
import { enrichCompanySarahSystemPromptForSalesChat } from "./company/companySarahSalesAgentGuidance.js";

const INTERNAL_TOOL_MESSAGE_RE = /Each line item requires unitAmount/i;

function userFacingActionText(action) {
    const msg = String(action?.message || action?.error || "").trim();
    if (!msg || INTERNAL_TOOL_MESSAGE_RE.test(msg)) return "";
    return msg;
}

bootstrapEnv();

function ensureSarahToolsInitialized() {
    initSarahTools();
}

const openai = process.env.OPENAI_API_KEY
    ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
    : null;

const DEMO_INTENTS = [
    { keys: ["analytic", "metric", "report", "dashboard", "stats"], tool: "viewAnalytics", args: {} },
    { keys: ["conversation", "inbox", "message", "chat"], tool: "viewConversations", args: {} },
    { keys: ["crm", "customer", "lead", "contact", "search"], tool: "searchCRM", args: { query: "", type: "all" } },
    {
        keys: ["create employee", "create ai", "new ai", "named"],
        tool: "createEmployee",
        args: { name: "Emma", role: "Reception" },
    },
    {
        keys: ["train", "training", "fine-tune"],
        tool: "trainAI",
        args: { instruction: "Use a warm, professional tone." },
    },
    {
        keys: ["upload", "add faq", "add document", "knowledge base"],
        tool: "uploadKnowledge",
        args: { title: "FAQ", content: "Add your FAQ content here.", type: "faq" },
    },
    { keys: ["billing", "invoice"], tool: "viewBilling", args: {} },
    { keys: ["connect whatsapp", "whatsapp setup"], tool: "connectWhatsApp", args: {} },
    { keys: ["quote", "quotation"], tool: "generateQuote", args: { customerName: "Customer", items: [{ description: "Service", amount: 0 }] } },
    { keys: ["appointment", "book", "schedule"], tool: "bookAppointment", args: { customerName: "Customer", scheduledAt: "tomorrow 2pm", service: "Consultation" } },
];

function isPublicLandingCtx(ctx) {
    const persona = ctx.persona || resolvePersonaFromSurface(ctx.surface);
    return persona === SARAH_PERSONA.PUBLIC_RECEPTION || ctx.surface === "landing";
}

function isCompanySarahCtx(ctx) {
    if (!ctx?.companyId || isPublicLandingCtx(ctx)) return false;
    const persona = ctx.persona || resolvePersonaFromSurface(ctx.surface);
    if (persona === SARAH_PERSONA.COMPANY_RECEPTION) return true;
    const surface = String(ctx.surface || "").toLowerCase();
    return surface.startsWith("portal") || surface === "company_app" || Boolean(ctx.financeSarah);
}

function extractEmployeeFromMessage(message) {
    const lower = message.toLowerCase();
    const createMatch = lower.match(/create\s+(?:a\s+)?(?:reception|sales|support|funeral)?\s*ai\s+(?:named|called)\s+(\w+)/i);
    if (createMatch) return { name: createMatch[1], role: "Reception" };
    const roleMatch = lower.match(/create\s+(?:a\s+)?(reception|sales|support|funeral)\s+ai/i);
    if (roleMatch) return { name: "Emma", role: roleMatch[1] };
    return null;
}

function matchDemoIntent(message, sessionContext = {}) {
    const lower = message.toLowerCase();

    const employeeHint = extractEmployeeFromMessage(message);
    if (employeeHint) {
        return { tool: "createEmployee", args: employeeHint };
    }

    if (/\btrain\b/.test(lower) && (sessionContext.lastAgentName || /\b(ai|employee|agent)\b/.test(lower))) {
        return {
            tool: "trainAI",
            args: {
                employeeName: sessionContext.lastAgentName,
                instruction: message,
            },
        };
    }

    for (const intent of DEMO_INTENTS) {
        if (intent.keys.some((k) => lower.includes(k))) {
            const args = { ...intent.args };
            if (intent.tool === "searchCRM") {
                const words = lower.replace(/search|crm|customer|find/gi, "").trim();
                args.query = words || "a";
            }
            if (intent.tool === "uploadKnowledge" && sessionContext.lastAgentName) {
                args.employeeName = sessionContext.lastAgentName;
            }
            if (intent.tool === "createEmployee" && /\bemployee\b|\bagent\b/.test(lower)) {
                const nameMatch = lower.match(/named?\s+(\w+)/);
                if (nameMatch) args.name = nameMatch[1];
            }
            return { tool: intent.tool, args };
        }
    }
    return null;
}

async function runPublicLandingDemoMode(_ctx, message, session) {
    const platformMatch = matchPlatformQuestion(message);
    let reply = null;
    if (typeof platformMatch === "string") reply = platformMatch;
    else if (platformMatch?.answer) reply = platformMatch.answer;
    if (!reply) {
        reply = getPlatformAnswer("general").answer || PLATFORM_DEFAULT_REPLY;
    }

    await appendSarahMessage(session, "user", message);
    await appendSarahMessage(session, "assistant", reply);
    return {
        reply,
        sessionId: session.id,
        actions: [],
        uiHints: [],
        mode: "demo",
        degraded: true,
    };
}

async function runDemoMode(ctx, message, session) {
    if (isPublicLandingCtx(ctx)) {
        return runPublicLandingDemoMode(ctx, message, session);
    }

    const sessionContext = getSarahSessionContext(session);
    const platformMatch = matchPlatformQuestion(message);

    if (platformMatch && !matchDemoIntent(message, sessionContext)) {
        const reply = platformMatch.answer;
        await appendSarahMessage(session, "user", message);
        await appendSarahMessage(session, "assistant", reply);
        return { reply, sessionId: session.id, actions: [], uiHints: [], mode: "demo" };
    }

    const intent = matchDemoIntent(message, sessionContext);
    const actions = [];
    let uiHints = [];

    if (intent) {
        const result = await executeTool(intent.tool, ctx, intent.args);
        actions.push(result);
        uiHints = result.uiHints || [];
        await recordSarahAction(session, { tool: intent.tool, success: result.success });

        if (intent.tool === "createEmployee" && result.data?.employee) {
            await setSarahSessionContext(session, {
                lastAgentId: result.data.agentId,
                lastAgentName: result.data.employee.name,
                lastKnowledgeBaseId: result.data.knowledgeBaseId,
            });
        }

        const reply = result.message || result.error || "Done.";
        await appendSarahMessage(session, "user", message);
        await appendSarahMessage(session, "assistant", reply);
        return { reply, sessionId: session.id, actions, uiHints, mode: "demo" };
    }

    if (platformMatch) {
        await appendSarahMessage(session, "user", message);
        await appendSarahMessage(session, "assistant", platformMatch.answer);
        return {
            reply: platformMatch.answer,
            sessionId: session.id,
            actions,
            uiHints,
            mode: "demo",
        };
    }

    const fallback = getPlatformAnswer("general").answer || PLATFORM_DEFAULT_REPLY;
    await appendSarahMessage(session, "user", message);
    await appendSarahMessage(session, "assistant", fallback);
    return { reply: fallback, sessionId: session.id, actions, uiHints, mode: "demo" };
}

/**
 * Main Sarah chat handler.
 * @param {object} ctx — from buildSarahContext
 * @param {{ message: string, sessionId?: string }} input
 */
export async function handleSarahChat(ctx, input) {
    ensureSarahToolsInitialized();
    const message = String(input.message || "").trim();
    if (!message) {
        return { reply: "Please send a message.", sessionId: input.sessionId || null, actions: [], uiHints: [] };
    }

    const surface = String(ctx.surface || "portal-admin").trim().toLowerCase();
    const session = await getOrCreateSarahSession({
        sessionId: input.sessionId || null,
        companyId: ctx.companyId,
        userId: ctx.uid,
        surface,
        createIfMissing: true,
    });
    ctx.sessionId = session.id;
    ctx.sarahSession = session;
    ctx.lastUserMessage = message;
    ctx.message = message;

    applyFinanceSarahSessionStickiness(ctx, session);
    if (shouldPersistFinanceSessionScope(ctx)) {
        if (session.context?.sarahModuleScope !== SARAH_SESSION_MODULE_SCOPE_FINANCE) {
            await setSarahSessionContext(session, { sarahModuleScope: SARAH_SESSION_MODULE_SCOPE_FINANCE });
        }
    }

    const sessionCtx = getSarahSessionContext(session);
    const pendingUiHints = sessionCtx.pendingUiHints;
    if (pendingUiHints?.length && isPortalClientSurface(ctx.surface)) {
        if (isNavigationConsentYes(message)) {
            await setSarahSessionContext(session, { pendingUiHints: null, pendingUiLabel: null });
            const label = sessionCtx.pendingUiLabel || "that section";
            const reply = `Opening ${label} now.`;
            await appendSarahMessage(session, "user", message);
            await appendSarahMessage(session, "assistant", reply);
            return {
                reply,
                sessionId: session.id,
                actions: [],
                uiHints: pendingUiHints,
                mode: "navigation-confirmed",
            };
        }
        if (isNavigationConsentDecline(message)) {
            await setSarahSessionContext(session, { pendingUiHints: null, pendingUiLabel: null });
            const reply = "No problem — I'll stay here. Ask anytime if you want me to open a module.";
            await appendSarahMessage(session, "user", message);
            await appendSarahMessage(session, "assistant", reply);
            return { reply, sessionId: session.id, actions: [], uiHints: [], mode: "openai" };
        }
    }

    if (isPortalClientSurface(ctx.surface) && !ctx.financeSarah) {
        const moduleScope = moduleKeyFromPortalSurface(ctx.surface);
        if (moduleScope && session.context?.sarahModuleScope !== moduleScope) {
            await setSarahSessionContext(session, { sarahModuleScope: moduleScope });
        }
    }

    if (!openai) {
        return runDemoMode(ctx, message, session);
    }

    const history = getSarahSessionHistory(session);
    let systemPrompt = buildSarahSystemPrompt(ctx);
    systemPrompt += financeSarahTurnSystemAddendum(ctx, message);
    systemPrompt += industryPresetTurnSystemAddendum(ctx);
    if (isCompanySarahCtx(ctx)) {
        systemPrompt = enrichCompanySarahSystemPromptForSalesChat(systemPrompt, message);
    }
    const tools = getOpenAIToolDefinitions(ctx);

    const messages = [{ role: "system", content: systemPrompt }];
    for (const turn of history) {
        messages.push({ role: turn.role === "assistant" ? "assistant" : "user", content: turn.content });
    }
    messages.push({ role: "user", content: message });

    const actions = [];
    let uiHints = [];
    let reply = "";
    const maxToolRounds = 3;

    try {
        let round = 0;
        let currentMessages = [...messages];

        if (ctx.financeSarah && isFinanceCollectionsQuestion(message)) {
            const prefetch = await executeTool("viewFinanceTransactions", ctx, { periodPreset: "all" });
            actions.push(prefetch);
            await recordSarahAction(session, { tool: "viewFinanceTransactions", success: prefetch.success });
            currentMessages.push({
                role: "system",
                content:
                    "Authoritative prefetch (viewFinanceTransactions) for a collections/cash-received question. " +
                    "Answer using posted income from this JSON only; outstanding receivable invoices are not collections. " +
                    "State limitations (not bank balance). Payload: " +
                    JSON.stringify(prefetch).slice(0, 6000),
            });
        }

        const companyRoute = resolveCompanySarahModelRoute({
            message,
            history,
            ctx,
        });

        while (round < maxToolRounds) {
            const response = await openai.chat.completions.create({
                model: companyRoute.modelId,
                messages: currentMessages,
                tools: tools.length ? tools : undefined,
                tool_choice: tools.length ? "auto" : undefined,
                max_tokens: ctx.surface === "landing" ? 900 : 800,
            });

            const choice = response.choices[0]?.message;
            if (!choice) break;

            if (choice.tool_calls?.length) {
                currentMessages.push(choice);

                for (const call of choice.tool_calls) {
                    const fnName = call.function.name;
                    let fnArgs = {};
                    try {
                        fnArgs = JSON.parse(call.function.arguments || "{}");
                    } catch {
                        fnArgs = {};
                    }

                    const sessionCtx = getSarahSessionContext(session);
                    if (fnName === "uploadKnowledge" || fnName === "trainAI") {
                        if (!fnArgs.employeeName && sessionCtx.lastAgentName) {
                            fnArgs.employeeName = sessionCtx.lastAgentName;
                        }
                    }

                    const result = await executeTool(fnName, ctx, fnArgs);
                    actions.push(result);
                    if (result.uiHints) uiHints.push(...result.uiHints);
                    await recordSarahAction(session, { tool: fnName, success: result.success });

                    if (fnName === "createEmployee" && result.data?.employee) {
                        await setSarahSessionContext(session, {
                            lastAgentId: result.data.agentId,
                            lastAgentName: result.data.employee.name,
                            lastKnowledgeBaseId: result.data.knowledgeBaseId,
                        });
                    }

                    currentMessages.push({
                        role: "tool",
                        tool_call_id: call.id,
                        content: JSON.stringify(result),
                    });
                }

                round++;
                continue;
            }

            reply = (choice.content || "").trim();
            break;
        }

        if (!reply && actions.length) {
            reply = actions.map((a) => userFacingActionText(a)).filter(Boolean).join("\n\n");
        }
        if (!reply) reply = "I completed the requested action. Anything else?";

        reply = enhanceAutomotiveOpsStatusReply({ reply, ctx, message, actions }).reply;

        let finalUiHints = sanitizeNavigateUiHints(dedupeUiHints(uiHints), ctx.role || "viewer", can);

        if (
            isPortalClientSurface(ctx.surface) &&
            !shouldSkipNavigationDefer({
                mode: input.mode,
                consentGranted: false,
                waIntent: null,
                uiHints: finalUiHints,
            })
        ) {
            const deferred = deferUiHintsForConsent(reply, finalUiHints);
            if (deferred.deferred) {
                await setSarahSessionContext(session, {
                    pendingUiHints: deferred.pendingUiHints,
                    pendingUiLabel: deferred.pendingUiLabel,
                });
                reply = deferred.reply;
                finalUiHints = deferred.uiHints;
            }
        }

        await appendSarahMessage(session, "user", message);
        await appendSarahMessage(session, "assistant", reply);

        return {
            reply,
            sessionId: session.id,
            actions,
            uiHints: finalUiHints,
            mode: "openai",
        };
    } catch (err) {
        console.error("[sarah] OpenAI error:", err.message);
        return runDemoMode(ctx, message, session);
    }
}

function dedupeUiHints(hints) {
    const seen = new Set();
    return hints.filter((h) => {
        const key = JSON.stringify(h);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

export { initSarahTools };
