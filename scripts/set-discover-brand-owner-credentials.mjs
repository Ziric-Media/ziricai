#!/usr/bin/env node
/**
 * Per-tenant portal login for Discover demo brands (SA + international).
 *
 * Email:    discover+{slug}@ziricai.com
 * Password: {slug}@2026
 *
 * Requires Firebase Admin (use: railway run node scripts/set-discover-brand-owner-credentials.mjs)
 *
 * Env:
 *   DISCOVER_BRANDS_ONLY=id1,id2  — subset
 *   DISCOVER_BRANDS_SOURCE=intl|sa|all  — default intl batch (Spencer banner brands)
 *   DISCOVER_CREDENTIALS_DRY_RUN=1
 */
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import admin from "firebase-admin";
import { hasAdminCredentials, getAdminFirestore } from "../services/database/firestoreAdmin.js";
import { listSaNationalBrands } from "../services/discover/saNationalBrandCatalog.js";
import { getIntlMarketNationalBrand } from "../services/discover/marketNationalBrandCatalog.js";
import { discoverBrandPortalCredentials } from "../services/discover/discoverBrandCredentials.js";
import { getAnyNationalBrandRecord } from "../services/discover/marketNationalBrandBootstrap.js";
import { getCompany, updateCompany } from "../services/tenants/companyService.js";
import { upsertGlobalUserProfile, upsertOwnerMembership } from "../services/auth/authService.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(ROOT, ".env") });

const OWNER_DISPLAY = "Discover Demo Owner";

const DEFAULT_INTL_BRAND_IDS = [
    "chicken-inn-zw",
    "fairprice-sg",
    "icbc-cn",
    "java-house-ke",
    "barclays-gb",
    "airtel-in",
    "commbank-au",
    "dbs-sg",
    "bunnings-au",
    "gtbank-ng",
    "equity-ke",
    "access-bank-ng",
    "coles-au",
    "changi-sg",
    "cbz-zw",
    "econet-zw",
    "grab-sg",
];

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

function brandsForRun() {
    const only = String(process.env.DISCOVER_BRANDS_ONLY || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    const source = String(process.env.DISCOVER_BRANDS_SOURCE || "intl").toLowerCase();

    if (only.length) {
        return only.map((companyId) => getAnyNationalBrandRecord(companyId)).filter(Boolean);
    }
    if (source === "sa") return listSaNationalBrands();
    if (source === "all") {
        const sa = listSaNationalBrands();
        const intl = DEFAULT_INTL_BRAND_IDS.map((id) => getIntlMarketNationalBrand(id)).filter(Boolean);
        return [...sa, ...intl];
    }
    return DEFAULT_INTL_BRAND_IDS.map((id) => getIntlMarketNationalBrand(id)).filter(Boolean);
}

async function main() {
    if (!hasAdminCredentials()) {
        console.error("NO_ADMIN_CREDENTIALS");
        process.exit(2);
    }

    const dryRun = process.env.DISCOVER_CREDENTIALS_DRY_RUN === "1";
    const brands = brandsForRun();
    const report = [];

    for (const brand of brands) {
        const { companyId } = brand;
        const { email, password } = discoverBrandPortalCredentials(companyId);
        const company = await getCompany(companyId);
        if (!company) {
            report.push({ companyId, email, error: "company_not_found" });
            console.warn(`[skip] ${companyId} — run provision-intl-discover-brands.mjs first`);
            continue;
        }

        if (dryRun) {
            report.push({ companyId, email, password, dryRun: true });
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

    console.log(
        JSON.stringify({ gate: "DISCOVER-BRAND-CREDENTIALS", dryRun, count: report.length, tenants: report }, null, 2)
    );
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});