/**
 * Portal login pattern for Discover demo catalogue tenants (SA + international).
 * Email:    discover+{slug}@ziricai.com
 * Password: {slug}@2026  (slug = company id without trailing -{country} code, e.g. fairprice-sg → fairprice)
 */

/**
 * @param {string} companyId
 */
export function discoverBrandSlugFromCompanyId(companyId) {
    return String(companyId || "")
        .replace(/-[a-z]{2}$/i, "")
        .trim();
}

/**
 * @param {string} companyId
 */
export function discoverBrandPortalCredentials(companyId) {
    const slug = discoverBrandSlugFromCompanyId(companyId);
    return {
        slug,
        email: `discover+${slug}@ziricai.com`,
        password: `${slug}@2026`,
    };
}