#!/usr/bin/env node
/**
 * Provision SA national brand tenants (Discover + portal + KB).
 *
 * Requires Firebase Admin + STORAGE_BACKEND=firestore (.env).
 *
 * Env:
 *   SA_BRANDS_ONLY=id1,id2  — subset (default: all)
 *   SA_BRANDS_SKIP_EXISTING=1 — skip provisionOperatorTenant if company exists
 *   DISCOVER_DEMO_OWNER_EMAIL — default discover+brands@ziricai.com (one owner for demo tenants)
 */
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { hasAdminCredentials, getStorageBackendName } from "../services/storage/storageAdapter.js";
import { provisionOperatorTenant } from "../services/platform/operatorTenantProvisionService.js";
import { getCompany } from "../services/tenants/companyService.js";
import {
    listSaNationalBrands,
    toDiscoverDirectoryEntry,
} from "../services/discover/saNationalBrandCatalog.js";
import { bootstrapSaNationalBrandProfile } from "../services/discover/saNationalBrandBootstrap.js";
import {
    getBusinessDirectoryEntry,
    hydrateBusinessDirectory,
    saveBusinessDirectoryEntry,
} from "../services/users/businessDirectoryService.js";
import { effectiveDiscoverDirectoryEntry } from "../services/discover/discoverPortalEntryMerge.js";
import { ensureOrgEntitySafe } from "../services/network/networkIdentityService.js";
import { portalUrlForCompany } from "../services/core/siteUrls.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(ROOT, ".env") });

async function main() {
    if (!hasAdminCredentials()) {
        console.error("NO_ADMIN_CREDENTIALS — configure Firebase Admin in .env");
        process.exit(2);
    }
    if (getStorageBackendName() !== "firestore") {
        console.warn("[sa-brands] STORAGE_BACKEND is not firestore");
    }

    const ownerEmail = String(process.env.DISCOVER_DEMO_OWNER_EMAIL || "discover+brands@ziricai.com")
        .trim()
        .toLowerCase();
    const only = String(process.env.SA_BRANDS_ONLY || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    const skipExisting = process.env.SA_BRANDS_SKIP_EXISTING === "1";

    let brands = listSaNationalBrands();
    if (only.length) {
        brands = brands.filter((b) => only.includes(b.companyId));
    }

    const report = [];

    for (const brand of brands) {
        const companyId = brand.companyId;
        let temporaryPassword = null;
        let created = false;

        if (skipExisting && (await getCompany(companyId))) {
            console.log(`[skip] ${companyId} exists`);
        } else if (await getCompany(companyId)) {
            console.log(`[exists] ${companyId} — directory + KB refresh`);
        } else {
            const result = await provisionOperatorTenant({
                companyId,
                name: brand.name,
                industry: brand.industry,
                ownerEmail,
                owner: "Discover Demo Owner",
                tenantClass: "DISCOVER DEMO",
                plan: "business",
                phone: brand.contact?.phone || "",
                email: brand.contact?.email || ownerEmail,
                website: brand.contact?.website || `https://${brand.websiteDomain}`,
                agentName: "Sarah",
                agentRole: "client_support",
                agentRoleLabel: "Company Sarah",
                personality: "professional",
                settings: {
                    discoverDemoListing: true,
                    marketplace: { enabled: true },
                },
            });
            temporaryPassword = result.owner?.temporaryPassword || null;
            created = true;
        }

        const boot = await bootstrapSaNationalBrandProfile(companyId);
        await hydrateBusinessDirectory({ force: true });
        const existing = getBusinessDirectoryEntry(companyId);
        const seed = toDiscoverDirectoryEntry(brand);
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

        report.push({
            companyId,
            name: brand.name,
            created,
            temporaryPassword: created ? temporaryPassword : null,
            portalUrl: portalUrlForCompany(companyId),
            sarahDiscover: `https://sarah.ziricai.com/#discover/${companyId}`,
            knowledgeSeeded: boot.knowledgeSeeded,
            snId: directory.snId,
        });
    }

    console.log(JSON.stringify({ gate: "SA-DISCOVER-BRANDS", count: report.length, brands: report }, null, 2));
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});