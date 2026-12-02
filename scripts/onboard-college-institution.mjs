#!/usr/bin/env node
/**
 * College onboarding — print preset metadata + readiness for a tenant.
 * Usage:
 *   node scripts/onboard-college-institution.mjs
 *   node scripts/onboard-college-institution.mjs rostec-college
 *   railway run node scripts/onboard-college-institution.mjs rostec-college
 */
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { hasAdminCredentials } from "../services/storage/storageAdapter.js";
import { describeCollegePresetForOperators } from "../services/education/collegeOnboardingEngine.js";
import { assessCollegeOnboardingReadiness } from "../services/education/collegeOnboardingEngine.js";
import { COLLEGE_PILOT_REGISTRY } from "../services/education/collegeIndustryPreset.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const companyId = process.argv[2] || process.env.COLLEGE_COMPANY_ID || COLLEGE_PILOT_REGISTRY.rostec.companyId;

console.log(JSON.stringify({ overview: describeCollegePresetForOperators() }, null, 2));

if (!hasAdminCredentials()) {
    console.warn("[onboard-college] No Firestore admin — skipping live readiness (set Railway env or .env).");
    process.exit(0);
}

const readiness = await assessCollegeOnboardingReadiness(companyId);
console.log("\n--- readiness ---\n");
console.log(JSON.stringify(readiness, null, 2));
process.exit(readiness.readyForPilotUat ? 0 : 2);