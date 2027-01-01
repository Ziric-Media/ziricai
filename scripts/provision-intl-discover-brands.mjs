#!/usr/bin/env node
/**
 * Provision international national brand tenants (Discover + portal + KB).
 *
 * Requires Firebase Admin + STORAGE_BACKEND=firestore (.env).
 *
 * Env:
 *   INTL_BRANDS_ONLY=id1,id2  — subset (default: Spencer banner batch, 17 brands)
 *   INTL_BRANDS_SKIP_EXISTING=1 — skip provisionOperatorTenant when company exists
 *   DISCOVER_DEMO_OWNER_EMAIL — shared fallback owner during provision (per-tenant logins via set-discover-brand-owner-credentials.mjs)
 */
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { hasAdminCredentials, getStorageBackendName } from "../services/storage/storageAdapter.js";
import { provisionOperatorTenant } from "../services/platform/operatorTenantProvisionService.js";
import { getCompany } from "../services/tenants/companyService.js";
import {
    getIntlMarketNationalBrand,
    nationalBrandAssetSubdir,
    INTL_DISCOVER_MARKET_CODES,
    marketPackForCountry,
} from "../services/discover/marketNationalBrandCatalog.js";
import { toDiscoverDirectoryEntry } from "../services/discover/discoverBrandCatalogUtils.js";
import { bootstrapMarketNationalBrandProfile } from "../services/discover/marketNationalBrandBootstrap.js";
import {
    getBusinessDirectoryEntry,
    hydrateBusinessDirectory,
    saveBusinessDirectoryEntry,
} from "../services/users/businessDirectoryService.js";
import { effectiveDiscoverDirectoryEntry } from "../services/discover/discoverPortalEntryMerge.js";
import { ensureOrgEntitySafe } from "../services/network/networkIdentityService.js";
import { portalUrlForCompany } from "../services/core/siteUrls.js";
import { discoverBrandPortalCredentials } from "../services/discover/discoverBrandCredentials.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(ROOT, ".env") });

/** Spencer-uploaded banner batch (Dec 2026). */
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

function countryCodeForBrand(companyId) {
    const m = String(companyId).match(/-([a-z]{2})$/i);
    return m ? m[1].toUpperCase() : null;
}

function resolveBrand(companyId) {
    const brand = getIntlMarketNationalBrand(companyId);
    if (!brand) return null;
    const cc = countryCodeForBrand(companyId);
    const pack = cc ? marketPackForCountry(cc) : null;
    const assetSubdir = nationalBrandAssetSubdir(companyId) || pack?.assetSubdir;
    if (!cc || !assetSubdir) return null;
    return { brand, countryCode: cc, assetSubdir };
}

async function main() {
    if (!hasAdminCredentials()) {
        console.error("NO_ADMIN_CREDENTIALS — configure Firebase Admin in .env");
        process.exit(2);
    }
    if (getStorageBackendName() !== "firestore") {
        console.warn("[intl-brands] STORAGE_BACKEND is not firestore");
    }

    const only = String(process.env.INTL_BRANDS_ONLY || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    const companyIds = only.length ? only : DEFAULT_INTL_BRAND_IDS;
    const skipExisting = process.env.INTL_BRANDS_SKIP_EXISTING === "1";

    const report = [];

    for (const companyId of companyIds) {
        const resolved = resolveBrand(companyId);
        if (!resolved) {
            console.warn(`[skip] ${companyId} — not in international catalogue`);
            report.push({ companyId, error: "not_in_catalog" });
            continue;
        }
        const { brand, countryCode, assetSubdir } = resolved;
        const { email: ownerEmail } = discoverBrandPortalCredentials(companyId);

        let created = false;

        if (skipExisting && (await getCompany(companyId))) {
            console.log(`[skip] ${companyId} exists`);
        } else if (await getCompany(companyId)) {
            console.log(`[exists] ${companyId} — directory + KB refresh`);
        } else {
            await provisionOperatorTenant({
                companyId,
                name: brand.name,
                industry: brand.industry,
                ownerEmail,
                owner: "Discover Demo Owner",
                tenantClass: "DISCOVER DEMO",
                plan: "business",
                phone: brand.contact?.phone || "",
                email: brand.contact?.email || ownerEmail,
                website: brand.contact?.website || (brand.websiteDomain ? `https://${brand.websiteDomain}` : ""),
                agentName: "Sarah",
                agentRole: "client_support",
                agentRoleLabel: "Company Sarah",
                personality: "professional",
                settings: {
                    discoverDemoListing: true,
                    marketplace: { enabled: true },
                },
            });
            created = true;
        }

        const boot = await bootstrapMarketNationalBrandProfile(companyId);
        await hydrateBusinessDirectory({ force: true });
        const existing = getBusinessDirectoryEntry(companyId);
        const seed = toDiscoverDirectoryEntry(brand, { countryCode, assetSubdir });
        const merged = existing
            ? effectiveDiscoverDirectoryEntry({
                  ...seed,
                  ...existing,
                  draft: existing.draft,
                  publishedAt: existing.publishedAt,
                  publishedBy: existing.publishedBy,
              })
            : seed;
        const directory = await saveBusinessDirectoryEntry(companyId, merged);
        await ensureOrgEntitySafe(companyId);

        const creds = discoverBrandPortalCredentials(companyId);
        report.push({
            companyId,
            name: brand.name,
            created,
            email: creds.email,
            password: creds.password,
            portalUrl: portalUrlForCompany(companyId),
            sarahDiscover: `https://sarah.ziricai.com/#discover-company/${companyId}`,
            knowledgeSeeded: boot.knowledgeSeeded,
            snId: directory.snId,
            countryCode,
        });
        console.log(`[ok] ${companyId} (${countryCode})`);
    }

    console.log(
        JSON.stringify(
            {
                gate: "INTL-DISCOVER-BRANDS",
                markets: INTL_DISCOVER_MARKET_CODES,
                count: report.length,
                brands: report,
            },
            null,
            2
        )
    );
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});