/**
 * Seed company profile + Knowledge Centre for SA national brand Discover tenants.
 */
import { updateCompany } from "../tenants/companyService.js";
import { saveKnowledgeDocument } from "../tenants/knowledgeService.js";
import { getSaNationalBrand, buildBrandKnowledgeDocuments } from "./saNationalBrandCatalog.js";

/**
 * @param {string} companyId
 */
export async function bootstrapSaNationalBrandProfile(companyId) {
    const brand = getSaNationalBrand(companyId);
    if (!brand) {
        throw Object.assign(new Error(`Unknown SA brand companyId: ${companyId}`), { status: 400 });
    }

    await updateCompany(companyId, {
        name: brand.name,
        industry: brand.industry,
        phone: brand.contact?.phone || "",
        email: brand.contact?.email || `discover+${companyId}@ziricai.com`,
        website: brand.contact?.website || `https://${brand.websiteDomain}`,
        address: brand.address || brand.location || "South Africa",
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