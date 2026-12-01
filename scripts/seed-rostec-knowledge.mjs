#!/usr/bin/env node
/**
 * Seed Rosetec institutional KB to Firestore (production: railway run node scripts/seed-rostec-knowledge.mjs).
 */
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { hasAdminCredentials, getStorageBackendName } from "../services/storage/storageAdapter.js";
import { seedRostecKnowledge } from "../services/education/seedRostecKnowledge.js";
import { ROSTEC_COLLEGE_COMPANY_ID } from "../services/education/collegeInstitutionPreset.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const companyId = process.env.ROSTEC_COMPANY_ID || ROSTEC_COLLEGE_COMPANY_ID;

if (!hasAdminCredentials()) {
    console.error("Firestore admin credentials required (Railway env or GOOGLE_APPLICATION_CREDENTIALS).");
    process.exit(1);
}

console.log(`[seed-rostec-knowledge] backend=${getStorageBackendName()} tenant=${companyId}`);

const result = await seedRostecKnowledge(companyId);
console.log(JSON.stringify({ ok: true, ...result }, null, 2));