/**
 * SL-04 — Personal Sarah Learning HTTP handlers.
 */
import {
    getLearnerProfile,
    putLearnerProfile,
    createLearningSession,
    getLearningSession,
    listLearningSessions,
    getLearningProgress,
    submitLearningAttempt,
    buildLearningChatContext,
    refreshLessonMetaAfterChat,
} from "../users/personalSarahLearningService.js";
import { handlePersonalSarahChat } from "../sarah/personal/personalSarahOrchestrator.js";
import { enrichMessageWithAttachments } from "../users/chatAttachmentUnderstanding.js";
import { normalizeAttachments } from "../users/personToPersonConversationService.js";

export async function handleGetLearnerProfile(req, res) {
    try {
        const profile = await getLearnerProfile(req.consumerAuth.uid);
        res.json({ profile });
    } catch (err) {
        res.status(500).json({ error: err.message, code: "LEARNING_PROFILE_ERROR" });
    }
}

export async function handlePutLearnerProfile(req, res) {
    try {
        const profile = await putLearnerProfile(req.consumerAuth.uid, req.body || {});
        res.json({ profile });
    } catch (err) {
        res.status(err.status || 500).json({ error: err.message, code: err.code || "LEARNING_PROFILE_ERROR" });
    }
}

export async function handleCreateLearningSession(req, res) {
    try {
        const result = await createLearningSession(req.consumerAuth.uid, req.body || {});
        res.status(201).json(result);
    } catch (err) {
        res.status(err.status || 500).json({ error: err.message, code: err.code || "LEARNING_SESSION_ERROR" });
    }
}

export async function handleListLearningSessions(req, res) {
    try {
        const sessions = await listLearningSessions(req.consumerAuth.uid, {
            limit: Number(req.query?.limit) || 48,
        });
        res.json({ sessions });
    } catch (err) {
        res.status(500).json({ error: err.message, code: "LEARNING_SESSION_LIST_ERROR" });
    }
}

export async function handleGetLearningSession(req, res) {
    try {
        const session = await getLearningSession(req.consumerAuth.uid, req.params.id);
        if (!session) return res.status(404).json({ error: "Not found", code: "LEARNING_SESSION_NOT_FOUND" });
        res.json({ session });
    } catch (err) {
        res.status(500).json({ error: err.message, code: "LEARNING_SESSION_ERROR" });
    }
}

export async function handleLearningProgress(req, res) {
    try {
        const progress = await getLearningProgress(req.consumerAuth.uid);
        res.json(progress);
    } catch (err) {
        res.status(500).json({ error: err.message, code: "LEARNING_PROGRESS_ERROR" });
    }
}

export async function handleSubmitLearningAttempt(req, res) {
    try {
        const result = await submitLearningAttempt(req.consumerAuth.uid, {
            ...req.body,
            learningSessionId: req.body?.learningSessionId || req.params.id,
        });
        res.json(result);
    } catch (err) {
        res.status(err.status || 500).json({ error: err.message, code: err.code || "LEARNING_ATTEMPT_ERROR" });
    }
}

export async function handleLearningSessionChat(req, res) {
    const {
        createPersonalSarahTurnId,
        runWithPersonalSarahTurnUsage,
        completePersonalSarahTurnUsage,
        sanitizeTurnUsageForClient,
    } = await import("../sarah/personal/personalSarahTurnUsage.js");
    const turnId = createPersonalSarahTurnId();
    /** @type {import("../sarah/personal/personalSarahTurnUsage.js").PersonalSarahTurnUsageCollector|null} */
    let turnCollector = null;
    let usageTurnRecord = null;

    try {
        const uid = req.consumerAuth.uid;
        const learningSessionId = req.params.id;
        const normalizedAttachments = normalizeAttachments(req.body?.attachments || []);
        const rawMessage = String(req.body?.message || "").trim();
        if (!rawMessage && !normalizedAttachments.length) {
            return res.status(400).json({ error: "message or attachment is required", code: "MESSAGE_REQUIRED" });
        }
        const seedMessage = rawMessage || "Please help me understand this.";
        const ctx = await buildLearningChatContext(uid, learningSessionId, seedMessage, {
            hasImage: normalizedAttachments.some((a) =>
                /image/i.test(String(a?.mimeType || a?.kind || ""))
            ),
        });
        if (!ctx) return res.status(404).json({ error: "Learning session not found", code: "LEARNING_SESSION_NOT_FOUND" });

        let learningUserMessage = seedMessage;
        const wrapped = await runWithPersonalSarahTurnUsage(
            { turnId, uid, sessionId: ctx.chatSessionId || null, surface: "learning" },
            async () => {
                const enriched = await enrichMessageWithAttachments(req.body?.message, req.body?.attachments);
                if (!enriched.modelContext) {
                    const err = new Error("message or attachment is required");
                    err.status = 400;
                    err.code = "MESSAGE_REQUIRED";
                    throw err;
                }
                let userMessage = enriched.text || req.body?.message || enriched.modelContext;
                if (
                    String(userMessage || "").trim() === "Please help me understand this." &&
                    enriched.modelContext &&
                    enriched.modelContext !== userMessage
                ) {
                    userMessage = enriched.modelContext;
                }
                learningUserMessage = userMessage;
                return handlePersonalSarahChat(
                    { uid, consumerProfile: req.consumerAuth.profile },
                    {
                        message: enriched.modelContext,
                        displayMessage: enriched.text,
                        sessionId: ctx.chatSessionId,
                        learningSessionId,
                        learningPromptBlock: ctx.promptBlock,
                        _learningUi: ctx.learningUi,
                        attachments: enriched.attachments,
                    }
                );
            }
        );
        turnCollector = wrapped.collector;
        const result = wrapped.result;
        usageTurnRecord = await completePersonalSarahTurnUsage({
            collector: turnCollector,
            outcome: "success",
            meteringFromOrchestrator: result.metering || null,
            creditsRecorded: null,
            dailyChatReserved: false,
        });

        let learningUi = result.learningUi || ctx.learningUi;
        if (result?.reply) {
            const meta = await refreshLessonMetaAfterChat(uid, learningSessionId, learningUserMessage, result.reply);
            if (meta) {
                learningUi = { ...learningUi, lessonTitle: meta.lessonTitle, phaseLabel: meta.phaseLabel };
            }
        }
        res.json({
            ...result,
            learningUi,
            learningSessionId,
            usageTurn: sanitizeTurnUsageForClient(usageTurnRecord),
        });
    } catch (err) {
        try {
            usageTurnRecord = await completePersonalSarahTurnUsage({
                collector: turnCollector,
                outcome: "error",
                errorCode: err.code || "LEARNING_CHAT_ERROR",
                creditsRecorded: null,
                dailyChatReserved: false,
            });
        } catch {
            /* ignore */
        }
        res.status(err.status || 500).json({
            error: err.message,
            code: err.code || "LEARNING_CHAT_ERROR",
            usageTurn: sanitizeTurnUsageForClient(usageTurnRecord),
        });
    }
}