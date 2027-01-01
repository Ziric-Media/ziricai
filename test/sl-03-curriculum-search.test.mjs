import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  bootstrapCurriculumFromSeed,
  searchCurriculumNodes,
  getCurriculumNode,
} from "../services/education/curriculumStore.js";

describe("sl-03 curriculum", () => {
  it("loads G10 Life Sciences seed", () => {
    const boot = bootstrapCurriculumFromSeed();
    assert.equal(boot.ok, true);
    assert.ok(boot.nodeCount >= 3);
  });

  it("finds photosynthesis node", () => {
    const nodes = searchCurriculumNodes({ q: "photosynthesis", gradeBand: "10" });
    assert.ok(nodes.length >= 1);
    const node = getCurriculumNode(nodes[0].nodeId);
    assert.ok(node.learningObjectives?.length >= 2);
  });
});