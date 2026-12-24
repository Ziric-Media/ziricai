/**
 * STE-02–05 — capability runners (v1; connectors stubbed where external APIs are not wired).
 */
import {
    buildExecutionArtifact,
    executionModeForTask,
} from "../personal/personalSarahTaskExecution.js";
import { gatherTaskResearchDraft } from "../document/sdpTaskResearchService.js";
import { createPersonalSarahPdfDeliverable } from "../../users/personalSarahDeliverableService.js";
import { updatePersonalSarahTask } from "../personal/personalSarahTaskStore.js";
import { normalizeDeliverable } from "./executionContracts.js";
import { getCapability } from "./capabilityRegistry.js";

const STUDY_INTEGRITY_FOOTER =
    "\n\n---\n\n**Study integrity:** Sarah supports your learning — summarise in your own words and follow your institution's rules. I do not submit work on your behalf.";

function slugFileName(title) {
    const base = String(title || "deliverable")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 48);
    return `${base || "report"}.md`;
}

/**
 * @param {string} capabilityId
 * @param {object} ctx {{ uid, task, userApproved? }}
 */
export async function runCapabilityHandler(capabilityId, ctx) {
    const capability = getCapability(capabilityId);
    if (!capability) {
        throw Object.assign(new Error(`Capability ${capabilityId} not registered`), {
            status: 400,
            code: "CAPABILITY_UNKNOWN",
        });
    }
    const task = ctx.task;
    if (capabilityId === "study.assist.v1") {
        const autonomy = task.meta?.autonomy || "prepare";
        const artifact = buildExecutionArtifact({ ...task, taskType: "prepare_doc" });
        const guideNote =
            autonomy === "guide"
                ? "\n\n**Guide mode:** This plan supports your learning step by step — work through each stage yourself; Sarah will not complete assessed work for you.\n"
                : autonomy === "manage"
                  ? "\n\n**Manage mode:** Sarah tracks milestones and progress; you remain responsible for learning and submissions.\n"
                  : "";
        const body = artifact.body + guideNote + STUDY_INTEGRITY_FOOTER;
        return {
            capabilityId,
            artifact: { ...artifact, body },
            deliverables: [
                normalizeDeliverable({
                    kind: "study_plan",
                    format: "markdown",
                    title: artifact.title,
                    fileName: slugFileName(task.title),
                    body,
                    capabilityId,
                }),
            ],
            replySuffix: "Remember to use this as study support, not a submission to hand in unchanged.",
        };
    }
    if (capabilityId === "document.report.v1") {
        const artifact = buildExecutionArtifact({ ...task, taskType: "prepare_doc" });
        const del = normalizeDeliverable({
            kind: "document",
            format: "markdown",
            title: artifact.title,
            fileName: slugFileName(task.title),
            body: artifact.body,
            capabilityId,
        });
        return { capabilityId, artifact, deliverables: [del], replySuffix: "" };
    }
    if (capabilityId === "research.v1") {
        const draft = await gatherTaskResearchDraft({ uid: ctx.uid, task });
        await updatePersonalSarahTask(ctx.uid, task.id, {
            meta: {
                ...(task.meta || {}),
                sdpResearchDraft: draft,
                sdpResearchPdf: task.meta?.sdpResearchPdf !== false,
            },
        });
        const artifact = {
            status: "draft",
            createdAt: draft.gatheredAt || new Date().toISOString(),
            version: 1,
            type: "research",
            title: `Research: ${task.title}`,
            body: draft.markdown,
        };
        return {
            capabilityId,
            artifact,
            deliverables: [
                normalizeDeliverable({
                    kind: "research",
                    format: "markdown",
                    title: artifact.title,
                    fileName: slugFileName(task.title).replace(/\.md$/, "-research.md"),
                    body: draft.markdown,
                    capabilityId,
                    status: "draft",
                }),
            ],
            replySuffix:
                draft.hitCount > 0
                    ? `Gathered ${draft.hitCount} open-web hit(s). Next step builds your **research PDF** (SDP).`
                    : "Open-web search returned few hits; the PDF will still include your task brief and available public snippets.",
        };
    }
    if (capabilityId === "document.research.pdf.v1") {
        let draft = task.meta?.sdpResearchDraft;
        if (!draft?.markdown) {
            draft = await gatherTaskResearchDraft({ uid: ctx.uid, task });
        }
        const pdf = await createPersonalSarahPdfDeliverable(ctx.uid, {
            title: draft.title || task.title,
            summary: draft.summary,
            markdown: draft.markdown,
            sources: draft.sources,
            docType: "research_report",
            taskId: task.id,
        });
        const artifact = {
            status: "ready",
            createdAt: new Date().toISOString(),
            version: 1,
            type: "research_pdf",
            title: pdf.title || draft.title,
            body: `PDF ready (${pdf.pageCount || "?"} pages). Download from Deliverables.`,
        };
        return {
            capabilityId,
            artifact,
            deliverables: [
                normalizeDeliverable({
                    kind: "research_pdf",
                    format: "pdf",
                    title: pdf.title,
                    fileName: pdf.fileName || `${slugFileName(task.title).replace(/\.md$/, "")}.pdf`,
                    body: "",
                    status: "ready",
                    capabilityId,
                    meta: {
                        deliverableId: pdf.deliverableId,
                        downloadPath: pdf.downloadPath,
                        downloadUrl: pdf.downloadUrl,
                        pageCount: pdf.pageCount,
                        taskId: task.id,
                    },
                }),
            ],
            replySuffix: "Your **research PDF** is in the Progress tab — use **Download PDF** when you are ready.",
        };
    }
    if (capabilityId === "commerce.order.v1") {
        const artifact = buildExecutionArtifact({ ...task, taskType: "compare_products" });
        const orderDraft = {
            status: "draft",
            items: [],
            notes: task.meta?.item || task.title,
            preparedAt: new Date().toISOString(),
        };
        return {
            capabilityId,
            artifact,
            deliverables: [
                normalizeDeliverable({
                    kind: "order_draft",
                    format: "json",
                    title: `Order draft: ${task.title}`,
                    body: JSON.stringify(orderDraft, null, 2),
                    capabilityId,
                    meta: { orderDraft },
                }),
            ],
            replySuffix: "No purchase was made. Say **approve submit** when you want to lock this draft.",
        };
    }
    if (capabilityId === "payment.prepare.v1") {
        const artifact = buildExecutionArtifact({ ...task, taskType: "payment" });
        const paymentIntent = {
            status: "prepared",
            payee: task.meta?.payee || task.meta?.provider || "payee",
            amount: task.meta?.amount || null,
            currency: task.meta?.currency || "ZAR",
            preparedAt: new Date().toISOString(),
            charged: false,
        };
        return {
            capabilityId,
            artifact,
            deliverables: [
                normalizeDeliverable({
                    kind: "payment_intent",
                    format: "json",
                    title: `Payment plan: ${task.title}`,
                    body: JSON.stringify(paymentIntent, null, 2),
                    capabilityId,
                    meta: { paymentIntent },
                }),
            ],
            replySuffix: "**No money was moved.** Approve only when you are ready to pay manually or via a future authorised integration.",
        };
    }
    if (capabilityId === "booking.prepare.v1") {
        const artifact = buildExecutionArtifact({ ...task, taskType: "find_booking" });
        return {
            capabilityId,
            artifact,
            deliverables: [normalizeDeliverable({ ...artifact, kind: "booking", format: "markdown", capabilityId })],
            replySuffix: "",
        };
    }
  // artifact.v1 default
    const artifact = buildExecutionArtifact(task);
    return {
        capabilityId: capabilityId || "artifact.v1",
        artifact,
        deliverables: [
            normalizeDeliverable({
                ...artifact,
                kind: executionModeForTask(task),
                format: "markdown",
                capabilityId: "artifact.v1",
            }),
        ],
        replySuffix: "",
    };
}