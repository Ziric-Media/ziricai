/**
 * STE-08 — execution platform acceptance (memory mode).
 */
import assert from "node:assert/strict";
import { clearPersonalActivityForTests, listPersonalActivityEvents } from "../services/sarah/ste/personalSarahActivityService.js";
import { clearPersonalSarahSessionsForTests } from "../services/sarah/personal/personalSarahSessionStore.js";
import {
    createPersonalSarahTask,
    updatePersonalSarahTask,
    getPersonalSarahTask,
} from "../services/sarah/personal/personalSarahTaskStore.js";
import { resolveCapabilityIdsForTask, getCapability, listCapabilities } from "../services/sarah/ste/capabilityRegistry.js";
import { runTaskExecution } from "../services/sarah/ste/taskExecutionEngine.js";
import { isFinancialCapability } from "../services/sarah/ste/permissionEngine.js";

const UID_A = "ste-test-a";
const UID_B = "ste-test-b";

function reset() {
    clearPersonalActivityForTests();
    clearPersonalSarahSessionsForTests();
}

async function testCapabilitiesAndExecution() {
    reset();
    const task = await createPersonalSarahTask(
        UID_A,
        {
            title: "Mining sector presentation",
            taskKind: "execution",
            categoryId: "preparation",
            taskType: "prepare_doc",
        },
        { skipAllowance: true }
    );
    const caps = resolveCapabilityIdsForTask(task);
    assert.ok(caps.includes("document.report.v1"), "prepare_doc maps to document capability");

    const exec = await runTaskExecution(UID_A, task);
    assert.ok(exec.deliverables?.length, "produces deliverables");
    assert.ok(exec.task.deliverables?.length, "persists deliverables on task");
    assert.equal(exec.task.lifecycleState, "awaiting_review");

    const events = await listPersonalActivityEvents(UID_A, { limit: 10 });
    assert.ok(events.some((e) => e.eventType === "task.created"), "task.created event");
    assert.ok(events.some((e) => e.eventType === "task.execution.completed"), "execution event");
}

async function testPaymentCapabilityNotFinancialExecution() {
    reset();
    const payCap = getCapability("payment.prepare.v1");
    assert.ok(isFinancialCapability(payCap));
    const task = await createPersonalSarahTask(
        UID_A,
        {
            title: "Pay electricity",
            taskKind: "execution",
            categoryId: "shopping",
            taskType: "payment",
            meta: { amount: "500", payee: "City Power" },
        },
        { skipAllowance: true }
    );
    const exec = await runTaskExecution(UID_A, task);
    const del = exec.deliverables.find((d) => d.kind === "payment_intent");
    assert.ok(del, "payment intent deliverable");
    const intent = del.meta?.paymentIntent;
    assert.equal(intent.charged, false, "never auto-charge in v1");
}

async function testActivityIsolation() {
    reset();
    await createPersonalSarahTask(UID_A, { title: "A only" }, { skipAllowance: true });
    await createPersonalSarahTask(UID_B, { title: "B only" }, { skipAllowance: true });
    const aEvents = await listPersonalActivityEvents(UID_A);
    const bEvents = await listPersonalActivityEvents(UID_B);
    assert.ok(aEvents.every((e) => e.uid === UID_A));
    assert.ok(bEvents.every((e) => e.uid === UID_B));
    assert.ok(!aEvents.some((e) => e.summary.includes("B only")));
}

async function testRegistryListsCapabilities() {
    const caps = listCapabilities();
    assert.ok(caps.length >= 7);
    assert.ok(caps.some((c) => c.id === "commerce.order.v1"));
}

async function testTaskSessionMode() {
    reset();
    const task = await createPersonalSarahTask(
        UID_A,
        {
            title: "Interview prep",
            taskKind: "preparation",
            taskType: "interview",
            categoryId: "preparation",
        },
        { skipAllowance: true }
    );
    const { assignPersonalSarahTask } = await import("../services/sarah/personal/personalSarahTaskOrchestrator.js");
    const { session } = await assignPersonalSarahTask(UID_A, task.id);
    assert.equal(session.mode, "task");
}

async function main() {
    process.env.STORAGE_BACKEND = "memory";
    await testRegistryListsCapabilities();
    await testCapabilitiesAndExecution();
    await testPaymentCapabilityNotFinancialExecution();
    await testActivityIsolation();
    await testTaskSessionMode();
    console.log("ste-08-acceptance.test.mjs OK");
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});