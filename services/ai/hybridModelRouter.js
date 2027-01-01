/**
 * Hybrid intelligence router — single selection path for all Sarah surfaces.
 * Builds on SARAH-COST-04 (economy simple turns); does not replace entitlement tier policy.
 */
import { classifyResearchDepth } from "../sarah/personal/personalSarahResearchBudget.js";
import {
    INTELLIGENCE_TIER,
    getTierModelIds,
    modelIdForIntelligenceTier,
} from "./hybridModelCatalog.js";
import { isSimplePersonalSarahTurn } from "../sarah/personal/personalSarahTurnSignals.js";

export const HYBRID_MODULE = Object.freeze({
    PERSONAL_SARAH: "personal_sarah",
    COMPANY_SARAH: "company_sarah",
    SARAH_FINANCE: "sarah_finance",
    SARAH_OPS: "sarah_ops",
    SARAH_HR: "sarah_hr",
    SARAH_ADMIN: "sarah_admin",
    SARAH_LEARNING: "sarah_learning",
    SARAH_NEWS: "sarah_news",
    SARAH_NETWORK: "sarah_network",
    SARAH_WORK: "sarah_work",
    SARAH_CALL: "sarah_call",
    WHATSAPP: "whatsapp",
    SHARED_OPENAI: "shared_openai",
});

const FINANCE_ADVANCED_RE =
    /\b(collections?|receivable|cash flow|forecast|variance|reconcile|balance sheet|p&l|profit and loss|audit)\b/i;

const WORK_ADVANCED_RE = /\b(report|analysis|comprehensive|multi-?step|legal|financial model)\b/i;

/**
 * @param {IntelligenceTier} current
 * @param {IntelligenceTier} min
 */
function maxTier(current, min) {
    const rank = { economy: 0, everyday: 1, advanced: 2 };
    return rank[min] > rank[current] ? min : current;
}

/**
 * @typedef {object} HybridRouteRequest
 * @property {string} module
 * @property {string} [taskKind]
 * @property {string} [message]
 * @property {Array<{ role?: string, content?: string }>} [history]
 * @property {string} [researchDepth]
 * @property {{ modelId: string, tier: string, maxCompletionTokens?: number }} [modelPolicy]
 * @property {boolean} [financeSarah]
 * @property {boolean} [requiresTools]
 * @property {IntelligenceTier} [minIntelligenceTier]
 * @property {IntelligenceTier} [forceIntelligenceTier]
 */

/**
 * Deterministic hybrid model selection.
 * @param {HybridRouteRequest} req
 */
export function resolveHybridModelRoute(req) {
    const module = req.module || HYBRID_MODULE.SHARED_OPENAI;
    const taskKind = String(req.taskKind || "chat_turn").trim();
    const message = String(req.message || "");
    const history = req.history || [];
    const researchDepth =
        req.researchDepth ||
        (module === HYBRID_MODULE.PERSONAL_SARAH || module === HYBRID_MODULE.SARAH_LEARNING
            ? classifyResearchDepth(message, history)
            : "standard");

    const tierIds = getTierModelIds();
    let intelligenceTier = INTELLIGENCE_TIER.EVERYDAY;
    let routing = "everyday_default";
    let routingReason = "Default everyday intelligence for standard Sarah tasks.";

    if (req.forceIntelligenceTier) {
        intelligenceTier = req.forceIntelligenceTier;
        routing = "forced_tier";
        routingReason = `Explicit forceIntelligenceTier=${req.forceIntelligenceTier}`;
    } else if (taskKind === "classification" || taskKind === "short_summary") {
        intelligenceTier = INTELLIGENCE_TIER.ECONOMY;
        routing = "task_kind_economy";
        routingReason = `taskKind=${taskKind}`;
    } else if (taskKind === "news_rewrite") {
        intelligenceTier =
            String(process.env.SARAH_NEWS_LLM_INTELLIGENCE_TIER || "economy").toLowerCase() === "advanced"
                ? INTELLIGENCE_TIER.ADVANCED
                : INTELLIGENCE_TIER.ECONOMY;
        routing = "sarah_news_rewrite";
        routingReason = "Sarah News editorial rewrite tier";
    } else if (module === HYBRID_MODULE.WHATSAPP && isSimplePersonalSarahTurn(message, history, { researchDepth: "light" })) {
        intelligenceTier = INTELLIGENCE_TIER.ECONOMY;
        routing = "whatsapp_simple";
        routingReason = "Short inbound WhatsApp turn";
    } else if (researchDepth === "deep") {
        intelligenceTier = INTELLIGENCE_TIER.ADVANCED;
        routing = "research_deep";
        routingReason = "Deep research depth (COST-02)";
    } else if (researchDepth === "standard") {
        intelligenceTier = INTELLIGENCE_TIER.EVERYDAY;
        routing = "research_standard";
        routingReason = "Standard research depth";
    }

    if (req.financeSarah && FINANCE_ADVANCED_RE.test(message)) {
        intelligenceTier = maxTier(intelligenceTier, INTELLIGENCE_TIER.ADVANCED);
        routing = "finance_complex";
        routingReason = "Finance Sarah complex analysis pattern";
    }

    if (module === HYBRID_MODULE.SARAH_WORK || taskKind.startsWith("work_")) {
        if (WORK_ADVANCED_RE.test(message) || taskKind === "work_draft" || taskKind === "work_quality") {
            intelligenceTier = maxTier(intelligenceTier, INTELLIGENCE_TIER.ADVANCED);
            routing = routing === "everyday_default" ? "sarah_work_advanced" : routing;
            routingReason = "Sarah Work multi-step deliverable";
        }
    }

    const policy = req.modelPolicy;
    if (policy?.tier === "ops_override" && tierIds.opsOverride) {
        return {
            modelId: tierIds.opsOverride,
            intelligenceTier: INTELLIGENCE_TIER.ADVANCED,
            routing: "ops_override",
            routingReason: "OPENAI_MODEL env override",
            module,
            taskKind,
            researchDepth,
            auditable: { policyTier: policy.tier },
        };
    }

    if (policy && (policy.tier === "premium" || policy.tier === "ops_override")) {
        if (isSimplePersonalSarahTurn(message, history, { researchDepth })) {
            return {
                modelId: modelIdForIntelligenceTier(INTELLIGENCE_TIER.ECONOMY),
                intelligenceTier: INTELLIGENCE_TIER.ECONOMY,
                routing: "economy_simple_turn",
                routingReason: "SARAH-COST-04 simple premium-tier greeting",
                module,
                taskKind,
                researchDepth,
                auditable: { policyTier: policy.tier },
            };
        }
        intelligenceTier = maxTier(intelligenceTier, INTELLIGENCE_TIER.ADVANCED);
        routing = "premium_complex";
        routingReason = "Premium entitlement — complex turn keeps advanced model";
        return {
            modelId: policy.modelId || modelIdForIntelligenceTier(INTELLIGENCE_TIER.ADVANCED),
            intelligenceTier,
            routing,
            routingReason,
            module,
            taskKind,
            researchDepth,
            auditable: { policyTier: policy.tier },
        };
    }

    if (policy?.tier === "default") {
        intelligenceTier = maxTier(intelligenceTier, INTELLIGENCE_TIER.EVERYDAY);
        if (researchDepth === "deep") {
            intelligenceTier = maxTier(intelligenceTier, INTELLIGENCE_TIER.EVERYDAY);
            routing = "default_tier_deep_on_everyday";
            routingReason =
                "Default plan: deep research uses everyday model (upgrade for advanced reasoning)";
        }
    }

    if (req.minIntelligenceTier) {
        const before = intelligenceTier;
        intelligenceTier = maxTier(intelligenceTier, req.minIntelligenceTier);
        if (before !== intelligenceTier) {
            routing = "min_tier_floor";
            routingReason = `minIntelligenceTier=${req.minIntelligenceTier}`;
        }
    }

    const modelId = modelIdForIntelligenceTier(intelligenceTier);

    return {
        modelId,
        intelligenceTier,
        routing,
        routingReason,
        module,
        taskKind,
        researchDepth,
        auditable: {
            policyTier: policy?.tier || null,
            requiresTools: Boolean(req.requiresTools),
        },
    };
}

/**
 * Company / portal Sarah — one entry for Finance, Ops, HR, Admin surfaces.
 * @param {{ message: string, history?: object[], ctx: { financeSarah?: boolean, hrSarah?: boolean, adminSarah?: boolean, surface?: string } }} input
 */
export function resolveCompanySarahModelRoute(input) {
    const ctx = input.ctx || {};
    let module = HYBRID_MODULE.COMPANY_SARAH;
    if (ctx.financeSarah) module = HYBRID_MODULE.SARAH_FINANCE;
    else if (ctx.hrSarah) module = HYBRID_MODULE.SARAH_HR;
    else if (ctx.adminSarah) module = HYBRID_MODULE.SARAH_ADMIN;
    else if (String(ctx.surface || "").includes("ops")) module = HYBRID_MODULE.SARAH_OPS;

    return resolveHybridModelRoute({
        module,
        taskKind: "company_chat",
        message: input.message,
        history: input.history,
        financeSarah: Boolean(ctx.financeSarah),
        requiresTools: true,
        minIntelligenceTier: ctx.financeSarah ? INTELLIGENCE_TIER.EVERYDAY : INTELLIGENCE_TIER.EVERYDAY,
    });
}