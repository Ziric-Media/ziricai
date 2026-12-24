/**
 * U2 — Personal Sarah chat (isolated from tenant /api/sarah/chat).
 */
import OpenAI from "openai";
import { bootstrapEnv } from "../../env/startupEnv.js";
import { buildPersonalSarahContext, buildPersonalSarahSystemPrompt } from "./personalSarahContext.js";
import {
    buildFounderCompanyIdentityFullReferenceBlock,
    userExplicitlyAsksFounderDetail,
} from "../knowledge/founderCompanyIdentity.js";
import {
    getOrCreatePersonalSarahSession,
    getPersonalSarahSessionHistory,
    appendPersonalSarahMessage,
    recordPersonalSarahAction,
    persistPersonalSarahSession,
} from "./personalSarahSessionStore.js";
import {
    PERSONAL_SARAH_TOOL_DEFINITIONS,
    executePersonalSarahTool,
    resolveReminderDueAt,
    matchPersonalReminderIntent,
    timeZoneForCtx,
} from "./personalSarahTools.js";
import { maybeCompleteSarahWorkTask } from "./personalSarahWorkCompletion.js";
import { buildRecommendationsUiFromActions } from "./personalSarahRecommendationsUi.js";
import {
    buildWorldIntelligencePrefetchBlock,
    shouldPrefetchWorldIntelligence,
} from "./personalSarahWorldIntelPrefetch.js";
import { buildOpenWebPrefetchBlock, shouldPrefetchOpenWeb } from "./personalSarahOpenWebPrefetch.js";
import { buildLocalAffairsPrefetchBlock, shouldPrefetchLocalAffairs } from "./personalSarahLocalAffairsPrefetch.js";
import {
    buildEntityResearchPrefetchBlock,
    shouldPrefetchEntityResearch,
} from "./personalSarahEntityResearchPrefetch.js";
import {
    buildLocalServicePrefetchBlock,
    shouldPrefetchLocalServiceDiscovery,
} from "./personalSarahLocalServicePrefetch.js";
import {
    buildMusicIntelligencePrefetchBlock,
    shouldPrefetchMusicIntelligence,
} from "./personalSarahMusicIntelligencePrefetch.js";
import { polishPersonalSarahReply } from "./personalSarahConversationVoice.js";
import { resolvePersonalSarahModelPolicy } from "./personalSarahModelPolicy.js";
import { getConsumerEntitlements } from "../../revenue/entitlementEngine.js";
import {
    PSI_CONVERSATION_RULES_BLOCK,
    buildCrossSessionContextBlock,
    buildWindowedChatHistory,
    refreshSessionConversationSummary,
} from "./psi/conversationIntelligence.js";
import {
    detectSpecialistDomain,
    buildSpecialistGuidanceBlock,
    PSI_RESEARCH_RULES_BLOCK,
} from "./psi/specialistGuidance.js";
import { SDP_RESEARCH_DOCUMENT_RULES_BLOCK } from "../document/sdpResearchDocumentPlanner.js";
import {
    shouldRecoverDocumentPdfAfterApproval,
    recoverDocumentPdfAfterApproval,
} from "../document/sdpChatDocumentRecovery.js";
import { LEARNING_INTEGRITY_RULES_BLOCK } from "../learning/learningIntegrityPolicy.js";
import {
    getPersonalSarahTurnEvidenceRegistry,
    getPersonalSarahTurnUsageCollector,
    recordPersonalSarahModelCall,
    recordPersonalSarahPrefetchKind,
    recordPersonalSarahToolInvocation,
    recordPersonalSarahToolRound,
} from "./personalSarahTurnUsage.js";
import { attachTurnResearchBudget, getPersonalSarahTurnResearchBudget } from "./personalSarahResearchBudget.js";
import {
    capResearchPrefetchBlock,
    formatToolResultForModelLoop,
    historyTurnCapForSystemSize,
    slimPriorToolMessages,
} from "./personalSarahContextOptimizer.js";
import { resolveTurnModelId } from "./personalSarahModelRouting.js";
import { HYBRID_MODULE } from "../../ai/hybridModelRouter.js";

bootstrapEnv();

const openai = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;

function matchDemoPersonalIntent(message) {
    const lower = message.toLowerCase();
    if (/\bsummarize\b.*\b(smilemore|chat|conversation)\b/.test(lower)) {
        return {
            tool: "summarizeCompanyConversation",
            args: { companyId: "smilemore-demo" },
        };
    }
    if (/\bnews\b|\bheadlines?\b|\bbreaking\b|\bwhat'?s happening\b|\btoday'?s news\b/i.test(lower)) {
        return { tool: "fetchSarahNewsHeadlines", args: {} };
    }
    if (/\bremind\b|\breminder\b|\balarm\b|\bremember to\b/.test(lower)) {
        const titleMatch = message.match(/remind(?: me)?(?: to)?\s+(.+)/i);
        const rawTitle = (titleMatch?.[1] || "Reminder").trim().slice(0, 120);
        const dueAt = resolveReminderDueAt(null, { userMessage: message, title: rawTitle, timeZone: "Africa/Johannesburg" });
        return {
            tool: "createPersonalReminder",
            args: { title: rawTitle, dueAt },
        };
    }
    return null;
}

async function runPersonalDemoMode(ctx, message, session) {
    const intent = matchDemoPersonalIntent(message);
    if (intent) {
        const result = await executePersonalSarahTool(intent.tool, ctx, intent.args, {
            userMessage: message,
            sessionId: session?.id,
        });
        await recordPersonalSarahAction(session, { tool: intent.tool, success: result.success });
        const reply = result.message || result.error || "Done.";
    await appendPersonalSarahMessage(session, "user", message, { attachments: [] });
    await appendPersonalSarahMessage(session, "assistant", reply);
    let workCompleted = false;
    if (session.mode === "work" && !session.workSubmittedAt) {
        const done = await maybeCompleteSarahWorkTask(session, { userMessage: message, assistantReply: reply });
        if (done.completed) {
            workCompleted = true;
            await persistPersonalSarahSession(session);
        }
    }
    return {
        reply,
        sessionId: session.id,
        actions: [result],
        mode: "demo",
        workCompleted,
        sessionSurface: session.mode === "work" ? "work" : "chat",
        metering: { archetype: intent.tool === "createPersonalReminder" ? "CHAT-TOOL" : "DEMO" },
    };
    }

    const name = ctx.firstName || ctx.preferredName || "there";
    const reply = `Hi ${name}! I'm your personal Sarah (demo mode — add OPENAI_API_KEY for full replies). Ask me to set a reminder, plan your week, or prepare for finding a business on Discover soon.`;
    await appendPersonalSarahMessage(session, "user", message, { attachments: [] });
    await appendPersonalSarahMessage(session, "assistant", reply);
    let workCompleted = false;
    if (session.mode === "work" && !session.workSubmittedAt) {
        const done = await maybeCompleteSarahWorkTask(session, { userMessage: message, assistantReply: reply });
        if (done.completed) {
            workCompleted = true;
            await persistPersonalSarahSession(session);
        }
    }
    return {
        reply,
        sessionId: session.id,
        actions: [],
        mode: "demo",
        workCompleted,
        sessionSurface: session.mode === "work" ? "work" : "chat",
        metering: { archetype: "DEMO" },
    };
}

/**
 * @param {{ uid: string, consumerProfile: object, preferences?: object|null }} auth
 * @param {{ message: string, sessionId?: string|null }} input
 */
export async function handlePersonalSarahChat(auth, input) {
    const message = String(input.message || "").trim();
    const displayMessage = String(input.displayMessage ?? message).trim();
    if (!message) {
        return { reply: "Say something and I'll help.", sessionId: input.sessionId || null, actions: [] };
    }

    try {
        const { evaluateAndRecordConsumerSafety } = await import("../../platformGovernance/consumerSafetyDetectionService.js");
        const safety = await evaluateAndRecordConsumerSafety({
            uid: auth.uid,
            channel: "personal_sarah",
            message,
        });
        if (safety.blockReply) {
            return {
                reply: safety.blockReply,
                sessionId: input.sessionId || null,
                actions: [{ tool: "safetyGate", severity: safety.severity, caseId: safety.caseId }],
                safety: { severity: safety.severity, category: safety.category },
            };
        }
    } catch (err) {
        console.warn("[personalSarah] safety evaluation:", err?.message || err);
    }

    const ctx = await buildPersonalSarahContext(auth);
    const entitlements = await getConsumerEntitlements(auth.uid).catch(() => null);
    const modelPolicy = resolvePersonalSarahModelPolicy({ entitlements });
    const session = await getOrCreatePersonalSarahSession({
        sessionId: input.sessionId || null,
        userId: ctx.uid,
        createIfMissing: true,
    });
    ctx.sessionId = session?.id || input.sessionId || null;

    if (!openai) {
        return runPersonalDemoMode(ctx, displayMessage || message, session);
    }

    const { turns: history, contextAddon } = buildWindowedChatHistory(session);
    attachTurnResearchBudget(message, history);
    let systemPrompt = buildPersonalSarahSystemPrompt(ctx);
    systemPrompt += `\n\n${PSI_CONVERSATION_RULES_BLOCK}\n\n${PSI_RESEARCH_RULES_BLOCK}\n\n${SDP_RESEARCH_DOCUMENT_RULES_BLOCK}\n\n${LEARNING_INTEGRITY_RULES_BLOCK}`;
    if (input.learningPromptBlock) {
        systemPrompt += `\n\n${String(input.learningPromptBlock).slice(0, 14_000)}`;
    } else if (session.mode === "learning") {
        systemPrompt +=
            "\n\nSarah Learn is active. Teach step by step; use the seven-step pedagogy; do not hand in assignment answers for the learner.";
    }
    if (contextAddon) {
        systemPrompt += `\n\n${contextAddon}`;
    }
    const crossSession = await buildCrossSessionContextBlock(ctx.uid, session.id);
    if (crossSession) {
        systemPrompt += `\n\n${crossSession}`;
    }
    const specialistDomain = detectSpecialistDomain(message);
    if (specialistDomain) {
        systemPrompt += `\n\n${buildSpecialistGuidanceBlock(specialistDomain, ctx)}`;
    }
    if (input.taskKnowledgeBlock) {
        systemPrompt += `\n\n${String(input.taskKnowledgeBlock).slice(0, 12_000)}`;
    }
    if (userExplicitlyAsksFounderDetail(message)) {
        systemPrompt += `\n\n${buildFounderCompanyIdentityFullReferenceBlock()}`;
    }
    if (shouldPrefetchLocalAffairs(message, history, ctx)) {
        try {
            recordPersonalSarahPrefetchKind("local_affairs");
            const prefetch = await buildLocalAffairsPrefetchBlock(ctx, message, history);
            systemPrompt += `\n\n${capResearchPrefetchBlock(prefetch.block)}`;
            await recordPersonalSarahAction(session, { tool: "prefetchLocalAffairs", success: true });
        } catch (err) {
            console.warn("[personalSarah] local affairs prefetch failed", err?.message || err);
        }
    } else if (shouldPrefetchMusicIntelligence(message, history, ctx)) {
        try {
            const prefetch = await buildMusicIntelligencePrefetchBlock(ctx, message, history);
            systemPrompt += `\n\n${capResearchPrefetchBlock(prefetch.block)}`;
            recordPersonalSarahPrefetchKind("music_intelligence");
            await recordPersonalSarahAction(session, {
                tool: "prefetchMusicIntelligence",
                success: true,
                meta: {
                    resultCount: prefetch.resultCount,
                    queries: prefetch.queries?.length,
                    gospelFocus: prefetch.gospelFocus,
                    deepReadCount: prefetch.deepReadCount,
                },
            });
        } catch (err) {
            console.warn("[personalSarah] music intelligence prefetch failed", err?.message || err);
        }
    } else if (shouldPrefetchLocalServiceDiscovery(message, history, ctx)) {
        try {
            recordPersonalSarahPrefetchKind("local_service");
            const prefetch = await buildLocalServicePrefetchBlock(ctx, message, history);
            systemPrompt += `\n\n${capResearchPrefetchBlock(prefetch.block)}`;
            await recordPersonalSarahAction(session, {
                tool: "prefetchLocalServiceDiscovery",
                success: true,
                meta: {
                    resultCount: prefetch.resultCount,
                    queries: prefetch.queries?.length,
                    sensitive: prefetch.sensitive,
                    deepReadCount: prefetch.deepReadCount,
                },
            });
        } catch (err) {
            console.warn("[personalSarah] local service prefetch failed", err?.message || err);
        }
    } else if (shouldPrefetchEntityResearch(message, history, ctx)) {
        try {
            recordPersonalSarahPrefetchKind("entity_research");
            const prefetch = await buildEntityResearchPrefetchBlock(ctx, message);
            systemPrompt += `\n\n${capResearchPrefetchBlock(prefetch.block)}`;
            await recordPersonalSarahAction(session, {
                tool: "prefetchEntityResearch",
                success: true,
                meta: { resultCount: prefetch.resultCount, queries: prefetch.queries?.length },
            });
        } catch (err) {
            console.warn("[personalSarah] entity research prefetch failed", err?.message || err);
        }
    } else if (shouldPrefetchWorldIntelligence(message)) {
        try {
            recordPersonalSarahPrefetchKind("world_intelligence");
            const prefetch = await buildWorldIntelligencePrefetchBlock(ctx, message);
            systemPrompt += `\n\n${capResearchPrefetchBlock(prefetch.block)}`;
            await recordPersonalSarahAction(session, { tool: "prefetchWorldIntelligence", success: true });
        } catch (err) {
            console.warn("[personalSarah] world intel prefetch failed", err?.message || err);
        }
    } else if (shouldPrefetchOpenWeb(message)) {
        try {
            recordPersonalSarahPrefetchKind("open_web");
            const prefetch = await buildOpenWebPrefetchBlock(message);
            systemPrompt += `\n\n${capResearchPrefetchBlock(prefetch.block)}`;
            await recordPersonalSarahAction(session, { tool: "prefetchOpenWeb", success: true });
        } catch (err) {
            console.warn("[personalSarah] open web prefetch failed", err?.message || err);
        }
    }
    const evidenceRegistry = getPersonalSarahTurnEvidenceRegistry();
    if (evidenceRegistry?.searchEntryCount > 0) {
        systemPrompt +=
            "\n\nTURN RESEARCH NOTE: Open-web prefetch for this turn is already in context below. " +
            "Reuse that evidence; call searchOpenWeb or readOpenWebPage only for a clearly different missing fact.";
    }
    const historyCap = historyTurnCapForSystemSize(systemPrompt.length);
    const historyTurns = history.length > historyCap ? history.slice(-historyCap) : history;
    const messages = [{ role: "system", content: systemPrompt }];
    for (const turn of historyTurns) {
        messages.push({ role: turn.role === "assistant" ? "assistant" : "user", content: turn.content });
    }
    messages.push({ role: "user", content: message });

    const actions = [];
    let reply = "";
    let round = 0;
    let currentMessages = [...messages];
    const researchDepth = getPersonalSarahTurnUsageCollector()?.researchDepth || null;
    const turnModel = resolveTurnModelId(modelPolicy, message, historyTurns, { researchDepth });
    const modelId = turnModel.modelId;
    const maxCompletionTokens = modelPolicy.maxCompletionTokens;
    const usageCollector = getPersonalSarahTurnUsageCollector();
    if (usageCollector) {
        usageCollector.modelRouting = turnModel.routing;
        usageCollector.intelligenceTier = turnModel.intelligenceTier || null;
        if (input.learningSessionId || session.mode === "learning") {
            usageCollector.capabilityModule = HYBRID_MODULE.SARAH_LEARNING;
        } else if (session.mode === "work" || input.preferences?.mode === "work") {
            usageCollector.capabilityModule = HYBRID_MODULE.SARAH_WORK;
        } else {
            usageCollector.capabilityModule = HYBRID_MODULE.PERSONAL_SARAH;
        }
    }
    const turnCapabilityModule = usageCollector?.capabilityModule || HYBRID_MODULE.PERSONAL_SARAH;
    let meteringInputTokens = 0;
    let meteringOutputTokens = 0;
    let meteringToolRounds = 0;
    const turnBudget = getPersonalSarahTurnResearchBudget();
    const maxModelRounds = turnBudget?.maxModelRounds || 5;

    while (round < maxModelRounds) {
        const response = await openai.chat.completions.create({
            model: modelId,
            messages: currentMessages,
            tools: PERSONAL_SARAH_TOOL_DEFINITIONS,
            tool_choice: "auto",
            max_tokens: maxCompletionTokens,
        });

        const usage = response.usage;
        if (usage) {
            meteringInputTokens += Number(usage.prompt_tokens) || 0;
            meteringOutputTokens += Number(usage.completion_tokens) || 0;
        }
        recordPersonalSarahModelCall({
            model: modelId,
            modelTier: modelPolicy.tier,
            usage,
            round,
            capabilityModule: turnCapabilityModule,
        });

        const choice = response.choices[0]?.message;
        if (!choice) break;

        if (choice.tool_calls?.length) {
            if (turnBudget && !turnBudget.tryConsumeToolRound()) {
                reply =
                    (choice.content || "").trim() ||
                    "I've gathered what I can from research this turn — here's my best answer from the evidence so far.";
                break;
            }
            meteringToolRounds += choice.tool_calls.length;
            recordPersonalSarahToolRound();
            currentMessages.push(choice);
            for (const call of choice.tool_calls) {
                let fnArgs = {};
                try {
                    fnArgs = JSON.parse(call.function.arguments || "{}");
                } catch {
                    fnArgs = {};
                }
                const result = await executePersonalSarahTool(call.function.name, ctx, fnArgs, {
                    userMessage: message,
                    sessionId: session?.id,
                });
                recordPersonalSarahToolInvocation(call.function.name, { success: result.success });
                actions.push(result);
                await recordPersonalSarahAction(session, { tool: call.function.name, success: result.success });
                currentMessages.push({
                    role: "tool",
                    tool_call_id: call.id,
                    content: formatToolResultForModelLoop(call.function.name, result),
                });
            }
            currentMessages = slimPriorToolMessages(currentMessages);
            round += 1;
            continue;
        }

        reply = (choice.content || "").trim();
        break;
    }

    if (
        shouldRecoverDocumentPdfAfterApproval(message, history, actions) &&
        openai
    ) {
        try {
            const recovered = await recoverDocumentPdfAfterApproval({
                openai,
                ctx,
                message,
                history,
                modelId,
                maxCompletionTokens,
            });
            if (recovered?.action) {
                actions.push(recovered.action);
                await recordPersonalSarahAction(session, {
                    tool: "produceDocumentPdf",
                    success: recovered.action.success,
                    recovered: true,
                });
                if (recovered.reply) {
                    reply = recovered.reply;
                }
            }
        } catch (err) {
            console.warn("[personalSarah] document PDF recovery:", err?.message || err);
        }
    }

    const reminderSaved = actions.some((a) => a.tool === "createPersonalReminder" && a.success);
    const reminderIntent = matchPersonalReminderIntent(message, timeZoneForCtx(ctx));
    if (!reminderSaved && reminderIntent) {
        const intent = reminderIntent;
        const forced = await executePersonalSarahTool(
            "createPersonalReminder",
            ctx,
            { title: intent.title, dueAt: intent.dueAt },
            { userMessage: message, sessionId: session?.id }
        );
        actions.push(forced);
        await recordPersonalSarahAction(session, {
            tool: "createPersonalReminder",
            success: forced.success,
            forced: true,
        });
        if (forced.success) {
            reply = forced.message || reply;
        }
    }

    if (
        reply &&
        /\b(can'?t|cannot|unable|don'?t have|not able|no way to)\b/i.test(reply) &&
        /\b(remind|alarm|notification)\b/i.test(reply) &&
        actions.some((a) => a.tool === "createPersonalReminder" && a.success)
    ) {
        const saved = actions.find((a) => a.tool === "createPersonalReminder" && a.success);
        reply = saved.message || reply;
    }

    if (!reply) {
        reply = "I'm here — could you rephrase that?";
    }

    const savedReminder = actions.find((a) => a.tool === "createPersonalReminder" && a.success);
    if (savedReminder?.message) {
        reply = String(savedReminder.message).trim();
    } else if (session.mode !== "work") {
        reply = polishPersonalSarahReply(reply);
    }

    const documentDeliverables = actions
        .filter((a) => a.tool === "produceDocumentPdf" && a.success && a.data?.deliverable)
        .map((a) => a.data.deliverable);

    await appendPersonalSarahMessage(session, "user", displayMessage || message, {
        attachments: input.attachments || [],
    });
    await appendPersonalSarahMessage(session, "assistant", reply, {
        deliverables: documentDeliverables.length ? documentDeliverables : undefined,
    });
    refreshSessionConversationSummary(session, displayMessage || message, reply);
    await persistPersonalSarahSession(session);

    let workCompleted = false;
    if (session.mode === "work" && !session.workSubmittedAt) {
        const done = await maybeCompleteSarahWorkTask(session, { userMessage: message, assistantReply: reply });
        if (done.completed) {
            workCompleted = true;
            await persistPersonalSarahSession(session);
        }
    }

    const sessionSurface =
        session.mode === "work" ? "work" : session.mode === "learning" ? "learning" : "chat";

    return {
        reply,
        sessionId: session.id,
        actions,
        documentDeliverables: documentDeliverables.length ? documentDeliverables : undefined,
        recommendationsUi: buildRecommendationsUiFromActions(actions),
        mode: "openai",
        workCompleted,
        sessionSurface,
        learningSessionId: input.learningSessionId || session.context?.learningSessionId || undefined,
        learningUi: input._learningUi || undefined,
        metering: (() => {
            const c = getPersonalSarahTurnUsageCollector();
            if (c && (c.inputTokens > 0 || c.outputTokens > 0)) {
                return {
                    inputTokens: c.inputTokens,
                    outputTokens: c.outputTokens,
                    toolRounds: meteringToolRounds,
                    model: modelId,
                    modelTier: modelPolicy.tier,
                    modelRouting: c.modelRouting,
                };
            }
            return {
                inputTokens: meteringInputTokens,
                outputTokens: meteringOutputTokens,
                toolRounds: meteringToolRounds,
                model: modelId,
                modelTier: modelPolicy.tier,
                modelRouting: turnModel.routing,
            };
        })(),
    };
}
