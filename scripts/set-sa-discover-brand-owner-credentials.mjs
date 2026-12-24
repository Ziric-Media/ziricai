#!/usr/bin/env node
/**
 * Per-tenant portal login for SA Discover demo brands.
 *
 * Email:    discover+{slug}@ziricai.com  (slug = companyId without "-za")
 * Password: {slug}@2026
 *
 * Requires Firebase Admin (use: railway run node scripts/set-sa-discover-brand-owner-credentials.mjs)
 *
 * Env:
 *   SA_BRANDS_ONLY=id1,id2
 *   SA_CREDENTIALS_DRY_RUN=1 — log only, no Auth/Firestore writes
 */
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import admin from "firebase-admin";
import { hasAdminCredentials, getAdminFirestore } from "../services/database/firestoreAdmin.js";
import { listSaNationalBrands } from "../services/discover/saNationalBrandCatalog.js";
import { discoverBrandPortalCredentials } from "../services/discover/discoverBrandCredentials.js";
import { getCompany, updateCompany } from "../services/tenants/companyService.js";
import { upsertGlobalUserProfile, upsertOwnerMembership } from "../services/auth/authService.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(ROOT, ".env") });

const OWNER_DISPLAY = "Discover Demo Owner";

function credentialsForBrand(brand) {
    const { slug, email, password } = discoverBrandPortalCredentials(brand.companyId);
    return { slug, email, password };
}

async function ensureAuthUserWithPassword(email, password, displayName) {
    getAdminFirestore();
    if (!admin.apps.length) {
        throw Object.assign(new Error("Firebase Admin app unavailable"), { status: 503 });
    }
    const normalized = email.trim().toLowerCase();
    try {
        const existing = await admin.auth().getUserByEmail(normalized);
        await admin.auth().updateUser(existing.uid, { password, displayName });
        return { uid: existing.uid, created: false };
    } catch (err) {
        if (err?.code !== "auth/user-not-found") throw err;
    }
    const created = await admin.auth().createUser({
        email: normalized,
        password,
        displayName,
        emailVerified: false,
    });
    return { uid: created.uid, created: true };
}

async function main() {
    if (!hasAdminCredentials()) {
        console.error("NO_ADMIN_CREDENTIALS");
        process.exit(2);
    }

    const dryRun = process.env.SA_CREDENTIALS_DRY_RUN === "1";
    const only = String(process.env.SA_BRANDS_ONLY || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

    let brands = listSaNationalBrands();
    if (only.length) brands = brands.filter((b) => only.includes(b.companyId));

    const report = [];

    for (const brand of brands) {
        const { companyId } = brand;
        const { slug, email, password } = credentialsForBrand(brand);
        const company = await getCompany(companyId);
        if (!company) {
            report.push({ companyId, error: "company_not_found" });
            console.warn(`[skip] ${companyId} — no company doc`);
            continue;
        }

        if (dryRun) {
            report.push({ companyId, email, passwordPattern: `${slug}@2026`, dryRun: true });
            continue;
        }

        const auth = await ensureAuthUserWithPassword(email, password, OWNER_DISPLAY);

        await updateCompany(companyId, {
            owner: OWNER_DISPLAY,
            ownerEmail: email,
            ownerUid: auth.uid,
            ownerId: auth.uid,
            email: brand.contact?.email || email,
        });

        await upsertOwnerMembership(auth.uid, companyId, {
            email,
            fullName: OWNER_DISPLAY,
            role: "owner",
            status: "active",
        });

        await upsertGlobalUserProfile(auth.uid, {
            email,
            fullName: OWNER_DISPLAY,
            name: OWNER_DISPLAY,
            role: "owner",
            companyId,
            company: companyId,
        });

        report.push({
            companyId,
            name: brand.name,
            email,
            password,
            uid: auth.uid,
            authCreated: auth.created,
            portalUrl: `https://app.ziricai.com/?company=${companyId}`,
        });
        console.log(`[ok] ${companyId} → ${email}`);
    }

    console.log(JSON.stringify({ gate: "SA-DISCOVER-CREDENTIALS", dryRun, count: report.length, tenants: report }, null, 2));
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});