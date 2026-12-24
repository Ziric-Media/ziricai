/**
 * STE-01 — execution engine: plan, run capabilities, persist steps and deliverables.
 */
import { randomUUID } from "node:crypto";
import { EXECUTION_REVIEW } from "../personal/personalSarahTaskExecution.js";
import { resolveCapabilityIdsForTask, getCapability } from "./capabilityRegistry.js";
import { STE_LIFECYCLE } from "./executionContracts.js";
import { assertCapabilityAllowed, requiresExplicitApproval } from "./permissionEngine.js";
import { runCapabilityHandler } from "./capabilityHandlers.js";
import { publishPersonalActivityEvent } from "./personalSarahActivityService.js";

/**
 * @param {object} task
 */
export function buildExecutionPlan(task) {
    const capabilityIds = resolveCapabilityIdsForTask(task);
    const runId = `run-${randomUUID().slice(0, 8)}`;
    return {
        runId,
        capabilityIds,
        steps: capabilityIds.map((capabilityId, index) => ({
            stepId: `${runId}-${index + 1}`,
            capabilityId,
            status: "pending",
        })),
        currentStepIndex: 0,
        status: STE_LIFECYCLE.PLANNED,
        createdAt: new Date().toISOString(),
    };
}

/**
 * @param {string} uid
 * @param {object} task
 * @param {{ userApproved?: boolean }} [opts]
 */
export async function runTaskExecution(uid, task, opts = {}) {
    const { updatePersonalSarahTask, getPersonalSarahTask } = await import("../personal/personalSarahTaskStore.js");
    const plan = task.executionPlan?.runId ? task.executionPlan : buildExecutionPlan(task);
    plan.status = STE_LIFECYCLE.RUNNING;
    const capabilityIds = plan.capabilityIds || resolveCapabilityIdsForTask(task);
    const steps = [];
    const deliverables = [];
    const artifacts = [...(Array.isArray(task.artifacts) ? task.artifacts : [])];
    let lastArtifact = null;
    let replyParts = [];

    for (let i = 0; i < capabilityIds.length; i += 1) {
        const capabilityId = capabilityIds[i];
        const cap = getCapability(capabilityId);
        try {
            assertCapabilityAllowed(cap, { userApproved: opts.userApproved || i === 0 });
        } catch (err) {
            if (requiresExplicitApproval(cap)) {
                plan.status = STE_LIFECYCLE.AWAITING_APPROVAL;
                await updatePersonalSarahTask(uid, task.id, {
                    executionPlan: plan,
                    lifecycleState: "awaiting_approval",
                });
            }
            throw err;
        }
        const stepStarted = new Date().toISOString();
        const fresh = (await getPersonalSarahTask(uid, task.id)) || task;
        const result = await runCapabilityHandler(capabilityId, { uid, task: fresh, userApproved: opts.userApproved });
        if (result.artifact) {
            lastArtifact = result.artifact;
            artifacts.push(result.artifact);
        }
        if (result.deliverables?.length) deliverables.push(...result.deliverables);
        steps.push({
            stepId: plan.steps[i]?.stepId || `${plan.runId}-${i + 1}`,
            capabilityId,
            status: "succeeded",
            startedAt: stepStarted,
            finishedAt: new Date().toISOString(),
        });
        if (result.replySuffix) replyParts.push(result.replySuffix);
    }

    plan.steps = steps;
    plan.status = STE_LIFECYCLE.AWAITING_REVIEW;
    plan.finishedAt = new Date().toISOString();

    const mergedDeliverables = [
        ...(Array.isArray(task.deliverables) ? task.deliverables : []),
        ...deliverables,
    ].slice(-12);

    const finalTask = (await getPersonalSarahTask(uid, task.id)) || task;
    const updated = await updatePersonalSarahTask(uid, task.id, {
        artifacts: artifacts.slice(-8),
        deliverables: mergedDeliverables,
        executionPlan: plan,
        lifecycleState: EXECUTION_REVIEW,
        executionState: {
            mode: capabilityIds[capabilityIds.length - 1],
            lastRunAt: new Date().toISOString(),
            runId: plan.runId,
        },
        meta: {
            ...(finalTask.meta || {}),
            lastArtifactId: artifacts.length - 1,
        },
    });

    await publishPersonalActivityEvent({
        uid,
        source: "sarah_tasks",
        eventType: "task.execution.completed",
        entityType: "task",
        entityId: task.id,
        summary: `Execution finished: ${task.title}`,
        status: "succeeded",
        idempotencyKey: `sarah_tasks:${task.id}:execution:${plan.runId}`,
    }).catch(() => {});

    const chatIntro =
        executionModeLabel(task) === "application"
            ? "I've prepared an application pack for your review (below). I have not submitted anything."
            : "I've completed the execution pass for this task. Review the deliverables below.";

    return {
        task: updated || (await getPersonalSarahTask(uid, task.id)),
        artifact: lastArtifact,
        deliverables: mergedDeliverables,
        reply: [chatIntro, lastArtifact?.body || "", ...replyParts].filter(Boolean).join("\n\n---\n\n"),
    };
}

function executionModeLabel(task) {
    const t = String(task?.taskType || "").toLowerCase();
    if (task?.categoryId === "applications" || t === "government") return "application";
    return "general";
}