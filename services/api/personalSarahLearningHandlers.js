/**
 * SL-04 — Personal Sarah Learning HTTP handlers.
 */
import {
    getLearnerProfile,
    putLearnerProfile,
    createLearningSession,
    getLearningSession,
    getLearningProgress,
    submitLearningAttempt,
    buildLearningChatContext,
} from "../users/personalSarahLearningService.js";
import { handlePersonalSarahChat } from "../sarah/personal/personalSarahOrchestrator.js";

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
    try {
        const uid = req.consumerAuth.uid;
        const learningSessionId = req.params.id;
        const message = String(req.body?.message || "").trim();
        if (!message) return res.status(400).json({ error: "message required", code: "MESSAGE_REQUIRED" });

        const ctx = await buildLearningChatContext(uid, learningSessionId, message, {
            hasImage: Boolean(req.body?.attachments?.length),
        });
        if (!ctx) return res.status(404).json({ error: "Learning session not found", code: "LEARNING_SESSION_NOT_FOUND" });

        const result = await handlePersonalSarahChat(
            { uid, consumerProfile: req.consumerAuth.profile },
            {
                message,
                sessionId: ctx.chatSessionId,
                learningSessionId,
                learningPromptBlock: ctx.promptBlock,
                _learningUi: ctx.learningUi,
            }
        );
        res.json({
            ...result,
            learningUi: result.learningUi || ctx.learningUi,
            learningSessionId,
        });
    } catch (err) {
        res.status(err.status || 500).json({ error: err.message, code: err.code || "LEARNING_CHAT_ERROR" });
    }
}