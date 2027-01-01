/**
 * SA / international Discover demo tenants: portal listing drafts must surface on Sarah Discover
 * (operators often save in the portal without a separate Publish step).
 */
import { getMarketNationalBrand } from "./marketNationalBrandCatalog.js";
import { isDiscoverDemoCoverUrl, isDiscoverListingMediaUrl } from "./discoverMediaPriority.js";
/** Keep in sync with networkProfileService PUBLIC_PROFILE_FIELDS */
const PORTAL_PUBLIC_PROFILE_FIELDS = Object.freeze([
    "displayName",
    "industry",
    "shortDescription",
    "location",
    "address",
    "logoUrl",
    "coverUrl",
    "tags",
    "categories",
    "languages",
    "serviceAreas",
    "hours",
    "contact",
    "geo",
    "gallery",
    "products",
]);

/**
 * @param {object|null|undefined} entry
 * @param {string} [companyId]
 */
export function isPortalSyncedDiscoverTenant(entry, companyId = "") {
    const id = String(companyId || entry?.companyId || "").trim();
    if (!id) return false;
    if (getMarketNationalBrand(id)) return true;
    if (entry?.verificationSummary?.source === "discover_demo_catalog") return true;
    if (String(entry?.listingAttribution || "").toLowerCase().includes("demo")) return true;
    if (entry?.seeded === true && /-za$/i.test(id)) return true;
    return false;
}

function preferDraftMedia(draftVal, publishedVal) {
    const d = String(draftVal || "").trim();
    if (!d) return false;
    if (isDiscoverListingMediaUrl(d)) return true;
    if (isDiscoverDemoCoverUrl(publishedVal) && !isDiscoverDemoCoverUrl(d)) return true;
    return false;
}

/**
 * Merge portal `draft` public fields onto the directory entry for Discover reads (demo tenants only).
 * @param {object|null|undefined} entry
 */
export function effectiveDiscoverDirectoryEntry(entry) {
    if (!entry || typeof entry !== "object") return entry;
    const companyId = entry.companyId;
    if (!isPortalSyncedDiscoverTenant(entry, companyId)) return entry;
    const draft = entry.draft;
    if (!draft || typeof draft !== "object" || Array.isArray(draft) || !Object.keys(draft).length) {
        return entry;
    }

    const out = { ...entry };
    for (const k of PORTAL_PUBLIC_PROFILE_FIELDS) {
        if (draft[k] === undefined || draft[k] === null) continue;

        if (k === "gallery") {
            if (Array.isArray(draft.gallery) && draft.gallery.length) out.gallery = draft.gallery;
            continue;
        }
        if (k === "products") {
            if (Array.isArray(draft.products) && draft.products.length) out.products = draft.products;
            continue;
        }
        if (k === "hours") {
            if (Array.isArray(draft.hours) && draft.hours.length) out.hours = draft.hours;
            continue;
        }
        if (k === "coverUrl" || k === "logoUrl") {
            if (preferDraftMedia(draft[k], entry[k])) out[k] = draft[k];
            continue;
        }
        const val = draft[k];
        if (typeof val === "string") {
            if (val.trim()) out[k] = val;
            continue;
        }
        if (val && typeof val === "object" && !Array.isArray(val)) {
            out[k] = val;
        }
    }
    return out;
}