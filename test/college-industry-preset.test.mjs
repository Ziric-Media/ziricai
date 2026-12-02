#!/usr/bin/env node
import assert from "node:assert/strict";

const {
    COLLEGE_INDUSTRY_PRESET_ID,
    COLLEGE_PILOT_REGISTRY,
    defaultCollegeTenantSettings,
    isCollegeInstitutionCompany,
} = await import("../services/education/collegeIndustryPreset.js");
const { getCollegeKbPack, resolveCollegeKbPackForCompany } = await import(
    "../services/education/collegeKbPackRegistry.js"
);
const { describeCollegePresetForOperators } = await import(
    "../services/education/collegeOnboardingEngine.js"
);

assert.equal(COLLEGE_INDUSTRY_PRESET_ID, "ziricai-education-college-v1");
assert.ok(getCollegeKbPack("rostec-institutional-v1")?.documents?.length > 20);
assert.ok(resolveCollegeKbPackForCompany(COLLEGE_PILOT_REGISTRY.rostec.companyId));

const settings = defaultCollegeTenantSettings();
assert.equal(settings.education.organisationType, "college");
assert.equal(settings.education.college.enabled, true);

assert.ok(isCollegeInstitutionCompany("rostec-college"));
assert.ok(
    isCollegeInstitutionCompany("college-b-demo", {
        settings: { education: { college: { enabled: true } } },
    })
);

const meta = describeCollegePresetForOperators();
assert.equal(meta.onboardingSteps.length, 7);

console.log("college-industry-preset.test.mjs OK");