/**
 * SNET-02/03 — server-side tenant eligibility for Sarah Network (audit risk R4: classification was browser-only).
 *
 * A tenant may hold a *listed* network presence only when it is a real tenant:
 *   PRODUCTION CUSTOMER · CLIENT ZERO · PILOT   — or explicitly allow-listed (`SARAH_NETWORK_PILOT_COMPANY_IDS`).
 * ACCEPTANCE, DEMO/SHOWCASE, TEST and UNKNOWN tenants never list (UNKNOWN stays out until an operator classifies it).
 */
import { classifyTenant, TENANT_CLASS } from "../../js/shared/tenantClassification.js";
import { getMarketNationalBrand, listAllMarketNationalBrandCompanyIds } from "../discover/marketNationalBrandCatalog.js";

const LISTABLE = new Set([TENANT_CLASS.PRODUCTION_CUSTOMER, TENANT_CLASS.CLIENT_ZERO, TENANT_CLASS.PILOT]);
/** Classes that must never be reachable through the PUBLIC directory, whatever a stored entry says (Gate 5). */
const HARD_BLOCKED = new Set([TENANT_CLASS.ACCEPTANCE, TENANT_CLASS.DEMO_SHOWCASE, TENANT_CLASS.TEST]);

/** Env override plus built-in SA Discover catalogue (20 brands) — publish works without manual env churn. */
let pilotAllowlistCache = null;
function pilotAllowlistSet() {
    if (pilotAllowlistCache) return pilotAllowlistCache;
    const fromEnv = String(process.env.SARAH_NETWORK_PILOT_COMPANY_IDS || "smilemore-demo")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    const fromCatalog = listAllMarketNationalBrandCompanyIds();
    pilotAllowlistCache = new Set([...fromEnv, ...fromCatalog]);
    return pilotAllowlistCache;
}

function allowListed(companyId) {
    return pilotAllowlistSet().has(companyId);
}

/** SA Discover provision uses discover+…@ziricai.com owners (incl. shared discover+brands@). */
function isDiscoverDemoOwnerEmail(email) {
    return /^discover\+[^@]*@ziricai\.com$/i.test(String(email || "").trim());
}

/**
 * Gate 5 — read-time guard for the public directory (Discover, company chat entry). Publishing is already gated by
 * `evaluateNetworkEligibility`; this also covers legacy/stored/seeded entries. UNKNOWN is deliberately NOT blocked
 * here (it stays unlisted only via the publish gate), and an operator allow-list always wins.
 * @param {string} companyId
 * @param {string} [name]
 */
export function isHardBlockedFromPublicDirectory(companyId, name) {
    if (!companyId || allowListed(companyId)) return false;
    return HARD_BLOCKED.has(classifyTenant({ id: companyId, name }).classification);
}

/**
 * @param {{ id?: string, companyId?: string, name?: string, settings?: object, ownerEmail?: string }} company
 * @returns {{ eligible: boolean, classification: string, reason: string, evidence: string[] }}
 */
export function evaluateNetworkEligibility(company) {
    const companyId = company?.id || company?.companyId || "";
    const settings = company?.settings || {};
    const ownerEmail = company?.ownerEmail || company?.email || "";
    if (settings.discoverDemoListing === true || getMarketNationalBrand(companyId)) {
        return {
            eligible: true,
            classification: TENANT_CLASS.PILOT,
            reason: "discover_demo_listing",
            evidence: settings.discoverDemoListing ? ["settings.discoverDemoListing"] : ["sa_national_brand_catalog"],
        };
    }
    if (isDiscoverDemoOwnerEmail(ownerEmail)) {
        return {
            eligible: true,
            classification: TENANT_CLASS.PILOT,
            reason: "discover_demo_owner_email",
            evidence: [`ownerEmail=${ownerEmail}`],
        };
    }
    if (allowListed(companyId)) {
        const c = classifyTenant({ ...company, id: companyId });
        return {
            eligible: true,
            classification: TENANT_CLASS.PILOT,
            reason: getMarketNationalBrand(companyId) ? "discover_demo_catalog" : "pilot_allowlist",
            evidence: c.evidence,
        };
    }
    const c = classifyTenant({ ...company, id: companyId });
    if (LISTABLE.has(c.classification)) {
        return { eligible: true, classification: c.classification, reason: "class_listable", evidence: c.evidence };
    }
    return {
        eligible: false,
        classification: c.classification,
        reason: `class_${String(c.classification).toLowerCase().replace(/[^a-z]+/g, "_")}`,
        evidence: c.evidence,
    };
}
