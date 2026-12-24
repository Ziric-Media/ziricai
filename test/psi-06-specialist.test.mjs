import assert from "node:assert/strict";
import {
    detectSpecialistDomain,
    buildSpecialistGuidanceBlock,
} from "../services/sarah/personal/psi/specialistGuidance.js";

assert.equal(detectSpecialistDomain("I need a lawyer for my lease"), "legal");
assert.equal(detectSpecialistDomain("blood pressure symptoms"), "medical");
assert.equal(detectSpecialistDomain("mortgage interest rate"), "financial");
assert.equal(detectSpecialistDomain("hello"), null);

const legal = buildSpecialistGuidanceBlock("legal", { country: "ZW" });
assert.match(legal, /Zimbabwe/);
assert.match(legal, /licensed/i);

console.log("psi-06-specialist.test.mjs OK");