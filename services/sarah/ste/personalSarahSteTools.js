/**
 * STE-07 — Personal Sarah tools for tasks, capabilities, and activity context.
 */
import { listPersonalSarahTasks, getPersonalSarahTask, createPersonalSarahTask } from "../personal/personalSarahTaskStore.js";
import { listPersonalActivityEvents } from "./personalSarahActivityService.js";
import { listCapabilities, getCapability } from "./capabilityRegistry.js";
import { resolveCapabilityIdsForTask } from "./capabilityRegistry.js";
import { buildExecutionPlan } from "./taskExecutionEngine.js";

export const PERSONAL_SARAH_STE_TOOL_DEFINITIONS = [
    {
        type: "function",
        function: {
            name: "listPersonalTasks",
            description:
                "List the user's Sarah Tasks (reminders, preparation, execution). Use when they ask what tasks are open, what's on their list, or what you are working on together.",
            parameters: {
                type: "object",
                properties: {
                    limit: { type: "number", description: "Max tasks (1-20, default 10)" },
                    status: { type: "string", description: "Optional filter: open, scheduled, completed, cancelled" },
                },
            },
        },
    },
    {
        type: "function",
        function: {
            name: "getPersonalTask",
            description: "Load one task by id with lifecycle, checklist progress, and execution summary.",
            parameters: {
                type: "object",
                properties: {
                    taskId: { type: "string", description: "Task id from listPersonalTasks" },
                },
                required: ["taskId"],
            },
        },
    },
    {
        type: "function",
        function: {
            name: "queryPersonalActivity",
            description:
                "Search recent activity across the user's Sarah app (tasks created/completed, document processing, etc.). Use for 'what have we been doing', 'this week', updates.",
            parameters: {
                type: "object",
                properties: {
                    query: { type: "string", description: "Optional keyword filter" },
                    limit: { type: "number", description: "Max events (1-30, default 15)" },
                    sinceDays: { type: "number", description: "Only events in the last N days (default 7)" },
                },
            },
        },
    },
    {
        type: "function",
        function: {
            name: "listExecutionCapabilities",
            description:
                "List Sarah Task execution capabilities (documents, research, commerce, payments, booking, study). Use when explaining what Sarah can do for a task type.",
            parameters: { type: "object", properties: {} },
        },
    },
    {
        type: "function",
        function: {
            name: "createPersonalTask",
            description:
                "Create a Sarah Task from chat (title required). Does not auto-run execution — user opens Tasks workspace or assigns to Sarah.",
            parameters: {
                type: "object",
                properties: {
                    title: { type: "string" },
                    notes: { type: "string" },
                    categoryId: { type: "string", description: "Optional category id" },
                    taskType: { type: "string", description: "Optional task type slug" },
                    taskKind: { type: "string", enum: ["reminder", "preparation", "execution"] },
                },
                required: ["title"],
            },
        },
    },
];

function formatTaskSummary(task) {
    if (!task) return null;
    const caps = resolveCapabilityIdsForTask(task);
    return {
        id: task.id,
        title: task.title,
        status: task.status,
        lifecycleState: task.lifecycleState,
        taskKind: task.taskKind,
        categoryId: task.categoryId,
        taskType: task.taskType,
        progress: task.progress,
        dueAt: task.dueAt,
        capabilities: caps,
        deliverableCount: Array.isArray(task.deliverables) ? task.deliverables.length : 0,
    };
}

export async function executePersonalSarahSteTool(toolName, ctx, args = {}) {
    const uid = ctx.uid;
    if (toolName === "listPersonalTasks") {
        const limit = Math.min(Math.max(Number(args.limit) || 10, 1), 20);
        let tasks = await listPersonalSarahTasks(uid, { limit: limit + 10 });
        const status = String(args.status || "").toLowerCase();
        if (status) tasks = tasks.filter((t) => String(t.status).toLowerCase() === status);
        tasks = tasks.filter((t) => !t.hiddenInList).slice(0, limit);
        return {
            success: true,
            tool: toolName,
            message: tasks.length
                ? `You have ${tasks.length} task(s) on your list.`
                : "No matching tasks on your list.",
            data: { tasks: tasks.map(formatTaskSummary) },
        };
    }
    if (toolName === "getPersonalTask") {
        const taskId = String(args.taskId || "").trim();
        const task = await getPersonalSarahTask(uid, taskId);
        if (!task) return { success: false, tool: toolName, error: "Task not found" };
        const plan = task.executionPlan || buildExecutionPlan(task);
        return {
            success: true,
            tool: toolName,
            message: `Task "${task.title}" is ${task.status} (${task.lifecycleState || "n/a"}).`,
            data: {
                task: formatTaskSummary(task),
                checklist: task.checklist || [],
                executionPlan: plan,
                deliverables: (task.deliverables || []).map((d) => ({
                    id: d.id,
                    kind: d.kind,
                    title: d.title,
                    status: d.status,
                    fileName: d.fileName,
                })),
            },
        };
    }
    if (toolName === "queryPersonalActivity") {
        const limit = Math.min(Math.max(Number(args.limit) || 15, 1), 30);
        const days = Math.min(Math.max(Number(args.sinceDays) || 7, 1), 90);
        const since = new Date(Date.now() - days * 86400000).toISOString();
        const events = await listPersonalActivityEvents(uid, {
            limit,
            since,
            query: args.query ? String(args.query) : "",
        });
        const lines = events.map((e) => `- ${e.timestamp.slice(0, 10)} · ${e.summary} (${e.eventType})`);
        return {
            success: true,
            tool: toolName,
            message: events.length
                ? `Recent activity:\n${lines.join("\n")}`
                : "No recent activity matched that query.",
            data: { events },
        };
    }
    if (toolName === "listExecutionCapabilities") {
        const caps = listCapabilities();
        return {
            success: true,
            tool: toolName,
            message: caps.map((c) => `${c.label} (${c.id})`).join("; "),
            data: { capabilities: caps },
        };
    }
    if (toolName === "createPersonalTask") {
        const title = String(args.title || "").trim();
        if (!title) return { success: false, tool: toolName, error: "title required" };
        const task = await createPersonalSarahTask(uid, {
            title,
            notes: args.notes || "",
            categoryId: args.categoryId || null,
            taskType: args.taskType || null,
            taskKind: args.taskKind || "preparation",
        });
        return {
            success: true,
            tool: toolName,
            message: `Created task "${task.title}". Open Tasks in Sarah App to assign it to Sarah or continue in the workspace.`,
            data: { taskId: task.id },
        };
    }
    return { success: false, tool: toolName, error: `Unknown STE tool: ${toolName}` };
}