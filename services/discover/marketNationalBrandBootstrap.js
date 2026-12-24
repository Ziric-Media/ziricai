/**
 * Seed company profile + Knowledge Centre for national brand Discover tenants (any market).
 */
import { updateCompany } from "../tenants/companyService.js";
import { saveKnowledgeDocument } from "../tenants/knowledgeService.js";
import { getSaNationalBrand, buildBrandKnowledgeDocuments } from "./saNationalBrandCatalog.js";
import { getIntlMarketNationalBrand } from "./marketNationalBrandCatalog.js";
import { discoverBrandSlugFromCompanyId } from "./discoverBrandCredentials.js";

/**
 * @param {string} companyId
 */
export function getAnyNationalBrandRecord(companyId) {
    return getSaNationalBrand(companyId) || getIntlMarketNationalBrand(companyId);
}

/**
 * @param {string} companyId
 */
export async function bootstrapMarketNationalBrandProfile(companyId) {
    const brand = getAnyNationalBrandRecord(companyId);
    if (!brand) {
        throw Object.assign(new Error(`Unknown national brand companyId: ${companyId}`), { status: 400 });
    }

    await updateCompany(companyId, {
        name: brand.name,
        industry: brand.industry,
        phone: brand.contact?.phone || "",
        email: brand.contact?.email || `discover+${discoverBrandSlugFromCompanyId(companyId)}@ziricai.com`,
        website: brand.contact?.website || (brand.websiteDomain ? `https://${brand.websiteDomain}` : ""),
        address: brand.address || brand.location || brand.country || "",
        settings: {
            discoverDemoListing: true,
            marketplace: { enabled: true },
        },
    });

    const seeded = [];
    for (const doc of buildBrandKnowledgeDocuments(brand)) {
        const saved = await saveKnowledgeDocument({
            companyId,
            id: doc.id,
            title: doc.title,
            type: doc.type,
            content: doc.content,
            status: "active",
        });
        seeded.push(saved.id || doc.id);
    }
    return { companyId, knowledgeSeeded: seeded };
}