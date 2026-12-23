/**
 * Which Discover cover/gallery URL to show: portal uploads beat catalog demo art (picsum / *-brands/*).
 */
import { discoverBrandAssetsReady } from "./discoverBrandAssetPaths.js";
import { nationalBrandAssetSubdir } from "./marketNationalBrandCatalog.js";

const SARAH_APP_PUBLIC_ORIGIN = String(
    process.env.SARAH_APP_PUBLIC_ORIGIN || "https://sarah.ziricai.com"
).replace(/\/$/, "");

/** Bust long-lived CDN cache when national-brand cover JPGs are replaced in-repo. */
const DISCOVER_BRAND_COVER_CACHE_BUST = "20251223-spencer-banners";

/** @param {string|null|undefined} url */
export function isDiscoverListingMediaUrl(url) {
    return /\/api\/network\/v1\/listing-media\//i.test(String(url || ""));
}

/** @param {string|null|undefined} url */
export function isDiscoverDemoCoverUrl(url) {
    const u = String(url || "").trim();
    if (!u) return true;
    if (/market-placeholder-(cover|logo)\.svg/i.test(u)) return true;
    if (/picsum\.photos/i.test(u)) return true;
    return false;
}

/**
 * @param {{ coverUrl?: string|null, gallery?: object[]|null, companyId?: string|null }} entry
 * @param {{ publicOrigin?: string }} [opts]
 */
export function pickBestDiscoverCoverUrl(entry, opts = {}) {
    const companyId = entry?.companyId || null;
    const origin = String(opts.publicOrigin || SARAH_APP_PUBLIC_ORIGIN).replace(/\/$/, "");
    /** @type {string[]} */
    const candidates = [];
    const add = (u) => {
        const v = String(u || "").trim();
        if (v) candidates.push(v);
    };
    add(entry?.coverUrl);
    for (const row of Array.isArray(entry?.gallery) ? entry.gallery : []) {
        add(row?.imageUrl || (typeof row === "string" ? row : null));
    }

    const portal = candidates.find(isDiscoverListingMediaUrl);
    if (portal) return portal;

    const tenantCustom = candidates.find((u) => !isDiscoverDemoCoverUrl(u));
    if (tenantCustom) return tenantCustom;

    if (companyId) {
        const subdir = nationalBrandAssetSubdir(companyId);
        if (subdir && discoverBrandAssetsReady(companyId, subdir)) {
            return `${origin}/assets/discover/${subdir}/${companyId}-cover.jpg?v=${encodeURIComponent(DISCOVER_BRAND_COVER_CACHE_BUST)}`;
        }
    }

    return entry?.coverUrl || null;
}