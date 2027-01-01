/**
 * U2 — Personal Sarah API (Sarah App only).
 */
import { requireConsumerScope } from "../auth/consumerAuth.js";
import {
    listPersonalSarahDeliverables,
    getPersonalSarahDeliverable,
    readPersonalSarahDeliverablePdf,
    readPersonalSarahDeliverableWord,
} from "../users/personalSarahDeliverableService.js";
import { markdownToWordBuffer, wordFileNameFromTitle } from "../sarah/document/sdpWordExport.js";
import { authRateLimit } from "../auth/authRateLimiter.js";
import { handlePersonalSarahChat } from "../sarah/personal/personalSarahOrchestrator.js";
import {
    getLatestPersonalSarahSession,
    listPersonalSarahSessions,
    createPersonalSarahSession,
    getPersonalSarahSessionForUser,
    serializePersonalSarahSessionDetail,
    archivePersonalSarahSession,
} from "../sarah/personal/personalSarahSessionStore.js";
import { reserveConsumerChatTurn, releaseConsumerChatTurn } from "../revenue/consumerDailyChatUsage.js";
import { reserveConsumerWorkTask, getConsumerWorkTaskUsage, releaseConsumerWorkTask } from "../revenue/consumerWorkTaskUsage.js";
import {
    recordShadowSarahCredits,
    getConsumerSarahCreditShadowSummary,
    getConsumerSarahCreditUsageExport,
    assertConsumerSarahCreditsForRequest,
} from "../revenue/consumerSarahCreditMeter.js";
import { deliverDuePersonalReminders } from "../sarah/personal/personalSarahReminderDelivery.js";
import { deliverGeofenceReminders } from "../sarah/personal/personalSarahGeofenceService.js";
import {
    createPersonalReminderFromApi,
    listPersonalReminders,
    createPersonalSarahTask,
    listPersonalSarahTasks,
    getPersonalSarahTask,
    updatePersonalSarahTask,
} from "../sarah/personal/personalSarahTaskStore.js";
import { persistPersonalSarahSession } from "../sarah/personal/personalSarahSessionStore.js";
import { getSarahNewsProfile, setSarahNewsProfile } from "../sarah/news/sarahNewsProfileService.js";
import { compileSarahNewsEdition } from "../sarah/news/sarahNewsEditionService.js";
import { sanitizeSarahNewsEditionForClient, sanitizeSarahNewsStoryForClient } from "../sarah/news/sarahNewsPublicSanitize.js";
import { ensureSarahNewsRegionsForConsumer } from "../sarah/news/sarahNewsCountryBootstrap.js";
import { getSarahNewsStoryForUser } from "../sarah/news/sarahNewsIntelligenceService.js";
import { pollSarahNewsDeliveryForUser } from "../sarah/news/sarahNewsDeliveryService.js";
import { listPublishedSarahNewsAds } from "../sarah/news/sarahNewsAdsService.js";
import { executePersonalSarahWorkRun } from "../sarah/personal/personalSarahWorkRunner.js";
import { allocateWorkBudgetForSession } from "../sarah/personal/personalSarahWorkBudget.js";
import {
    buildWorkDeliverables,
    buildWorkReferenceFiles,
    resolveWorkDeliverableBody,
} from "../sarah/personal/personalSarahWorkArtifacts.js";
import {
    ensureWorkApprovalsOnSubmit,
    listWorkApprovals,
    resolveWorkApproval,
    hasBlockingLevel3Approval,
    hasPendingLevel2Approval,
} from "../sarah/personal/personalSarahWorkApprovals.js";
import { buildPersonalSarahWorkHome } from "../sarah/personal/personalSarahWorkHomeService.js";
import { appendWorkActivity, syncWorkWorkspace, listWorkCapabilityCatalog } from "../sarah/personal/personalSarahWorkWorkspace.js";
import { mergeWorkAssignmentSettings } from "../sarah/personal/personalSarahWorkSettings.js";
import { assertWorkConcurrentCapacity } from "../sarah/personal/personalSarahWorkConcurrent.js";
import {
    notifyWorkAssignmentStarted,
    notifyWorkNeedsApproval,
} from "../sarah/personal/personalSarahWorkNotifications.js";
import { aggregateSarahWorkForUser } from "../sarah/personal/personalSarahWorkMcStats.js";
import { getConsumerEntitlements } from "../revenue/entitlementEngine.js";
import { auditLog } from "../audit/auditLog.js";
import { enrichMessageWithAttachments } from "../users/chatAttachmentUnderstanding.js";
import { getSarahHomeCards } from "../sarah/home/sarahHomeIntelligenceService.js";
import { maybeKickPersonalSarahWorkRun } from "../sarah/personal/personalSarahWorkRunKick.js";
import multer from "multer";
import {
    getPersonalSarahVoiceConfig,
    getPersonalSarahPronunciationLexicon,
    getPersonalSarahReferenceAudioCatalog,
    transcribePersonalSarahAudio,
    synthesizePersonalSarahSpeech,
} from "../sarah/personal/psi/personalSarahVoiceService.js";
import {
    deletePronunciationOverride,
    getPronunciationPreferences,
    patchPronunciationSettings,
    upsertPronunciationOverride,
} from "../sarah/personal/psi/vox/pronunciationPreferencesService.js";
import { prepareSarahSpeechText } from "../sarah/personal/psi/vox/pronunciationProcessingLayer.js";
import {
    handleGetLearnerProfile,
    handlePutLearnerProfile,
    handleCreateLearningSession,
    handleListLearningSessions,
    handleGetLearningSession,
    handleLearningProgress,
    handleSubmitLearningAttempt,
    handleLearningSessionChat,
} from "./personalSarahLearningHandlers.js";

const personalSarahRateLimit = authRateLimit("auth");
const personalSarahVoiceUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 8 * 1024 * 1024 },
});

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function handleListPersonalSarahDocumentDeliverables(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const limit = req.query?.limit;
        const deliverables = await listPersonalSarahDeliverables(uid, { limit });
        res.json({ deliverables });
    } catch (err) {
        res.status(500).json({
            error: err.message || "Could not list deliverables",
            code: "SDP_LIST_ERROR",
        });
    }
}

export async function handleGetPersonalSarahDocumentDeliverable(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const deliverableId = String(req.params?.id || "").trim();
        const row = await getPersonalSarahDeliverable(uid, deliverableId);
        if (!row) {
            return res.status(404).json({ error: "Deliverable not found", code: "SDP_DELIVERABLE_NOT_FOUND" });
        }
        res.json({ deliverable: row });
    } catch (err) {
        res.status(500).json({
            error: err.message || "Deliverable unavailable",
            code: "SDP_GET_ERROR",
        });
    }
}

export async function handleGetPersonalSarahDocumentDeliverableContent(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const deliverableId = String(req.params?.id || "").trim();
        const { row, buffer } = await readPersonalSarahDeliverablePdf(uid, deliverableId);
        const fileName = String(row.fileName || "document.pdf").replace(/[^\w.\- ()]/g, "_");
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
        res.setHeader("Content-Length", String(buffer.length));
        res.setHeader("Cache-Control", "private, no-store");
        return res.send(buffer);
    } catch (err) {
        const status = err.status || 500;
        return res.status(status).json({
            error: err.message || "Download failed",
            code: err.code || "SDP_DOWNLOAD_ERROR",
        });
    }
}

export async function handleGetPersonalSarahDocumentDeliverableWord(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const deliverableId = String(req.params?.id || "").trim();
        const { row, markdown } = await readPersonalSarahDeliverableWord(uid, deliverableId);
        const buffer = markdownToWordBuffer(row.title, markdown);
        const fileName = wordFileNameFromTitle(row.title).replace(/[^\w.\- ()]/g, "_");
        res.setHeader("Content-Type", "application/msword");
        res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
        res.setHeader("Content-Length", String(buffer.length));
        res.setHeader("Cache-Control", "private, no-store");
        return res.send(buffer);
    } catch (err) {
        const status = err.status || 500;
        return res.status(status).json({
            error: err.message || "Word export failed",
            code: err.code || "SDP_WORD_ERROR",
        });
    }
}

export async function handlePersonalSarahChatRequest(req, res) {
    const {
        createPersonalSarahTurnId,
        runWithPersonalSarahTurnUsage,
        completePersonalSarahTurnUsage,
        sanitizeTurnUsageForClient,
    } = await import("../sarah/personal/personalSarahTurnUsage.js");
    const turnId = createPersonalSarahTurnId();
    let dailyChatReserved = false;
    let usageTurnRecord = null;
    /** @type {import("../sarah/personal/personalSarahTurnUsage.js").PersonalSarahTurnUsageCollector|null} */
    let turnCollector = null;

    try {
        const rawMessage = String(req.body?.message || "").trim();
        const hasAttachments = Array.isArray(req.body?.attachments) && req.body.attachments.length > 0;
        if (!rawMessage && !hasAttachments) {
            return res.status(400).json({ error: "message or attachment is required", code: "MESSAGE_REQUIRED" });
        }

        const uid = req.consumerAuth.uid;
        const userMessage = rawMessage || "[attachment]";
        const creditGate = await assertConsumerSarahCreditsForRequest(uid, {
            ...(req.body?.preferences?.mode === "work" ? { archetype: "WORK-STEP" } : { archetype: "CHAT-TURN" }),
            surface: "chat",
            message: userMessage,
            mode: req.body?.preferences?.mode,
        });
        if (!creditGate.allowed) {
            const creditsShadow = await getConsumerSarahCreditShadowSummary(uid);
            const code = creditGate.code || "CREDITS_EXHAUSTED";
            const error =
                code === "DAILY_CREDIT_SOFT_CAP"
                    ? "Daily credit limit reached for your plan. Try again tomorrow or upgrade for a higher daily allowance."
                    : "Your monthly allowance and top-up credits are used up. Buy a top-up or wait for your plan to renew.";
            return res.status(429).json({
                error,
                code,
                resumeHint: creditGate.resumeHint || "top_up_or_renewal",
                creditsShadow,
                dailySoftCap: creditGate.dailySoftCap,
                dailyCreditsUsed: creditGate.dailyCreditsUsed,
            });
        }

        const sessionId = req.body?.sessionId || null;
        if (sessionId) {
            const owned = await getPersonalSarahSessionForUser(uid, sessionId);
            if (!owned) {
                return res.status(404).json({
                    error: "Conversation not found",
                    code: "SESSION_NOT_FOUND",
                });
            }
        }

        const quota = await reserveConsumerChatTurn(uid);
        dailyChatReserved = true;
        if (!quota.allowed) {
            await releaseConsumerChatTurn(uid);
            dailyChatReserved = false;
            auditLog("personal_sarah_chat_quota", {
                uid,
                usage: quota.usage,
                limit: quota.limit,
                dayKey: quota.dayKey,
            });
            return res.status(429).json({
                error: "Daily Personal Sarah chat limit reached for your plan.",
                code: "CHAT_QUOTA_EXCEEDED",
                usage: quota.usage,
                limit: quota.limit,
                dayKey: quota.dayKey,
            });
        }

        const wrapped = await runWithPersonalSarahTurnUsage(
            {
                turnId,
                uid,
                sessionId: sessionId || null,
                surface: req.body?.preferences?.mode === "work" ? "work" : "chat",
            },
            async () => {
                const enriched = await enrichMessageWithAttachments(req.body?.message, req.body?.attachments);
                if (!enriched.modelContext) {
                    const err = new Error("message or attachment is required");
                    err.status = 400;
                    err.code = "MESSAGE_REQUIRED";
                    throw err;
                }
                return handlePersonalSarahChat(
                    {
                        uid,
                        consumerProfile: req.consumerAuth.profile,
                        preferences: req.body?.preferences || null,
                    },
                    {
                        message: enriched.modelContext,
                        displayMessage: enriched.text,
                        attachments: enriched.attachments,
                        sessionId,
                    }
                );
            }
        );
        turnCollector = wrapped.collector;
        const result = wrapped.result;
        const usageTurnSummary = turnCollector
            ? {
                  turnId,
                  inputTokens: result.metering?.inputTokens ?? turnCollector.inputTokens,
                  outputTokens: result.metering?.outputTokens ?? turnCollector.outputTokens,
                  modelCalls: turnCollector.modelCalls,
                  toolRounds: turnCollector.toolRoundCount ?? turnCollector.toolRounds,
                  searchCalls: turnCollector.searchCalls,
                  searchCallsCacheHit: turnCollector.searchCallsCacheHit,
                  pageExtractions: turnCollector.pageExtractions,
                  researchDepth: turnCollector.researchDepth ?? null,
                  modelTier: result.metering?.modelTier ?? null,
                  modelRouting: result.metering?.modelRouting ?? turnCollector.modelRouting,
                  intelligenceTier: turnCollector.intelligenceTier ?? null,
                  capabilityModule: turnCollector.capabilityModule ?? null,
                  modelCallDetails: turnCollector.modelCallDetails?.length
                      ? turnCollector.modelCallDetails.slice(0, 12)
                      : null,
              }
            : null;
        const creditsShadow = await recordShadowSarahCredits(uid, {
            ...(result.metering || {}),
            surface: result.sessionSurface || "chat",
            sessionId: result.sessionId || sessionId || null,
            messagePreview: userMessage,
            interaction: result.sessionSurface === "work" ? "work_message" : "chat_message",
            turnId,
            usageTurnSummary,
        });
        usageTurnRecord = await completePersonalSarahTurnUsage({
            collector: turnCollector,
            outcome: "success",
            meteringFromOrchestrator: result.metering || null,
            creditsRecorded: creditsShadow,
            dailyChatReserved,
        });
        auditLog("personal_sarah_chat", {
            uid,
            sessionId: result.sessionId,
            mode: result.mode,
            quotaUsage: quota.usage,
            creditsShadow,
            usageTurnId: turnId,
            usageTurnMetrics: usageTurnRecord
                ? {
                      modelCalls: usageTurnRecord.modelCalls,
                      inputTokens: usageTurnRecord.inputTokens,
                      outputTokens: usageTurnRecord.outputTokens,
                      toolRounds: usageTurnRecord.toolRounds,
                      searchCalls: usageTurnRecord.searchCalls,
                      creditsCalculated: usageTurnRecord.creditsCalculated,
                  }
                : null,
        });
        const creditSummary = await getConsumerSarahCreditShadowSummary(uid);
        res.json({
            ...result,
            quota: {
                usage: quota.usage,
                limit: quota.limit,
                enforcementMode: quota.enforcementMode,
            },
            creditsShadow: creditSummary,
            creditsLast: creditsShadow,
            usageTurn: sanitizeTurnUsageForClient(usageTurnRecord),
        });
    } catch (err) {
        if (dailyChatReserved) {
            try {
                await releaseConsumerChatTurn(req.consumerAuth?.uid);
            } catch (releaseErr) {
                console.warn("[api/personal-sarah/chat] release daily turn:", releaseErr?.message || releaseErr);
            }
        }
        try {
            usageTurnRecord = await completePersonalSarahTurnUsage({
                collector: turnCollector,
                outcome: "error",
                errorCode: err.code || "PERSONAL_SARAH_ERROR",
                creditsRecorded: null,
                dailyChatReserved,
            });
            auditLog("personal_sarah_chat_failed", {
                uid: req.consumerAuth?.uid,
                usageTurnId: turnId,
                errorCode: err.code || "PERSONAL_SARAH_ERROR",
                dailyChatReserved,
                usageTurnMetrics: usageTurnRecord
                    ? {
                          modelCalls: usageTurnRecord.modelCalls,
                          searchCalls: usageTurnRecord.searchCalls,
                          creditsRecorded: usageTurnRecord.creditsRecorded,
                      }
                    : null,
            });
        } catch (usageErr) {
            console.warn("[api/personal-sarah/chat] usage finalize:", usageErr?.message || usageErr);
        }
        console.error("[api/personal-sarah/chat]", err.message);
        const status = err.status || 500;
        res.status(status).json({
            error: err.message || "Personal Sarah failed",
            code: err.code || (status === 400 ? "MESSAGE_REQUIRED" : "PERSONAL_SARAH_ERROR"),
            usageTurn: sanitizeTurnUsageForClient(usageTurnRecord),
        });
    }
}

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function handleListPersonalSarahSessions(req, res) {
    try {
        const sessions = await listPersonalSarahSessions(req.consumerAuth.uid);
        res.json({ sessions });
    } catch (err) {
        res.status(500).json({ error: err.message || "Failed to list sessions", code: "SESSION_LIST_ERROR" });
    }
}

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function handleCreatePersonalSarahSession(req, res) {
    try {
        const mode = String(req.body?.mode || "").trim().toLowerCase();
        const title = req.body?.title ? String(req.body.title).trim() : undefined;
        const session = await createPersonalSarahSession(req.consumerAuth.uid, { title, mode: mode || "chat" });
        if (!session) {
            return res.status(500).json({ error: "Could not create session", code: "SESSION_CREATE_ERROR" });
        }
        auditLog("personal_sarah_session_create", { uid: req.consumerAuth.uid, sessionId: session.id });
        res.status(201).json({ session: serializePersonalSarahSessionDetail(session) });
    } catch (err) {
        res.status(500).json({ error: err.message || "Failed to create session", code: "SESSION_CREATE_ERROR" });
    }
}

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function handleArchivePersonalSarahSession(req, res) {
    try {
        const sessionId = String(req.params?.id || "").trim();
        if (!sessionId) {
            return res.status(400).json({ error: "Session id required", code: "SESSION_ID_REQUIRED" });
        }
        const session = await archivePersonalSarahSession(req.consumerAuth.uid, sessionId);
        auditLog("personal_sarah_session_archive", { uid: req.consumerAuth.uid, sessionId });
        res.json({ session });
    } catch (err) {
        res.status(err.status || 500).json({ error: err.message || "Failed to delete session", code: err.code });
    }
}

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function handleGetPersonalSarahSession(req, res) {
    try {
        const sessionId = String(req.params?.id || "").trim();
        if (!sessionId) {
            return res.status(400).json({ error: "Session id required", code: "SESSION_ID_REQUIRED" });
        }
        let session = await getPersonalSarahSessionForUser(req.consumerAuth.uid, sessionId);
        if (!session) {
            return res.status(404).json({
                error: "Conversation not found",
                code: "SESSION_NOT_FOUND",
            });
        }
        session = await maybeKickPersonalSarahWorkRun(session);
        res.json({ session: serializePersonalSarahSessionDetail(session) });
    } catch (err) {
        res.status(500).json({ error: err.message || "Failed to load session", code: "SESSION_LOAD_ERROR" });
    }
}

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function handleGetActivePersonalSarahSession(req, res) {
    try {
        const session = await getLatestPersonalSarahSession(req.consumerAuth.uid);
        if (!session) {
            return res.json({ session: null });
        }
        res.json({
            session: serializePersonalSarahSessionDetail(session),
        });
    } catch (err) {
        res.status(500).json({ error: err.message || "Failed to load session", code: "SESSION_LOAD_ERROR" });
    }
}

/**
 * @param {import('express').Express} app
 */
export async function handleSubmitPersonalSarahWork(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const sessionId = String(req.params?.id || "").trim();
        if (!sessionId) {
            return res.status(400).json({ error: "Session id required", code: "SESSION_ID_REQUIRED" });
        }
        const session = await getPersonalSarahSessionForUser(uid, sessionId);
        if (!session) {
            return res.status(404).json({ error: "Conversation not found", code: "SESSION_NOT_FOUND" });
        }
        if (session.mode !== "work") {
            return res.status(422).json({ error: "Not a Sarah Work session", code: "NOT_WORK_SESSION" });
        }
        if (session.workSubmittedAt) {
            return res.json({ session: serializePersonalSarahSessionDetail(session), alreadySubmitted: true });
        }
        const workBudget = await allocateWorkBudgetForSession(uid, session);
        const creditGate = await assertConsumerSarahCreditsForRequest(uid, { archetype: "WORK-SUBMIT", surface: "work" });
        if (!creditGate.allowed) {
            const creditsShadow = await getConsumerSarahCreditShadowSummary(uid);
            return res.status(403).json({
                error: "Sarah Work is paused — not enough AI credits. Buy a top-up or wait for renewal.",
                code: creditGate.code || "CREDITS_EXHAUSTED",
                resumeHint: creditGate.resumeHint || "top_up_or_renewal",
                creditsShadow,
                workPaused: true,
            });
        }
        const concurrent = await assertWorkConcurrentCapacity(uid, sessionId);
        if (!concurrent.allowed) {
            return res.status(403).json({
                error: concurrent.message || "Too many assignments in progress",
                code: concurrent.code || "WORK_CONCURRENT_CAP",
                active: concurrent.active,
                cap: concurrent.cap,
            });
        }
        const quota = await reserveConsumerWorkTask(uid);
        if (!quota.allowed) {
            return res.status(403).json({
                error: "Sarah Work is not included on your plan, or your task allowance is used up.",
                code: quota.limit <= 0 ? "WORK_NOT_INCLUDED" : "WORK_QUOTA_EXCEEDED",
                usage: quota.usage,
                limit: quota.limit,
                dayKey: quota.dayKey,
            });
        }
        session.workSubmittedAt = new Date().toISOString();
        session.workQuotaDayKey = quota.dayKey;
        session.workBudgetBand = workBudget.band;
        session.workBudgetCapCredits = workBudget.capCredits;
        session.workBudgetEstimateMin = workBudget.estimateRange.min;
        session.workBudgetEstimateMax = workBudget.estimateRange.max;
        session.workCreditsUsedCredits = 0;
        session.workPausedAt = null;
        session.workPauseReason = null;
        session.status = "running";
        syncWorkWorkspace(session);
        const approvalsCreated = ensureWorkApprovalsOnSubmit(session);
        appendWorkActivity(session, { kind: "submit", label: "You submitted this assignment to Sarah" });
        syncWorkWorkspace(session);
        await persistPersonalSarahSession(session);
        if (approvalsCreated.length) void notifyWorkNeedsApproval(session);
        void notifyWorkAssignmentStarted(session);
        auditLog("personal_sarah_work_submit", { uid, sessionId });
        void executePersonalSarahWorkRun(session)
            .then(async (out) => {
                const steps = Array.isArray(out?.meteringSteps) ? out.meteringSteps : out?.metering ? [out.metering] : [];
                for (const stepMeter of steps) {
                    await recordShadowSarahCredits(uid, {
                        ...stepMeter,
                        surface: "work",
                        sessionId,
                        interaction: "work_step",
                        messagePreview: session.title || "Sarah Work",
                    });
                }
                if (steps.length) await persistPersonalSarahSession(session);
            })
            .catch((err) => console.warn("[personalSarahWorkRunner]", sessionId, err?.message || err));
        const creditsShadow = await recordShadowSarahCredits(uid, {
            archetype: "WORK-SUBMIT",
            surface: "work",
            sessionId,
            interaction: "work_submit",
            messagePreview: session.title || "Sarah Work",
        });
        session.workCreditsUsedCredits = Number(creditsShadow?.credits) || 0;
        await persistPersonalSarahSession(session);
        res.json({
            session: serializePersonalSarahSessionDetail(session),
            quota: { usage: quota.usage, limit: quota.limit, dayKey: quota.dayKey, creditsPrimary: quota.creditsPrimary },
            workBudget: {
                band: workBudget.band,
                bandLabel: workBudget.bandLabel,
                capCredits: workBudget.capCredits,
                estimateMin: workBudget.estimateRange.min,
                estimateMax: workBudget.estimateRange.max,
                remainingCredits: workBudget.remainingCredits,
            },
            workRun: "started",
            creditsLast: creditsShadow,
        });
    } catch (err) {
        res.status(500).json({ error: err.message || "Work submit failed", code: "WORK_SUBMIT_ERROR" });
    }
}

/**
 * Cancel a submitted work task before Sarah completes it — restores the daily work quota once.
 * @param {string} uid
 * @param {string} sessionId
 */
export async function cancelPersonalSarahWorkSession(uid, sessionId) {
    if (!uid) {
        const e = new Error("Sign in required");
        e.status = 401;
        e.code = "AUTH_REQUIRED";
        throw e;
    }
    const id = String(sessionId || "").trim();
    if (!id) {
        const e = new Error("Session id required");
        e.status = 400;
        e.code = "SESSION_ID_REQUIRED";
        throw e;
    }
    const session = await getPersonalSarahSessionForUser(uid, id);
    if (!session) {
        const e = new Error("Conversation not found");
        e.status = 404;
        e.code = "SESSION_NOT_FOUND";
        throw e;
    }
    if (session.mode !== "work") {
        const e = new Error("Not a Sarah Work session");
        e.status = 422;
        e.code = "NOT_WORK_SESSION";
        throw e;
    }
    if (session.workCompletedAt) {
        const e = new Error("This task has already completed");
        e.status = 409;
        e.code = "WORK_ALREADY_COMPLETED";
        throw e;
    }
    if (session.workQuotaReleasedAt || session.workCancelledAt) {
        return {
            session: serializePersonalSarahSessionDetail(session),
            quota: await getConsumerWorkTaskUsage(uid),
            alreadyCancelled: true,
        };
    }
    if (!session.workSubmittedAt) {
        return {
            session: serializePersonalSarahSessionDetail(session),
            quota: await getConsumerWorkTaskUsage(uid),
            alreadyCancelled: false,
            noop: true,
        };
    }
    const quota = await releaseConsumerWorkTask(uid, { dayKey: session.workQuotaDayKey || undefined });
    const now = new Date().toISOString();
    session.workCancelledAt = now;
    session.workQuotaReleasedAt = now;
    session.workSubmittedAt = null;
    session.workQuotaDayKey = null;
    appendWorkActivity(session, { kind: "cancel", label: "You cancelled this assignment" });
    syncWorkWorkspace(session);
    await persistPersonalSarahSession(session);
    auditLog("personal_sarah_work_cancel", { uid, sessionId: id });
    return {
        session: serializePersonalSarahSessionDetail(session),
        quota: { usage: quota.usage, limit: quota.limit, dayKey: quota.dayKey, remaining: quota.remaining },
        released: quota.released,
    };
}

export async function handleListPersonalSarahWorkDeliverables(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const sessionId = String(req.params?.id || "").trim();
        const session = await getPersonalSarahSessionForUser(uid, sessionId);
        if (!session) {
            return res.status(404).json({ error: "Conversation not found", code: "SESSION_NOT_FOUND" });
        }
        if (session.mode !== "work") {
            return res.status(422).json({ error: "Not a Sarah Work session", code: "NOT_WORK_SESSION" });
        }
        res.json({
            sessionId: session.id,
            deliverables: buildWorkDeliverables(session),
            files: buildWorkReferenceFiles(session),
        });
    } catch (err) {
        res.status(500).json({ error: err.message || "Deliverables unavailable", code: "WORK_DELIVERABLES_ERROR" });
    }
}

export async function handleGetPersonalSarahWorkDeliverable(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const sessionId = String(req.params?.id || "").trim();
        const deliverableId = String(req.params?.deliverableId || "").trim();
        const session = await getPersonalSarahSessionForUser(uid, sessionId);
        if (!session) {
            return res.status(404).json({ error: "Conversation not found", code: "SESSION_NOT_FOUND" });
        }
        if (session.mode !== "work") {
            return res.status(422).json({ error: "Not a Sarah Work session", code: "NOT_WORK_SESSION" });
        }
        if (deliverableId === "del-primary" && hasPendingLevel2Approval(session)) {
            return res.status(403).json({
                error: "Approve the outbound action before downloading the final deliverable.",
                code: "WORK_APPROVAL_REQUIRED",
            });
        }
        const body = resolveWorkDeliverableBody(session, deliverableId);
        if (!body) {
            return res.status(404).json({ error: "Deliverable not ready", code: "DELIVERABLE_NOT_READY" });
        }
        const meta = buildWorkDeliverables(session).find((d) => d.id === deliverableId) || { id: deliverableId };
        res.json({
            sessionId: session.id,
            deliverable: { ...meta, ...body },
        });
    } catch (err) {
        res.status(500).json({ error: err.message || "Deliverable unavailable", code: "WORK_DELIVERABLE_ERROR" });
    }
}

export async function handlePersonalSarahWorkHome(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const dashboard = await buildPersonalSarahWorkHome(uid);
        res.json({ dashboard });
    } catch (err) {
        res.status(500).json({ error: err.message || "Work home unavailable", code: "WORK_HOME_ERROR" });
    }
}

export function handlePersonalSarahWorkCapabilities(req, res) {
    res.json({ capabilities: listWorkCapabilityCatalog() });
}

export async function handleGetPersonalSarahWorkSettings(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const sessionId = String(req.params?.id || "").trim();
        const session = await getPersonalSarahSessionForUser(uid, sessionId);
        if (!session) return res.status(404).json({ error: "Conversation not found", code: "SESSION_NOT_FOUND" });
        if (session.mode !== "work") return res.status(422).json({ error: "Not a Sarah Work session", code: "NOT_WORK_SESSION" });
        syncWorkWorkspace(session);
        res.json({
            sessionId: session.id,
            settings: session.workWorkspace?.settings || mergeWorkAssignmentSettings(session),
            trust: session.workWorkspace?.trust || null,
        });
    } catch (err) {
        res.status(500).json({ error: err.message || "Work settings unavailable", code: "WORK_SETTINGS_ERROR" });
    }
}

export async function handlePatchPersonalSarahWorkSettings(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const sessionId = String(req.params?.id || "").trim();
        const session = await getPersonalSarahSessionForUser(uid, sessionId);
        if (!session) return res.status(404).json({ error: "Conversation not found", code: "SESSION_NOT_FOUND" });
        if (session.mode !== "work") return res.status(422).json({ error: "Not a Sarah Work session", code: "NOT_WORK_SESSION" });
        const body = req.body && typeof req.body === "object" ? req.body : {};
        if (!session.workWorkspace) session.workWorkspace = {};
        session.workWorkspace.settings = mergeWorkAssignmentSettings(session, body.settings || body);
        syncWorkWorkspace(session);
        await persistPersonalSarahSession(session);
        res.json({
            session: serializePersonalSarahSessionDetail(session),
            settings: session.workWorkspace.settings,
        });
    } catch (err) {
        res.status(500).json({ error: err.message || "Work settings update failed", code: "WORK_SETTINGS_ERROR" });
    }
}

export async function handleGetPersonalSarahWorkUsageRollup(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const rollup = await aggregateSarahWorkForUser(uid);
        res.json({ rollup });
    } catch (err) {
        res.status(500).json({ error: err.message || "Work rollup unavailable", code: "WORK_ROLLUP_ERROR" });
    }
}

export async function handleListPersonalSarahWorkApprovals(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const sessionId = String(req.params?.id || "").trim();
        const session = await getPersonalSarahSessionForUser(uid, sessionId);
        if (!session) {
            return res.status(404).json({ error: "Conversation not found", code: "SESSION_NOT_FOUND" });
        }
        if (session.mode !== "work") {
            return res.status(422).json({ error: "Not a Sarah Work session", code: "NOT_WORK_SESSION" });
        }
        res.json({ sessionId, approvals: listWorkApprovals(session) });
    } catch (err) {
        res.status(500).json({ error: err.message || "Approvals unavailable", code: "WORK_APPROVALS_ERROR" });
    }
}

export async function handleResolvePersonalSarahWorkApproval(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const sessionId = String(req.params?.id || "").trim();
        const approvalId = String(req.params?.approvalId || "").trim();
        const decision = String(req.body?.decision || "").toLowerCase();
        if (!["approved", "rejected"].includes(decision)) {
            return res.status(422).json({ error: "decision must be approved or rejected", code: "DECISION_INVALID" });
        }
        const session = await getPersonalSarahSessionForUser(uid, sessionId);
        if (!session) {
            return res.status(404).json({ error: "Conversation not found", code: "SESSION_NOT_FOUND" });
        }
        if (session.mode !== "work") {
            return res.status(422).json({ error: "Not a Sarah Work session", code: "NOT_WORK_SESSION" });
        }
        const result = resolveWorkApproval(session, approvalId, { decision, note: req.body?.note });
        if (!result.ok) {
            const status = result.code === "APPROVAL_NOT_FOUND" ? 404 : 409;
            return res.status(status).json({ error: "Could not resolve approval", code: result.code });
        }
        const wasL3Pause =
            session.workPausedAt &&
            session.workPauseReason?.includes("Level 3") &&
            decision === "approved" &&
            !hasBlockingLevel3Approval(session);
        if (wasL3Pause) {
            session.workPausedAt = null;
            session.workPauseReason = null;
            session.status = "running";
        }
        await persistPersonalSarahSession(session);
        if (wasL3Pause) {
            void executePersonalSarahWorkRun(session).catch((err) =>
                console.warn("[personalSarahWorkRunner] resume after L3", sessionId, err?.message || err)
            );
        }
        auditLog("personal_sarah_work_approval", { uid, sessionId, approvalId, decision });
        res.json({
            session: serializePersonalSarahSessionDetail(session),
            approval: result.approval,
            resumed: Boolean(wasL3Pause),
        });
    } catch (err) {
        res.status(500).json({ error: err.message || "Approval resolve failed", code: "WORK_APPROVAL_RESOLVE_ERROR" });
    }
}

export async function handleGetPersonalSarahWorkReport(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const sessionId = String(req.params?.id || "").trim();
        const session = await getPersonalSarahSessionForUser(uid, sessionId);
        if (!session) {
            return res.status(404).json({ error: "Conversation not found", code: "SESSION_NOT_FOUND" });
        }
        if (session.mode !== "work") {
            return res.status(422).json({ error: "Not a Sarah Work session", code: "NOT_WORK_SESSION" });
        }
        if (!session.workReport) {
            return res.status(404).json({ error: "Report not ready yet", code: "WORK_REPORT_PENDING" });
        }
        res.json({
            sessionId: session.id,
            report: session.workReport,
            workCompletedAt: session.workCompletedAt || null,
        });
    } catch (err) {
        res.status(500).json({ error: err.message || "Report unavailable", code: "WORK_REPORT_ERROR" });
    }
}

export async function handleCancelPersonalSarahWork(req, res) {
    try {
        const data = await cancelPersonalSarahWorkSession(req.consumerAuth.uid, req.params?.id);
        res.json(data);
    } catch (err) {
        const status = err.status || 500;
        res.status(status).json({ error: err.message || "Work cancel failed", code: err.code || "WORK_CANCEL_ERROR" });
    }
}

export async function handleCreatePersonalSarahReminder(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const profile = req.consumerAuth.profile || {};
        const timeZone = profile.timeZone || profile.timezone || "Africa/Johannesburg";
        const task = await createPersonalReminderFromApi(uid, { ...(req.body || {}), timeZone });
        try {
            const { schedulePersonalTaskReminderNotifications } = await import(
                "../sarah/personal/personalSarahTaskReminders.js"
            );
            await schedulePersonalTaskReminderNotifications(uid, task);
        } catch (err) {
            console.warn("[api/personal-sarah/reminders]", err?.message || err);
        }
        res.status(201).json({ reminder: task });
    } catch (err) {
        const status = err.status || 500;
        res.status(status).json({ error: err.message || "Could not create reminder", code: err.code || "REMINDER_ERROR" });
    }
}

export async function handleListPersonalSarahReminders(req, res) {
    try {
        const reminders = await listPersonalReminders(req.consumerAuth.uid, { limit: req.query.limit });
        res.json({ reminders });
    } catch (err) {
        res.status(500).json({ error: err.message || "Could not list reminders", code: "REMINDER_LIST_ERROR" });
    }
}

export async function handleCreatePersonalSarahTask(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const profile = req.consumerAuth.profile || {};
        const timeZone = profile.timeZone || profile.timezone || "Africa/Johannesburg";
        const body = { ...(req.body || {}), timeZone };
        if (body.taskKind === "reminder" && body.dueAt) {
            let dueAt = body.dueAt;
            try {
                const { resolveReminderDueAt } = await import("../sarah/personal/personalSarahTools.js");
                dueAt = resolveReminderDueAt(body.dueAt, {
                    userMessage: body.notes || body.dueAt,
                    title: body.title,
                    timeZone,
                });
            } catch {
                /* keep raw */
            }
            body.dueAt = dueAt;
            body.status = body.status || "scheduled";
        }
        let task = await createPersonalSarahTask(uid, body);
        try {
            const { applyTaskIntelligence } = await import("../sarah/personal/personalSarahTaskIntelligence.js");
            task = await applyTaskIntelligence(uid, task);
        } catch (err) {
            console.warn("[api/personal-sarah/tasks]", "intelligence", err?.message || err);
        }
        const assignToSarah = body.assignToSarah !== false;
        let assigned = null;
        if (assignToSarah) {
            try {
                const { assignPersonalSarahTask } = await import("../sarah/personal/personalSarahTaskOrchestrator.js");
                assigned = await assignPersonalSarahTask(uid, task.id);
            } catch (err) {
                console.warn("[api/personal-sarah/tasks]", "assign", err?.message || err);
            }
        }
        if (task.taskKind === "reminder" || task.type === "reminder" || (task.reminderSchedule || []).length) {
            try {
                const { schedulePersonalTaskReminderNotifications } = await import(
                    "../sarah/personal/personalSarahTaskReminders.js"
                );
                await schedulePersonalTaskReminderNotifications(uid, task);
            } catch (err) {
                console.warn("[api/personal-sarah/tasks]", err?.message || err);
            }
        }
        res.status(201).json({
            task: assigned?.task || task,
            session: assigned?.session ? { id: assigned.session.id, messages: assigned.session.messages } : null,
        });
    } catch (err) {
        const status = err.status || 500;
        res.status(status).json({ error: err.message || "Could not create task", code: err.code || "TASK_CREATE_ERROR" });
    }
}

export async function handleAssignPersonalSarahTask(req, res) {
    try {
        const { assignPersonalSarahTask } = await import("../sarah/personal/personalSarahTaskOrchestrator.js");
        const data = await assignPersonalSarahTask(req.consumerAuth.uid, req.params?.id);
        res.json({
            task: data.task,
            session: data.session
                ? {
                      id: data.session.id,
                      messages: data.session.messages,
                      title: data.session.title,
                  }
                : null,
        });
    } catch (err) {
        const status = err.status || 500;
        res.status(status).json({ error: err.message || "Assign failed", code: err.code || "TASK_ASSIGN_ERROR" });
    }
}

export async function handlePersonalSarahTaskWorkspace(req, res) {
    try {
        const { getPersonalSarahTaskWorkspace } = await import("../sarah/personal/personalSarahTaskOrchestrator.js");
        const data = await getPersonalSarahTaskWorkspace(req.consumerAuth.uid, req.params?.id);
        if (!data) return res.status(404).json({ error: "Task not found", code: "TASK_NOT_FOUND" });
        res.json({
            task: data.task,
            session: data.session
                ? {
                      id: data.session.id,
                      title: data.session.title,
                      messages: data.session.messages || [],
                  }
                : null,
            networkMatch: data.networkMatch || null,
            knowledge: data.knowledge || null,
        });
    } catch (err) {
        res.status(500).json({ error: err.message || "Workspace load failed", code: "TASK_WORKSPACE_ERROR" });
    }
}

export async function handleGetTaskPersonalisation(req, res) {
    try {
        const { getTaskPersonalisation } = await import("../sarah/personal/personalSarahTaskPersonalisation.js");
        const data = await getTaskPersonalisation(req.consumerAuth.uid);
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: err.message || "Personalisation load failed", code: "TASK_PERSONALISATION_ERROR" });
    }
}

export async function handleSaveTaskTemplate(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const task = await getPersonalSarahTask(uid, req.params?.id);
        if (!task) return res.status(404).json({ error: "Task not found", code: "TASK_NOT_FOUND" });
        const { saveTaskAsTemplate } = await import("../sarah/personal/personalSarahTaskPersonalisation.js");
        const template = await saveTaskAsTemplate(uid, task, { name: req.body?.name });
        res.status(201).json({ template });
    } catch (err) {
        const status = err.status || 500;
        res.status(status).json({ error: err.message || "Save template failed", code: err.code || "TEMPLATE_SAVE_ERROR" });
    }
}

export async function handleCreateTaskFromTemplate(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const templateId = String(req.body?.templateId || "").trim();
        if (!templateId) return res.status(400).json({ error: "templateId required", code: "TEMPLATE_ID_REQUIRED" });
        const { createTaskFromTemplate } = await import("../sarah/personal/personalSarahTaskPersonalisation.js");
        let task = await createTaskFromTemplate(uid, templateId, {
            dueAt: req.body?.dueAt || null,
            assignToSarah: req.body?.assignToSarah !== false,
        });
        try {
            const { applyTaskIntelligence } = await import("../sarah/personal/personalSarahTaskIntelligence.js");
            task = await applyTaskIntelligence(uid, task);
        } catch {
            /* ignore */
        }
        if (req.body?.assignToSarah !== false) {
            try {
                const { assignPersonalSarahTask } = await import("../sarah/personal/personalSarahTaskOrchestrator.js");
                const assigned = await assignPersonalSarahTask(uid, task.id);
                task = assigned.task;
            } catch (err) {
                console.warn("[api/personal-sarah/tasks/from-template]", err?.message || err);
            }
        }
        res.status(201).json({ task });
    } catch (err) {
        const status = err.status || 500;
        res.status(status).json({ error: err.message || "Create from template failed", code: err.code || "TEMPLATE_CREATE_ERROR" });
    }
}

export async function handleCreateTaskFromRoutine(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const taskType = String(req.body?.taskType || "").trim();
        if (!taskType) return res.status(400).json({ error: "taskType required", code: "ROUTINE_TYPE_REQUIRED" });
        const { createTaskFromRoutine } = await import("../sarah/personal/personalSarahTaskPersonalisation.js");
        let task = await createTaskFromRoutine(uid, taskType, {
            dueAt: req.body?.dueAt || null,
            categoryId: req.body?.categoryId,
            taskKind: req.body?.taskKind,
            assignToSarah: req.body?.assignToSarah !== false,
        });
        try {
            const { applyTaskIntelligence } = await import("../sarah/personal/personalSarahTaskIntelligence.js");
            task = await applyTaskIntelligence(uid, task);
        } catch {
            /* ignore */
        }
        if (req.body?.assignToSarah !== false) {
            const { assignPersonalSarahTask } = await import("../sarah/personal/personalSarahTaskOrchestrator.js");
            const assigned = await assignPersonalSarahTask(uid, task.id);
            task = assigned.task;
        }
        res.status(201).json({ task });
    } catch (err) {
        const status = err.status || 500;
        res.status(status).json({ error: err.message || "Routine create failed", code: err.code || "ROUTINE_CREATE_ERROR" });
    }
}

export async function handleRegeneratePersonalSarahTaskIntelligence(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const task = await getPersonalSarahTask(uid, req.params?.id);
        if (!task) return res.status(404).json({ error: "Task not found", code: "TASK_NOT_FOUND" });
        const { applyTaskIntelligence } = await import("../sarah/personal/personalSarahTaskIntelligence.js");
        const updated = await applyTaskIntelligence(uid, task);
        res.json({ task: updated });
    } catch (err) {
        res.status(500).json({ error: err.message || "Intelligence refresh failed", code: "TASK_INTEL_ERROR" });
    }
}

export async function handlePersonalSarahTaskNetworkSearch(req, res) {
    try {
        const q = String(req.query?.q || "").trim();
        if (q.length < 2) return res.json({ matches: [], query: q, total: 0 });
        const { matchOrganisationOnNetwork } = await import("../sarah/personal/personalSarahTaskNetworkMatch.js");
        const data = await matchOrganisationOnNetwork(q, { limit: 8 });
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: err.message || "Network search failed", code: "TASK_NETWORK_SEARCH_ERROR" });
    }
}

export async function handlePersonalSarahTaskChat(req, res) {
    try {
        const message = String(req.body?.message || "").trim();
        if (!message) return res.status(400).json({ error: "Message required", code: "MESSAGE_REQUIRED" });
        const { handlePersonalSarahTaskMessage } = await import("../sarah/personal/personalSarahTaskOrchestrator.js");
        const data = await handlePersonalSarahTaskMessage(req.consumerAuth.uid, req.params?.id, message, {
            uid: req.consumerAuth.uid,
            consumerProfile: req.consumerAuth.profile || {},
        });
        res.json({
            task: data.task,
            reply: data.reply,
            session: data.session
                ? {
                      id: data.session.id,
                      messages: data.session.messages || [],
                  }
                : null,
        });
    } catch (err) {
        const status = err.status || 500;
        res.status(status).json({ error: err.message || "Task chat failed", code: err.code || "TASK_CHAT_ERROR" });
    }
}

export async function handleListPersonalSarahTasks(req, res) {
    try {
        const tasks = await listPersonalSarahTasks(req.consumerAuth.uid, {
            limit: req.query.limit,
            status: req.query.status,
        });
        res.json({ tasks });
    } catch (err) {
        res.status(500).json({ error: err.message || "Could not list tasks", code: "TASK_LIST_ERROR" });
    }
}

export async function handleGetPersonalSarahTask(req, res) {
    try {
        const task = await getPersonalSarahTask(req.consumerAuth.uid, req.params?.id);
        if (!task) return res.status(404).json({ error: "Task not found", code: "TASK_NOT_FOUND" });
        res.json({ task });
    } catch (err) {
        res.status(500).json({ error: err.message || "Could not load task", code: "TASK_GET_ERROR" });
    }
}

export async function handlePatchPersonalSarahTask(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const patch = req.body || {};
        const task = await updatePersonalSarahTask(uid, req.params?.id, patch);
        try {
            const { notifyPersonalSarahTaskUpdate } = await import("../sarah/personal/personalSarahTaskOrchestrator.js");
            const id = req.params?.id;
            if (patch.lifecycleState === "completed" || patch.status === "completed") {
                void notifyPersonalSarahTaskUpdate(uid, id, "You marked this task complete.", "Task completed");
            } else if (patch.lifecycleState === "cancelled" || patch.status === "cancelled") {
                void notifyPersonalSarahTaskUpdate(uid, id, "This task was cancelled.", "Task cancelled");
            }
        } catch {
            /* ignore */
        }
        try {
            const { recordTaskLearning } = await import("../sarah/personal/personalSarahTaskPersonalisation.js");
            if (patch.lifecycleState === "completed" || patch.status === "completed") {
                void recordTaskLearning(uid, task);
            }
        } catch {
            /* ignore */
        }
        if (
            patch.dueAt !== undefined ||
            patch.reminderSchedule !== undefined ||
            patch.status === "open" ||
            patch.status === "scheduled"
        ) {
            try {
                const { schedulePersonalTaskReminderNotifications } = await import(
                    "../sarah/personal/personalSarahTaskReminders.js"
                );
                await schedulePersonalTaskReminderNotifications(uid, task);
            } catch (err) {
                console.warn("[api/personal-sarah/tasks/patch]", err?.message || err);
            }
        }
        res.json({ task });
    } catch (err) {
        const status = err.status || 500;
        res.status(status).json({ error: err.message || "Could not update task", code: err.code || "TASK_UPDATE_ERROR" });
    }
}

export async function handleDuePersonalSarahReminders(req, res) {
    try {
        const result = await deliverDuePersonalReminders(req.consumerAuth.uid);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message || "Reminder delivery failed", code: "REMINDER_DUE_ERROR" });
    }
}

export async function handleGeofencePersonalSarahReminders(req, res) {
    try {
        const lat = Number(req.body?.lat);
        const lng = Number(req.body?.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
            return res.status(422).json({ error: "lat and lng required", code: "GEO_INVALID" });
        }
        const result = await deliverGeofenceReminders(req.consumerAuth.uid, { lat, lng });
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message || "Geo reminder check failed", code: "REMINDER_GEO_ERROR" });
    }
}

export async function handlePersonalSarahWorkEstimate(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const sessionId = String(req.params?.id || "").trim();
        if (!sessionId) {
            return res.status(400).json({ error: "Session id required", code: "SESSION_ID_REQUIRED" });
        }
        const session = await getPersonalSarahSessionForUser(uid, sessionId);
        if (!session) {
            return res.status(404).json({ error: "Conversation not found", code: "SESSION_NOT_FOUND" });
        }
        if (session.mode !== "work") {
            return res.status(422).json({ error: "Not a Sarah Work session", code: "NOT_WORK_SESSION" });
        }
        const plan = await allocateWorkBudgetForSession(uid, session);
        res.json({ workBudget: plan });
    } catch (err) {
        res.status(500).json({ error: err.message || "Estimate failed", code: "WORK_ESTIMATE_ERROR" });
    }
}

export async function handlePersonalSarahQuota(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const entitlements = await getConsumerEntitlements(uid);
        const work = await getConsumerWorkTaskUsage(uid);
        const creditsShadow = await getConsumerSarahCreditShadowSummary(uid);
        const { resolvePersonalSarahModelPolicy } = await import("../sarah/personal/personalSarahModelPolicy.js");
        const intelligence = resolvePersonalSarahModelPolicy({ entitlements });
        res.json({
            intelligence: {
                modelTier: intelligence.tier,
                premiumModels: Boolean(entitlements?.sarahLimits?.premiumModels),
                maxCompletionTokens: intelligence.maxCompletionTokens,
                voice: getPersonalSarahVoiceConfig(),
            },
            chatLimit: Number(entitlements?.sarahLimits?.dailyChats ?? 0),
            workTasksPerDay: work.limit,
            workTasksUsed: work.usage,
            workTasksRemaining: work.remaining,
            dayKey: work.dayKey,
            periodScoped: Boolean(work.periodScoped),
            periodEnd: work.periodEnd || null,
            creditsShadow,
            monthlyAllowanceCredits: creditsShadow.monthlyAllowanceCredits,
            monthlyUsedCredits: creditsShadow.monthlyUsedCredits,
            monthlyRemainingCredits: creditsShadow.monthlyRemainingCredits,
            topUpBalanceCredits: creditsShadow.topUpBalanceCredits,
            usagePercent: creditsShadow.usagePercent,
            meteringMode: creditsShadow.meteringMode,
            enforcementMode: creditsShadow.enforcementMode,
            periodKey: creditsShadow.periodKey,
            periodStart: creditsShadow.periodStart,
            periodEnd: creditsShadow.periodEnd,
            renewalDate: creditsShadow.renewalDate,
            recentUsage: creditsShadow.recentUsage,
            dailyCreditSoftCap: creditsShadow.dailyCreditSoftCap,
            usageAlert: creditsShadow.usageAlert,
            creditsBlocked: creditsShadow.creditsBlocked,
            availableCredits: creditsShadow.availableCredits,
        });
    } catch (err) {
        res.status(500).json({ error: err.message || "Quota unavailable", code: "QUOTA_ERROR" });
    }
}

function usageEventsToCsv(exportPayload) {
    const header = [
        "at",
        "credits",
        "archetype",
        "surface",
        "interaction",
        "sessionId",
        "messagePreview",
        "debitSource",
    ];
    const lines = [header.join(",")];
    for (const ev of exportPayload.events || []) {
        lines.push(
            header
                .map((k) => {
                    const v = String(ev[k] ?? "");
                    return v.includes(",") || v.includes('"') || v.includes("\n")
                        ? `"${v.replace(/"/g, '""')}"`
                        : v;
                })
                .join(",")
        );
    }
    return `${lines.join("\n")}\n`;
}

export async function handleGetPersonalSarahUsageTurn(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const turnId = String(req.params?.turnId || "").trim();
        if (!turnId) {
            return res.status(400).json({ error: "turnId required", code: "TURN_ID_REQUIRED" });
        }
        const { getPersonalSarahTurnUsage } = await import("../sarah/personal/personalSarahTurnUsageStore.js");
        const { sanitizeTurnUsageForClient } = await import("../sarah/personal/personalSarahTurnUsage.js");
        const row = await getPersonalSarahTurnUsage(uid, turnId);
        if (!row) {
            return res.status(404).json({ error: "Usage turn not found", code: "USAGE_TURN_NOT_FOUND" });
        }
        res.json({ usageTurn: sanitizeTurnUsageForClient(row) });
    } catch (err) {
        res.status(500).json({ error: err.message || "Usage turn unavailable", code: "USAGE_TURN_ERROR" });
    }
}

export async function handlePersonalSarahUsageExport(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const payload = await getConsumerSarahCreditUsageExport(uid);
        const format = String(req.query.format || "json").toLowerCase();
        if (format === "csv") {
            const stamp = (payload.periodKey || "period").replace(/[^\w-]/g, "_");
            res.setHeader("content-type", "text/csv; charset=utf-8");
            res.setHeader("content-disposition", `attachment; filename="sarah-usage-${stamp}.csv"`);
            return res.send(usageEventsToCsv(payload));
        }
        res.json(payload);
    } catch (err) {
        res.status(500).json({ error: err.message || "Usage export failed", code: "USAGE_EXPORT_ERROR" });
    }
}

export async function handleListPersonalActivity(req, res) {
    try {
        const { listPersonalActivityEvents } = await import("../sarah/ste/personalSarahActivityService.js");
        const events = await listPersonalActivityEvents(req.consumerAuth.uid, {
            limit: req.query.limit,
            since: req.query.since,
            source: req.query.source,
            query: req.query.q || req.query.query,
        });
        res.json({ events });
    } catch (err) {
        res.status(500).json({ error: err.message || "Activity list failed", code: "ACTIVITY_LIST_ERROR" });
    }
}

export async function handleListExecutionCapabilities(req, res) {
    try {
        const { listCapabilities } = await import("../sarah/ste/capabilityRegistry.js");
        res.json({ capabilities: listCapabilities() });
    } catch (err) {
        res.status(500).json({ error: err.message || "Capabilities list failed", code: "CAPABILITIES_ERROR" });
    }
}

export function handlePersonalSarahVoiceConfig(_req, res) {
    res.json({ voice: getPersonalSarahVoiceConfig() });
}

export async function handlePersonalSarahVoiceTranscribe(req, res) {
    try {
        const file = req.file;
        if (!file?.buffer?.length) {
            return res.status(400).json({ error: "audio file required", code: "AUDIO_REQUIRED" });
        }
        const result = await transcribePersonalSarahAudio(file.buffer, {
            mimeType: file.mimetype,
            filename: file.originalname || "voice.webm",
        });
        res.json(result);
    } catch (err) {
        res.status(err.status || 500).json({
            error: err.message || "Transcription failed",
            code: err.code || "TRANSCRIBE_ERROR",
        });
    }
}

export async function handlePersonalSarahVoiceSpeak(req, res) {
    try {
        const text = req.body?.text;
        const uid = req.consumerAuth?.uid || null;
        const result = await synthesizePersonalSarahSpeech(text, { voice: req.body?.voice, uid });
        res.json(result);
    } catch (err) {
        res.status(err.status || 500).json({
            error: err.message || "Speech synthesis failed",
            code: err.code || "TTS_ERROR",
        });
    }
}

export function handlePersonalSarahPronunciationLexicon(_req, res) {
    res.json({ lexicon: getPersonalSarahPronunciationLexicon() });
}

export function handlePersonalSarahReferenceAudio(_req, res) {
    res.json(getPersonalSarahReferenceAudioCatalog());
}

export async function handleGetPersonalSarahPronunciationPrefs(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const prefs = await getPronunciationPreferences(uid);
        res.json({ vox: prefs });
    } catch (err) {
        res.status(err.status || 500).json({ error: err.message || "Failed", code: err.code || "VOX_PREFS_ERROR" });
    }
}

export async function handlePatchPersonalSarahPronunciationPrefs(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const prefs = await patchPronunciationSettings(uid, {
            pronunciationEnabled: req.body?.pronunciationEnabled,
        });
        res.json({ vox: prefs });
    } catch (err) {
        res.status(err.status || 500).json({ error: err.message || "Failed", code: err.code || "VOX_PREFS_ERROR" });
    }
}

export async function handlePutPersonalSarahPronunciationOverride(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const prefs = await upsertPronunciationOverride(uid, {
            word: req.body?.word,
            speakForm: req.body?.speakForm,
        });
        res.json({ vox: prefs });
    } catch (err) {
        res.status(err.status || 500).json({ error: err.message || "Failed", code: err.code || "VOX_OVERRIDE_ERROR" });
    }
}

export async function handleDeletePersonalSarahPronunciationOverride(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const word = req.query?.word || req.body?.word;
        const prefs = await deletePronunciationOverride(uid, word);
        res.json({ vox: prefs });
    } catch (err) {
        res.status(err.status || 500).json({ error: err.message || "Failed", code: err.code || "VOX_OVERRIDE_ERROR" });
    }
}

export async function handlePersonalSarahPronunciationPreview(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const text = String(req.body?.text || "");
        const prefs = await getPronunciationPreferences(uid);
        const prepared = prepareSarahSpeechText(text, {
            userOverrides: prefs.pronunciationOverrides,
            enabled: prefs.pronunciationEnabled,
        });
        res.json({ prepared });
    } catch (err) {
        res.status(err.status || 500).json({ error: err.message || "Failed", code: err.code || "VOX_PREVIEW_ERROR" });
    }
}

/** PSI-07 / VOX Sarah Voice — kept in one mount so deploy drift is caught by verify:personal-sarah-voice-routes */
export const PERSONAL_SARAH_VOICE_ROUTE_SPECS = [
    { method: "GET", path: "/api/personal-sarah/voice/config" },
    { method: "POST", path: "/api/personal-sarah/voice/transcribe" },
    { method: "POST", path: "/api/personal-sarah/voice/speak" },
    { method: "GET", path: "/api/personal-sarah/voice/pronunciation/lexicon" },
    { method: "GET", path: "/api/personal-sarah/voice/pronunciation/reference-audio" },
    { method: "GET", path: "/api/personal-sarah/voice/pronunciation/preferences" },
    { method: "PATCH", path: "/api/personal-sarah/voice/pronunciation/preferences" },
    { method: "PUT", path: "/api/personal-sarah/voice/pronunciation/override" },
    { method: "DELETE", path: "/api/personal-sarah/voice/pronunciation/override" },
    { method: "POST", path: "/api/personal-sarah/voice/pronunciation/preview" },
];

export function mountPersonalSarahVoiceRoutes(app) {
    app.get("/api/personal-sarah/voice/config", requireConsumerScope(), handlePersonalSarahVoiceConfig);
    app.post(
        "/api/personal-sarah/voice/transcribe",
        personalSarahRateLimit,
        requireConsumerScope(),
        personalSarahVoiceUpload.single("audio"),
        handlePersonalSarahVoiceTranscribe
    );
    app.post(
        "/api/personal-sarah/voice/speak",
        personalSarahRateLimit,
        requireConsumerScope(),
        handlePersonalSarahVoiceSpeak
    );
    app.get("/api/personal-sarah/voice/pronunciation/lexicon", requireConsumerScope(), handlePersonalSarahPronunciationLexicon);
    app.get(
        "/api/personal-sarah/voice/pronunciation/reference-audio",
        requireConsumerScope(),
        handlePersonalSarahReferenceAudio
    );
    app.get(
        "/api/personal-sarah/voice/pronunciation/preferences",
        requireConsumerScope(),
        handleGetPersonalSarahPronunciationPrefs
    );
    app.patch(
        "/api/personal-sarah/voice/pronunciation/preferences",
        requireConsumerScope(),
        handlePatchPersonalSarahPronunciationPrefs
    );
    app.put(
        "/api/personal-sarah/voice/pronunciation/override",
        requireConsumerScope(),
        handlePutPersonalSarahPronunciationOverride
    );
    app.delete(
        "/api/personal-sarah/voice/pronunciation/override",
        requireConsumerScope(),
        handleDeletePersonalSarahPronunciationOverride
    );
    app.post(
        "/api/personal-sarah/voice/pronunciation/preview",
        personalSarahRateLimit,
        requireConsumerScope(),
        handlePersonalSarahPronunciationPreview
    );
}

export function mountPersonalSarahRoutes(app) {
    mountPersonalSarahVoiceRoutes(app);

    app.post("/api/personal-sarah/chat", personalSarahRateLimit, requireConsumerScope(), handlePersonalSarahChatRequest);

    app.get("/api/personal-sarah/learning/profile", requireConsumerScope(), handleGetLearnerProfile);
    app.put("/api/personal-sarah/learning/profile", requireConsumerScope(), handlePutLearnerProfile);
    app.get("/api/personal-sarah/learning/sessions", requireConsumerScope(), handleListLearningSessions);
    app.post("/api/personal-sarah/learning/sessions", requireConsumerScope(), handleCreateLearningSession);
    app.get("/api/personal-sarah/learning/sessions/:id", requireConsumerScope(), handleGetLearningSession);
    app.post("/api/personal-sarah/learning/sessions/:id/chat", personalSarahRateLimit, requireConsumerScope(), handleLearningSessionChat);
    app.post("/api/personal-sarah/learning/sessions/:id/attempts", requireConsumerScope(), handleSubmitLearningAttempt);
    app.post("/api/personal-sarah/learning/attempts", requireConsumerScope(), handleSubmitLearningAttempt);
    app.get("/api/personal-sarah/learning/progress", requireConsumerScope(), handleLearningProgress);

    app.get("/api/personal-sarah/deliverables", requireConsumerScope(), handleListPersonalSarahDocumentDeliverables);

    app.get("/api/personal-sarah/deliverables/:id", requireConsumerScope(), handleGetPersonalSarahDocumentDeliverable);

    app.get(
        "/api/personal-sarah/deliverables/:id/content",
        requireConsumerScope(),
        handleGetPersonalSarahDocumentDeliverableContent
    );
    app.get(
        "/api/personal-sarah/deliverables/:id/word",
        requireConsumerScope(),
        handleGetPersonalSarahDocumentDeliverableWord
    );

    app.get("/api/personal-sarah/quota", requireConsumerScope(), handlePersonalSarahQuota);

    app.get("/api/personal-sarah/usage/export", requireConsumerScope(), handlePersonalSarahUsageExport);
    app.get("/api/personal-sarah/usage/turns/:turnId", requireConsumerScope(), handleGetPersonalSarahUsageTurn);

    app.post("/api/personal-sarah/reminders", requireConsumerScope(), handleCreatePersonalSarahReminder);
    app.get("/api/personal-sarah/reminders", requireConsumerScope(), handleListPersonalSarahReminders);

    app.post("/api/personal-sarah/tasks", requireConsumerScope(), handleCreatePersonalSarahTask);
    app.get("/api/personal-sarah/tasks", requireConsumerScope(), handleListPersonalSarahTasks);

    app.get("/api/personal-sarah/activity", requireConsumerScope(), handleListPersonalActivity);

    app.get("/api/personal-sarah/execution/capabilities", requireConsumerScope(), handleListExecutionCapabilities);
    app.get("/api/personal-sarah/tasks/network-search", requireConsumerScope(), handlePersonalSarahTaskNetworkSearch);
    app.get("/api/personal-sarah/tasks/personalisation", requireConsumerScope(), handleGetTaskPersonalisation);
    app.post("/api/personal-sarah/tasks/from-template", requireConsumerScope(), handleCreateTaskFromTemplate);
    app.post("/api/personal-sarah/tasks/from-routine", requireConsumerScope(), handleCreateTaskFromRoutine);
    app.post("/api/personal-sarah/tasks/:id/save-template", requireConsumerScope(), handleSaveTaskTemplate);
    app.post("/api/personal-sarah/tasks/:id/intelligence", requireConsumerScope(), handleRegeneratePersonalSarahTaskIntelligence);
    app.get("/api/personal-sarah/tasks/:id", requireConsumerScope(), handleGetPersonalSarahTask);
    app.patch("/api/personal-sarah/tasks/:id", requireConsumerScope(), handlePatchPersonalSarahTask);
    app.post("/api/personal-sarah/tasks/:id/assign", requireConsumerScope(), handleAssignPersonalSarahTask);
    app.get("/api/personal-sarah/tasks/:id/workspace", requireConsumerScope(), handlePersonalSarahTaskWorkspace);
    app.post("/api/personal-sarah/tasks/:id/chat", requireConsumerScope(), handlePersonalSarahTaskChat);
    app.get("/api/personal-sarah/reminders/due", requireConsumerScope(), handleDuePersonalSarahReminders);

    app.post("/api/personal-sarah/reminders/geo-check", requireConsumerScope(), handleGeofencePersonalSarahReminders);

    app.get("/api/personal-sarah/sessions", requireConsumerScope(), handleListPersonalSarahSessions);

    app.post("/api/personal-sarah/sessions", requireConsumerScope(), handleCreatePersonalSarahSession);

    app.get("/api/personal-sarah/work/home", requireConsumerScope(), handlePersonalSarahWorkHome);

    app.get("/api/personal-sarah/work/capabilities", requireConsumerScope(), handlePersonalSarahWorkCapabilities);

    app.get("/api/personal-sarah/work/usage-rollup", requireConsumerScope(), handleGetPersonalSarahWorkUsageRollup);

    app.get("/api/personal-sarah/sessions/:id/work/settings", requireConsumerScope(), handleGetPersonalSarahWorkSettings);

    app.patch("/api/personal-sarah/sessions/:id/work/settings", requireConsumerScope(), handlePatchPersonalSarahWorkSettings);

    app.get("/api/personal-sarah/sessions/:id/work/estimate", requireConsumerScope(), handlePersonalSarahWorkEstimate);

    app.post("/api/personal-sarah/sessions/:id/work/submit", requireConsumerScope(), handleSubmitPersonalSarahWork);

    app.post("/api/personal-sarah/sessions/:id/work/cancel", requireConsumerScope(), handleCancelPersonalSarahWork);

    app.get("/api/personal-sarah/sessions/:id/work/report", requireConsumerScope(), handleGetPersonalSarahWorkReport);

    app.get("/api/personal-sarah/sessions/:id/work/deliverables", requireConsumerScope(), handleListPersonalSarahWorkDeliverables);

    app.get(
        "/api/personal-sarah/sessions/:id/work/deliverables/:deliverableId",
        requireConsumerScope(),
        handleGetPersonalSarahWorkDeliverable
    );

    app.get("/api/personal-sarah/sessions/:id/work/approvals", requireConsumerScope(), handleListPersonalSarahWorkApprovals);

    app.post(
        "/api/personal-sarah/sessions/:id/work/approvals/:approvalId/resolve",
        requireConsumerScope(),
        handleResolvePersonalSarahWorkApproval
    );

    app.get("/api/personal-sarah/sessions/active", requireConsumerScope(), handleGetActivePersonalSarahSession);

    app.get("/api/personal-sarah/sessions/:id", requireConsumerScope(), handleGetPersonalSarahSession);

    app.delete("/api/personal-sarah/sessions/:id", requireConsumerScope(), handleArchivePersonalSarahSession);

    app.get("/api/personal-sarah/news/ads", async (_req, res) => {
        try {
            const ads = await listPublishedSarahNewsAds();
            res.json({ ok: true, ads });
        } catch (err) {
            res.status(500).json({ ok: false, error: { message: err.message } });
        }
    });

    app.get("/api/personal-sarah/news/profile", requireConsumerScope(), async (req, res) => {
        try {
            const profile = await getSarahNewsProfile(req.consumerAuth.uid);
            res.json({ ok: true, profile });
        } catch (err) {
            res.status(err.status || 500).json({
                ok: false,
                error: { code: err.code || "NEWS_PROFILE_READ_FAILED", message: err.message },
            });
        }
    });

    app.put("/api/personal-sarah/news/profile", requireConsumerScope(), async (req, res) => {
        try {
            const profile = await setSarahNewsProfile(req.consumerAuth.uid, req.body || {});
            res.json({ ok: true, profile });
        } catch (err) {
            res.status(err.status || 500).json({
                ok: false,
                error: { code: err.code || "NEWS_PROFILE_SAVE_FAILED", message: err.message },
            });
        }
    });

    app.get("/api/personal-sarah/news/editions/latest", requireConsumerScope(), async (req, res) => {
        try {
            const uid = req.consumerAuth.uid;
            let profile = await getSarahNewsProfile(uid);
            if (!profile?.regions?.length) {
                profile = await ensureSarahNewsRegionsForConsumer(uid);
            }
            if (!profile?.regions?.length) {
                res.status(404).json({
                    ok: false,
                    error: { code: "NEWS_PROFILE_MISSING", message: "Complete Sarah News setup first." },
                });
                return;
            }
            const slot = String(req.query.slot || "").trim() || undefined;
            const refresh = String(req.query.refresh || "") === "1";
            const edition = await compileSarahNewsEdition(profile, {
                slot,
                uid,
                persistEdition: true,
                refresh,
            });
            res.json({ ok: true, edition: sanitizeSarahNewsEditionForClient(edition), profile });
        } catch (err) {
            res.status(err.status || 500).json({
                ok: false,
                error: { code: err.code || "NEWS_EDITION_FAILED", message: err.message },
            });
        }
    });

    app.get("/api/personal-sarah/news/deliver/poll", requireConsumerScope(), async (req, res) => {
        try {
            const result = await pollSarahNewsDeliveryForUser(req.consumerAuth.uid);
            if (!result.ok) {
                res.status(404).json({
                    ok: false,
                    error: { code: result.code || "NEWS_DELIVER_FAILED", message: "Sarah News is not set up." },
                });
                return;
            }
            res.json({ ok: true, ...result });
        } catch (err) {
            res.status(err.status || 500).json({
                ok: false,
                error: { code: err.code || "NEWS_DELIVER_FAILED", message: err.message },
            });
        }
    });

    app.get("/api/personal-sarah/news/stories/:storyId", requireConsumerScope(), async (req, res) => {
        try {
            const uid = req.consumerAuth.uid;
            const storyId = String(req.params.storyId || "").trim();
            const slot = String(req.query.slot || "").trim() || undefined;
            const result = await getSarahNewsStoryForUser(uid, storyId, { slot });
            if (!result.success) {
                const status = result.code === "STORY_NOT_FOUND" ? 404 : result.code === "NEWS_PROFILE_MISSING" ? 404 : 400;
                res.status(status).json({
                    ok: false,
                    error: { code: result.code || "STORY_READ_FAILED", message: result.error },
                });
                return;
            }
            res.json({
                ok: true,
                story: sanitizeSarahNewsStoryForClient(result.story),
                edition: result.edition ? sanitizeSarahNewsEditionForClient(result.edition) : result.edition,
            });
        } catch (err) {
            res.status(err.status || 500).json({
                ok: false,
                error: { code: err.code || "STORY_READ_FAILED", message: err.message },
            });
        }
    });

    app.get("/api/personal-sarah/home/cards", requireConsumerScope(), async (req, res) => {
        try {
            const mode = String(req.query.mode || "chat").toLowerCase() === "work" ? "work" : "chat";
            const dismissed = String(req.query.dismissed || "")
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean);
            const pinned = String(req.query.pinned || "")
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean);
            const staticHome = ["1", "true"].includes(String(req.query.static || "").toLowerCase());
            const data = await getSarahHomeCards(req.consumerAuth.uid, {
                mode,
                dismissedCardIds: dismissed,
                pinnedCardIds: pinned,
                staticHome,
            });
            res.json({ ok: true, ...data });
        } catch (err) {
            res.status(500).json({ error: err.message || "Home cards unavailable", code: "SHI_HOME_FAILED" });
        }
    });
}
