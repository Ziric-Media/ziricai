/**
 * Unified product & pricing catalogue (R0) — in-memory seed from billingPlans + RS02–RS08 placeholders.
 */
import { BILLING_PLANS, getPlan } from "../platform/billingPlans.js";
import { REC_CAMPAIGN_PACKAGES } from "../recommendations/campaignConstants.js";

const CATALOGUE_VERSION_ID = "seed-r0-v1";

/** @type {Map<string, object>} */
const skuById = new Map();
/** @type {Map<string, object>} */
const templateById = new Map();

function centsFromPrice(price) {
    return Math.round(Number(price || 0) * 100);
}

function registerCompanyPlans() {
    for (const plan of Object.values(BILLING_PLANS)) {
        const skuId = `rs01.company.${plan.id}.zar.monthly`;
        const templateId = `ent.company.${plan.id}`;
        const limits = plan.limits || {};
        templateById.set(templateId, {
            templateId,
            accountType: "company",
            limits: { ...limits },
            features: {
                statusPublish: true,
                discoverListing: true,
            },
        });
        skuById.set(skuId, {
            skuId,
            productId: `rs01.company.${plan.id}`,
            revenueStreamId: "RS01",
            name: plan.label,
            description: plan.description || plan.tagline || "",
            accountTypes: ["company"],
            currency: plan.currency || "ZAR",
            amountCents: centsFromPrice(plan.price),
            billingPeriod: plan.billingCycle || "monthly",
            trialDays: plan.trialDays || null,
            entitlementTemplateId: templateId,
            public: plan.id !== "trial",
        });
    }
}

function registerSarahPlans() {
    const sarahTiers = [
        {
            id: "free",
            name: "Sarah Free",
            price: 0,
            dailyChats: 20,
            workTasksPerDay: 1,
            workConcurrentCap: 1,
            knowledgeBytes: 512 * 1024,
            monthlyCredits: 250,
            dailyCreditSoftCap: 50,
        },
        {
            id: "plus",
            name: "Sarah Plus",
            price: 5.99,
            dailyChats: 100,
            workTasksPerDay: 100,
            workConcurrentCap: 2,
            knowledgeBytes: 5 * 1024 * 1024,
            monthlyCredits: 2800,
            dailyCreditSoftCap: 400,
        },
        {
            id: "premium",
            name: "Sarah Premium",
            price: 10.99,
            dailyChats: 300,
            workTasksPerDay: 300,
            workConcurrentCap: 3,
            knowledgeBytes: 20 * 1024 * 1024,
            monthlyCredits: 5500,
            dailyCreditSoftCap: 800,
        },
        {
            id: "ultimate",
            name: "Sarah Ultimate",
            price: 21.99,
            dailyChats: 1000,
            workTasksPerDay: 1000,
            workConcurrentCap: 5,
            knowledgeBytes: 100 * 1024 * 1024,
            monthlyCredits: 11000,
            dailyCreditSoftCap: 1600,
        },
        {
            id: "professional",
            name: "Sarah Professional",
            price: 32.99,
            dailyChats: 1500,
            workTasksPerDay: 1500,
            workConcurrentCap: 6,
            knowledgeBytes: 150 * 1024 * 1024,
            monthlyCredits: 20000,
            dailyCreditSoftCap: 2400,
        },
        {
            id: "power",
            name: "Sarah Power",
            price: 48.99,
            dailyChats: 2000,
            workTasksPerDay: 2000,
            workConcurrentCap: 8,
            knowledgeBytes: 200 * 1024 * 1024,
            monthlyCredits: 36000,
            dailyCreditSoftCap: 3200,
        },
        {
            id: "flex",
            name: "Sarah Flex",
            price: 5.99,
            dailyChats: 3000,
            workTasksPerDay: 3000,
            workConcurrentCap: 10,
            knowledgeBytes: 200 * 1024 * 1024,
            monthlyCredits: 500_000,
            dailyCreditSoftCap: 50_000,
            flexUsageBilling: true,
        },
    ];
    for (const tier of sarahTiers) {
        const skuId = `rs02.sarah.${tier.id}.zar.monthly`;
        const templateId = `ent.sarah.${tier.id}`;
        templateById.set(templateId, {
            templateId,
            accountType: "consumer",
            sarahLimits: {
                dailyChats: tier.dailyChats,
                workTasksPerDay: tier.workTasksPerDay,
                workConcurrentCap: tier.workConcurrentCap,
                knowledgeBytes: tier.knowledgeBytes,
                premiumModels: tier.id !== "free",
                monthlyCredits: tier.monthlyCredits,
                dailyCreditSoftCap: tier.dailyCreditSoftCap,
            },
            features: {
                discoverAccess: true,
                statusAccess: true,
            },
        });
        skuById.set(skuId, {
            skuId,
            productId: `rs02.sarah.${tier.id}`,
            revenueStreamId: "RS02",
            name: tier.name,
            accountTypes: ["consumer"],
            currency: "USD",
            amountCents: centsFromPrice(tier.price),
            billingPeriod: "monthly",
            entitlementTemplateId: templateId,
            public: true,
        });
    }
}

function registerRecCampaignSkus() {
    for (const [skuId, pkg] of Object.entries(REC_CAMPAIGN_PACKAGES)) {
        skuById.set(skuId, {
            skuId,
            productId: "rs09.rec",
            revenueStreamId: "RS09",
            name: `Sarah Recommendations — ${pkg.name}`,
            description: `${pkg.monthlyAllowance} sponsored presentations per month · up to ${pkg.maxOfferings} offering(s)`,
            accountTypes: ["company"],
            currency: "ZAR",
            amountCents: pkg.amountCents,
            billingPeriod: "monthly",
            entitlementTemplateId: null,
            public: true,
            monthlyAllowance: pkg.monthlyAllowance,
            maxOfferings: pkg.maxOfferings,
        });
    }
}

function registerPlaceholderSkus() {
    const placeholders = [
        { skuId: "rs03.status.boost.starter.zar", revenueStreamId: "RS03", name: "Starter Boost", amountCents: 5000 },
        { skuId: "rs04.discover.featured.basic.zar.monthly", revenueStreamId: "RS04", name: "Featured Basic", amountCents: 19900 },
        {
            skuId: "rs06.credits.consumer.500.zar",
            revenueStreamId: "RS06",
            name: "500 AI Credits",
            amountCents: 9900,
            creditPackCredits: 500,
            public: true,
        },
        { skuId: "rs07.addon.whatsapp_business.zar.monthly", revenueStreamId: "RS07", name: "WhatsApp Business Add-on", amountCents: 29900 },
        { skuId: "rs08.service.standard_onboarding.zar", revenueStreamId: "RS08", name: "Standard onboarding", amountCents: 250000 },
    ];
    for (const p of placeholders) {
        skuById.set(p.skuId, {
            ...p,
            productId: p.skuId.split(".").slice(0, 3).join("."),
            accountTypes: p.revenueStreamId === "RS02" || p.skuId.includes("consumer") ? ["consumer"] : ["company"],
            currency: "ZAR",
            billingPeriod: p.skuId.includes("monthly") ? "monthly" : "once",
            entitlementTemplateId: null,
            public: p.public === true,
            creditPackCredits: Number(p.creditPackCredits) || 0,
        });
    }
}

/** @param {{ revenueStreamId?: string, creditPackCredits?: number, public?: boolean, accountTypes?: string[] }} sku */
export function isConsumerCreditPackSku(sku) {
    return Boolean(
        sku &&
            sku.revenueStreamId === "RS06" &&
            sku.public &&
            sku.accountTypes?.includes("consumer") &&
            Number(sku.creditPackCredits) > 0
    );
}

/**
 * @param {string} skuId
 */
export function getCreditPackCreditsForSku(skuId) {
    const sku = getCatalogueSku(skuId);
    return isConsumerCreditPackSku(sku) ? Number(sku.creditPackCredits) : 0;
}

let initialized = false;

function ensureCatalogue() {
    if (initialized) return;
    registerCompanyPlans();
    registerSarahPlans();
    registerPlaceholderSkus();
    registerRecCampaignSkus();
    initialized = true;
}

export function getCatalogueVersionId() {
    return CATALOGUE_VERSION_ID;
}

/**
 * @param {boolean} [publicOnly]
 */
export function listCatalogueSkus(publicOnly = false) {
    ensureCatalogue();
    const items = [...skuById.values()];
    return publicOnly ? items.filter((s) => s.public) : items;
}

/**
 * @param {string} skuId
 */
export function getCatalogueSku(skuId) {
    ensureCatalogue();
    return skuById.get(skuId) || null;
}

/**
 * @param {string} templateId
 */
export function getEntitlementTemplate(templateId) {
    ensureCatalogue();
    return templateById.get(templateId) || null;
}

/**
 * Resolve legacy plan for limit parity checks.
 * @param {string} planId
 */
export function getLegacyPlanDefinition(planId) {
    return getPlan(planId);
}
