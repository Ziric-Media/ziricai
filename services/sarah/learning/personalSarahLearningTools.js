/**
 * SL-04 — Personal Sarah learning tools.
 */
import {
    getLearnerProfile,
    putLearnerProfile,
    createLearningSession,
    getLearningSession,
    getLearningProgress,
    submitLearningAttempt,
} from "../../users/personalSarahLearningService.js";
import { createPersonalSarahTask } from "../personal/personalSarahTaskStore.js";

export const PERSONAL_SARAH_LEARNING_TOOL_DEFINITIONS = [
    {
        type: "function",
        function: {
            name: "getLearnerProfile",
            description: "Get the learner's grade, subjects, and curriculum for Sarah Learning.",
            parameters: { type: "object", properties: {} },
        },
    },
    {
        type: "function",
        function: {
            name: "startLearningSession",
            description: "Start a Sarah Learn tutoring session for a subject and topic.",
            parameters: {
                type: "object",
                properties: {
                    subject: { type: "string" },
                    topic: { type: "string" },
                    curriculumNodeId: { type: "string" },
                    autonomy: { type: "string", enum: ["guide", "prepare", "manage"] },
                },
                required: ["topic"],
            },
        },
    },
    {
        type: "function",
        function: {
            name: "getLearningProgress",
            description: "Summarise mastery strengths and topics needing practice.",
            parameters: { type: "object", properties: {} },
        },
    },
];

export async function executePersonalSarahLearningTool(toolName, ctx, args = {}) {
    const uid = ctx?.uid;
    if (!uid) return { success: false, tool: toolName, error: "Not signed in" };
    if (toolName === "getLearnerProfile") {
        const profile = await getLearnerProfile(uid);
        return { success: true, tool: toolName, data: { profile } };
    }
    if (toolName === "startLearningSession") {
        const res = await createLearningSession(uid, args);
        return {
            success: true,
            tool: toolName,
            message: `Started Sarah Learn: ${res.learningSession?.topic}`,
            data: res,
        };
    }
    if (toolName === "getLearningProgress") {
        const progress = await getLearningProgress(uid);
        return { success: true, tool: toolName, data: progress };
    }
    if (toolName === "submitLearningAttempt") {
        const res = await submitLearningAttempt(uid, { ...args, learningSessionId: args.learningSessionId || ctx.learningSessionId });
        return { success: true, tool: toolName, data: res };
    }
    if (toolName === "createLearningStudyTask") {
        const task = await createPersonalSarahTask(uid, {
            title: String(args.title || `Study: ${args.topic || "programme"}`).slice(0, 200),
            domain: "study",
            meta: {
                sarahStudy: true,
                autonomy: args.autonomy || "manage",
                learningSessionId: args.learningSessionId || ctx.learningSessionId,
                subject: args.subject,
                topic: args.topic,
            },
        });
        return { success: true, tool: toolName, data: { task } };
    }
    return { success: false, tool: toolName, error: `Unknown tool ${toolName}` };
}