/**
 * SARAH-COST-02 — per-turn research budgets by question depth.
 */
import { messageLooksLikeMusicIntelligence } from "../openWeb/musicIntelligenceQueryExpansion.js";
import { messageLooksLikeLocalServiceDiscovery } from "../openWeb/localServiceQueryExpansion.js";
import { messageLooksLikeEntityResearch } from "../openWeb/entityResearchQueryExpansion.js";
import { getPersonalSarahTurnUsageCollector } from "./personalSarahTurnUsage.js";

/** @typedef {'light'|'standard'|'deep'} ResearchDepth */

const LIMITS = {
    light: {
        maxNetworkSearches: 2,
        maxPageReads: 1,
        maxToolRounds: 2,
        maxModelRounds: 2,
        maxPrefetchChars: 8_000,
    },
    standard: {
        maxNetworkSearches: 4,
        maxPageReads: 3,
        maxToolRounds: 4,
        maxModelRounds: 4,
        maxPrefetchChars: 16_000,
    },
    deep: {
        maxNetworkSearches: 8,
        maxPageReads: 4,
        maxToolRounds: 6,
        maxModelRounds: 5,
        maxPrefetchChars: 24_000,
    },
};

const DEEP_RE =
    /\b(chart|trending|top(?:ping)?|streaming|research|compare|comprehensive|overview|who is|how much|where can|gospel|election|coalition)\b/i;

/**
 * @param {string} message
 * @param {Array<{ role?: string, content?: string }>} [history]
 * @returns {ResearchDepth}
 */
export function classifyResearchDepth(message = "", history = []) {
    const blob = `${(history || []).slice(-4).map((t) => t.content).join(" ")} ${message}`.trim();
    if (messageLooksLikeMusicIntelligence(message, blob)) return "deep";
    if (messageLooksLikeLocalServiceDiscovery(message, blob)) return "deep";
    if (messageLooksLikeEntityResearch(message) && blob.length > 40) return "standard";
    if (DEEP_RE.test(blob) && blob.length > 35) return "deep";
    if (blob.length < 28 && !/\?/.test(message)) return "light";
    if (blob.length > 120 || /\bexplain\b|\bdetail\b|\bstep by step\b/i.test(blob)) return "standard";
    return "light";
}

export function limitsForResearchDepth(depth) {
    return LIMITS[depth] || LIMITS.standard;
}

export class PersonalSarahTurnResearchBudget {
    /** @param {ResearchDepth} depth */
    constructor(depth = "standard") {
        this.depth = depth;
        const lim = limitsForResearchDepth(depth);
        this.maxNetworkSearches = lim.maxNetworkSearches;
        this.maxPageReads = lim.maxPageReads;
        this.maxToolRounds = lim.maxToolRounds;
        this.maxModelRounds = lim.maxModelRounds;
        this.maxPrefetchChars = lim.maxPrefetchChars;
        this.networkSearches = 0;
        this.pageReads = 0;
        this.toolRounds = 0;
        this.budgetBlockedSearches = 0;
        this.budgetBlockedPages = 0;
    }

    tryConsumeNetworkSearch() {
        if (this.networkSearches >= this.maxNetworkSearches) {
            this.budgetBlockedSearches += 1;
            return false;
        }
        this.networkSearches += 1;
        return true;
    }

    tryConsumePageRead() {
        if (this.pageReads >= this.maxPageReads) {
            this.budgetBlockedPages += 1;
            return false;
        }
        this.pageReads += 1;
        return true;
    }

    tryConsumeToolRound() {
        if (this.toolRounds >= this.maxToolRounds) {
            return false;
        }
        this.toolRounds += 1;
        return true;
    }

    toRecord() {
        return {
            depth: this.depth,
            maxNetworkSearches: this.maxNetworkSearches,
            maxPageReads: this.maxPageReads,
            networkSearches: this.networkSearches,
            pageReads: this.pageReads,
            toolRounds: this.toolRounds,
            budgetBlockedSearches: this.budgetBlockedSearches,
            budgetBlockedPages: this.budgetBlockedPages,
        };
    }
}

/**
 * @param {string} message
 * @param {Array<{ role?: string, content?: string }>} [history]
 */
export function attachTurnResearchBudget(message, history = []) {
    const collector = getPersonalSarahTurnUsageCollector();
    if (!collector) return null;
    const depth = classifyResearchDepth(message, history);
    collector.researchBudget = new PersonalSarahTurnResearchBudget(depth);
    collector.researchDepth = depth;
    return collector.researchBudget;
}

/** @returns {PersonalSarahTurnResearchBudget|null} */
export function getPersonalSarahTurnResearchBudget() {
    return getPersonalSarahTurnUsageCollector()?.researchBudget || null;
}