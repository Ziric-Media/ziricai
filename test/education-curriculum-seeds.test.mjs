import assert from "node:assert/strict";
import {
    listCurricula,
    listCurriculaForCountry,
    searchCurriculumNodes,
} from "../services/education/curriculumStore.js";

const all = listCurricula();
assert.ok(all.length >= 13, "expected curriculum seeds for all catalog markets incl. CA, ZW");

const za = listCurriculaForCountry("ZA");
const inn = listCurriculaForCountry("IN");
const ng = listCurriculaForCountry("NG");
const gb = listCurriculaForCountry("GB");
assert.equal(za.length, 1);
assert.equal(inn.length, 1);
assert.equal(ng.length, 1);
assert.equal(gb.length, 1);
const us = listCurriculaForCountry("US");
const ae = listCurriculaForCountry("AE");
const cn = listCurriculaForCountry("CN");
assert.equal(us.length, 1);
assert.equal(ae.length, 1);
assert.equal(cn.length, 1);
assert.equal(listCurriculaForCountry("SG").length, 1);
assert.equal(listCurriculaForCountry("MY").length, 1);
assert.equal(listCurriculaForCountry("AU").length, 1);
assert.equal(listCurriculaForCountry("CA").length, 1);
assert.equal(listCurriculaForCountry("ZW").length, 1);

const maths = searchCurriculumNodes({ curriculumId: "cbse-in-2024", limit: 2 });
assert.ok(maths.length >= 1);
assert.match(maths[0].nodeId, /^cbse-in-2024:/);

console.log("education-curriculum-seeds.test.mjs: ok", all.map((c) => c.curriculumId).join(", "));