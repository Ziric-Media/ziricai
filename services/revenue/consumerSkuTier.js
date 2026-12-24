/**
 * RS02 — consumer Sarah plan tier rank (for downgrade guards).
 */
import { DEFAULT_CONSUMER_SKU } from "./legacyPlanAliases.js";

const TIER_ORDER = Object.freeze({
    free: 0,
    plus: 1,
    premium: 2,
    ultimate: 3,
    professional: 4,
    power: 5,
    flex: 6,
});

/**
 * @param {string} [skuId]
 * @returns {number}
 */
export function consumerSkuTierRank(skuId) {
    const id = String(skuId || DEFAULT_CONSUMER_SKU).toLowerCase();
    for (const [tier, rank] of Object.entries(TIER_ORDER)) {
        if (id.includes(`.${tier}.`)) return rank;
    }
    return id.includes("free") ? 0 : 0;
}

/**
 * @param {string} fromSkuId
 * @param {string} toSkuId
 */
export function isConsumerSkuDowngrade(fromSkuId, toSkuId) {
    return consumerSkuTierRank(toSkuId) < consumerSkuTierRank(fromSkuId);
}

export const CONSUMER_ULTIMATE_SKU = "rs02.sarah.ultimate.zar.monthly";
export const CONSUMER_FLEX_SKU = "rs02.sarah.flex.zar.monthly";