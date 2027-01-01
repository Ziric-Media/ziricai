import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { classifyLearningContext } from "../services/sarah/learning/learningIntegrityPolicy.js";
import { canTransition, defaultNextPhase } from "../services/sarah/learning/pedagogyStateMachine.js";
import {
  putLearnerProfile,
  createLearningSession,
  submitLearningAttempt,
  __resetLearningStoreForTests,
} from "../services/users/personalSarahLearningService.js";

describe("sl-04 learning core", () => {
  it("classifies misuse vs teach", () => {
    const misuse = classifyLearningContext({ message: "write my assignment to hand in" });
    assert.equal(misuse.learningContext, "misuse");
    const teach = classifyLearningContext({ message: "teach me algebra" });
    assert.equal(teach.learningContext, "concept_learning");
  });

  it("FSM transitions", () => {
    assert.equal(canTransition("diagnose", "explain"), true);
    assert.equal(canTransition("diagnose", "assess"), false);
    assert.equal(defaultNextPhase("guided_practice", { attemptSubmitted: true }), "assess");
  });

  it("learning session + attempt flow", async () => {
    __resetLearningStoreForTests();
    const uid = "test-learner-1";
    await putLearnerProfile(uid, { gradeBand: "10", subjects: ["Life Sciences"] });
    const { learningSession } = await createLearningSession(uid, { topic: "Photosynthesis", subject: "Life Sciences" });
    assert.ok(learningSession.learningSessionId);
    const mark = await submitLearningAttempt(uid, {
      learningSessionId: learningSession.learningSessionId,
      answer: "Plants use chlorophyll to capture light energy for glucose.",
    });
    assert.ok(mark.markResult);
  });
});