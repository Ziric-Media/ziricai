#!/usr/bin/env node
/**
 * Seed a college institutional KB pack (Level 2) into a tenant.
 *   COLLEGE_COMPANY_ID=rostec-college COLLEGE_KB_PACK=rostec-institutional-v1
 *   railway run node scripts/seed-college-knowledge.mjs
 */
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { hasAdminCredentials, getStorageBackendName } from "../services/storage/storageAdapter.js";
import { seedCollegeInstitutionKnowledge } from "../services/education/seedCollegeInstitutionKnowledge.js";
import { COLLEGE_PILOT_REGISTRY } from "../services/education/collegeIndustryPreset.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const companyId = process.env.COLLEGE_COMPANY_ID || COLLEGE_PILOT_REGISTRY.rostec.companyId;
const packId = process.env.COLLEGE_KB_PACK || undefined;

if (!hasAdminCredentials()) {
    console.error("Firestore admin credentials required.");
    process.exit(1);
}

console.log(`[seed-college-knowledge] backend=${getStorageBackendName()} tenant=${companyId} pack=${packId || "auto"}`);

const result = await seedCollegeInstitutionKnowledge(companyId, { packId });
console.log(JSON.stringify({ ok: true, ...result }, null, 2));