/**
 * Shared helpers for Discover national-brand demo catalogs (mock cards + directory entries).
 */

const SARAH_APP_PUBLIC_ORIGIN = String(
    process.env.SARAH_APP_PUBLIC_ORIGIN || "https://sarah.ziricai.com"
).replace(/\/$/, "");

const PLACEHOLDER_COVER = "assets/discover/market-placeholder-cover.svg";
const PLACEHOLDER_LOGO = "assets/discover/market-placeholder-logo.svg";

/**
 * @param {string} companyId
 * @param {string} assetFile
 * @param {string} assetSubdir
 */
export function brandAssetPath(companyId, assetFile, assetSubdir) {
    return `assets/discover/${assetSubdir}/${companyId}-${assetFile}`;
}

/**
 * @param {object} brand
 * @param {{ countryCode: string, assetSubdir: string, usePlaceholderAssets?: boolean }} opts
 */
export function toDiscoverDirectoryEntry(brand, opts) {
    const { countryCode, assetSubdir, usePlaceholderAssets = false } = opts;
    const logoPath = usePlaceholderAssets
        ? PLACEHOLDER_LOGO
        : brandAssetPath(brand.companyId, "logo.png", assetSubdir);
    const coverPath = usePlaceholderAssets
        ? PLACEHOLDER_COVER
        : brandAssetPath(brand.companyId, "cover.jpg", assetSubdir);
    return {
        companyId: brand.companyId,
        discoverability: "public",
        displayName: brand.name,
        industry: brand.industry,
        location: brand.location || countryCode,
        address: brand.address || brand.location || countryCode,
        shortDescription: brand.shortDescription,
        tags: [...(brand.tags || []), brand.vertical],
        categories: [brand.vertical],
        country: countryCode,
        contact: brand.contact,
        hours: brand.hours || [],
        products: (brand.products || []).map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            price: p.price ?? "",
            imageUrl: p.imagePath && !usePlaceholderAssets
                ? `${SARAH_APP_PUBLIC_ORIGIN}/${brandAssetPath(brand.companyId, p.imagePath, assetSubdir)}`
                : `${SARAH_APP_PUBLIC_ORIGIN}/${PLACEHOLDER_COVER}`,
        })),
        logoUrl: `${SARAH_APP_PUBLIC_ORIGIN}/${logoPath}`,
        coverUrl: `${SARAH_APP_PUBLIC_ORIGIN}/${coverPath}`,
        verified: false,
        verificationSummary: {
            state: "unverified",
            checks: [],
            source: "discover_demo_catalog",
        },
        seeded: true,
        listingAttribution:
            "Discover demo listing based on public website information. Not an official endorsement.",
    };
}

/**
 * @param {object} brand
 * @param {{ countryCode: string, assetSubdir: string, usePlaceholderAssets?: boolean }} opts
 */
export function toMockDiscoverCard(brand, opts) {
    const { countryCode, assetSubdir, usePlaceholderAssets = false, usePlaceholderLogo = false } = opts;
    const logo = usePlaceholderAssets || usePlaceholderLogo
        ? PLACEHOLDER_LOGO
        : brandAssetPath(brand.companyId, "logo.png", assetSubdir);
    const cover = usePlaceholderAssets ? PLACEHOLDER_COVER : brandAssetPath(brand.companyId, "cover.jpg", assetSubdir);
    return {
        id: brand.companyId,
        companyId: brand.companyId,
        name: brand.name,
        categories: [brand.vertical],
        tags: [...(brand.tags || []), brand.name.toLowerCase()],
        categoryLabel: brand.categoryLabel,
        image: cover,
        imageFallback: logo,
        gallery: [cover, logo],
        products: (brand.products || []).map((p, idx) => {
            const productFile = p.imagePath || `product-${idx + 1}.jpg`;
            return {
                id: p.id,
                name: p.name,
                price: p.price ?? "",
                image: !usePlaceholderAssets ? brandAssetPath(brand.companyId, productFile, assetSubdir) : cover,
                description: p.description,
            };
        }),
        rating: brand.rating ?? 4.3,
        reviewCount: brand.reviewCount ?? 0,
        followerCount: brand.followerCount ?? 0,
        distanceKm: null,
        featured: Boolean(brand.featured),
        verified: false,
        address: brand.address || brand.location || countryCode,
        contact: brand.contact,
        description: brand.description,
        hours: brand.hours || [],
        chatId: null,
        live: true,
        demoListing: true,
        country: countryCode,
        marketCountry: countryCode,
    };
}