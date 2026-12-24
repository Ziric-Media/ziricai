/**
 * RS02 — consumer subscription record (sku + billing period). Checkout is self-serve when enabled.
 */
import { NETWORK_COLLECTIONS } from "../database/schema.js";
import { createNetworkCollection } from "../network/networkCollectionStore.js";
import { getCatalogueSku, getEntitlementTemplate } from "./catalogueService.js";
import { DEFAULT_CONSUMER_SKU } from "./legacyPlanAliases.js";
import { isConsumerSkuDowngrade } from "./consumerSkuTier.js";
import { getConsumerProfile, patchConsumerProfileCommercial } from "../users/consumerProfileService.js";

const col = createNetworkCollection(NETWORK_COLLECTIONS.CONSUMER_SUBSCRIPTIONS);

function err(status, code, message) {
    return Object.assign(new Error(message), { status, code });
}

function docId(uid) {
    return `csub_${uid}`;
}

function periodForMonthly(now = new Date()) {
    const start = new Date(now);
    const end = new Date(now);
    end.setUTCMonth(end.getUTCMonth() + 1);
    return { periodStart: start.toISOString(), periodEnd: end.toISOString() };
}

/** @param {string} uid */
export async function getConsumerSubscription(uid) {
    if (!uid) return null;
    let row = await col.get(docId(uid));
    if (!row) {
        const profile = await getConsumerProfile(uid).catch(() => null);
        const backupSku = String(profile?.commercial?.sarahSkuId || "").trim();
        const backupCatalogue = backupSku ? getCatalogueSku(backupSku) : null;
        if (backupSku && backupCatalogue && (backupCatalogue.amountCents || 0) > 0) {
            const recovered = {
                uid,
                skuId: backupSku,
                productId: backupCatalogue.productId,
                status: profile?.commercial?.planStatus === "past_due" ? "past_due" : "active",
                amountCents: backupCatalogue.amountCents,
                currency: backupCatalogue.currency || "ZAR",
                billingPeriod: backupCatalogue.billingPeriod || "monthly",
                ...periodForMonthly(),
                paymentReference: profile?.commercial?.paymentReference || null,
                grantedBy: profile?.commercial?.grantedBy || "profile_backup_recovery",
                recoveredFromProfile: true,
                updatedAt: new Date().toISOString(),
                schemaVersion: 1,
            };
            await col.put(docId(uid), recovered, { merge: false });
            row = recovered;
        }
    }
    if (!row) {
        return {
            uid,
            skuId: DEFAULT_CONSUMER_SKU,
            status: "free",
            ...periodForMonthly(),
        };
    }
    return row;
}

/**
 * @param {string} uid
 * @param {string} skuId
 */
export async function applyConsumerCheckout(uid, skuId, extra = {}) {
    if (!uid) throw err(401, "AUTH_REQUIRED", "Sign in required.");
    const sku = getCatalogueSku(String(skuId || "").trim());
    if (!sku || !sku.accountTypes?.includes("consumer") || !sku.public) {
        throw err(422, "SKU_INVALID", "Choose a valid Sarah plan.");
    }
    const existing = await col.get(docId(uid));
    const userConfirmedDowngrade = Boolean(extra.userConfirmedDowngrade);
    const allowDowngrade = Boolean(extra.allowDowngrade || userConfirmedDowngrade);
    if (existing?.skuId && existing.skuId !== sku.skuId) {
        if (isConsumerSkuDowngrade(existing.skuId, sku.skuId) && !allowDowngrade) {
            throw err(
                409,
                "SUBSCRIPTION_DOWNGRADE_BLOCKED",
                "Your plan cannot change to a lower tier without your explicit confirmation in Billing."
            );
        }
        const authorizedChange =
            Boolean(extra.paymentReference) ||
            Boolean(extra.grantedBy) ||
            userConfirmedDowngrade ||
            Boolean(extra.allowDowngrade);
        if (!authorizedChange) {
            throw err(
                409,
                "SUBSCRIPTION_CHANGE_UNAUTHORIZED",
                "Your Sarah plan can only change when you complete checkout or confirm it in Billing."
            );
        }
    }
    const period = periodForMonthly();
    const row = {
        uid,
        skuId: sku.skuId,
        productId: sku.productId,
        status: sku.amountCents > 0 ? "active" : "free",
        amountCents: sku.amountCents,
        currency: sku.currency || "ZAR",
        billingPeriod: sku.billingPeriod || "monthly",
        ...period,
        paymentProvider: extra.paymentProvider || null,
        paymentReference: extra.paymentReference || null,
        grantedBy: extra.grantedBy || existing?.grantedBy || null,
        grantedAt: extra.grantedAt || existing?.grantedAt || null,
        previousSkuId: existing?.skuId && existing.skuId !== sku.skuId ? existing.skuId : existing?.previousSkuId || null,
        updatedAt: new Date().toISOString(),
        schemaVersion: 1,
    };
    await col.put(docId(uid), row, { merge: false });
    await patchConsumerProfileCommercial(uid, {
        sarahSkuId: row.skuId,
        planStatus: row.status,
        paymentReference: row.paymentReference,
        grantedBy: row.grantedBy,
    }).catch((patchErr) => {
        console.warn("[consumerSubscription] commercial profile patch:", patchErr?.message || patchErr);
    });
    const template = sku.entitlementTemplateId ? getEntitlementTemplate(sku.entitlementTemplateId) : null;
    return {
        subscription: row,
        entitlement: template?.sarahLimits || null,
    };
}

/**
 * Ops / support grant (does not bypass downgrade rules when lowering tier).
 * @param {string} uid
 * @param {string} skuId
 * @param {object} [meta]
 */
export async function grantConsumerSubscription(uid, skuId, meta = {}) {
    return applyConsumerCheckout(uid, skuId, {
        paymentProvider: meta.paymentProvider || "manual_grant",
        paymentReference: meta.paymentReference || meta.reference || null,
        grantedBy: meta.grantedBy || "ops",
        grantedAt: new Date().toISOString(),
        allowDowngrade: Boolean(meta.allowDowngrade),
        userConfirmedDowngrade: Boolean(meta.userConfirmedDowngrade),
    });
}

/**
 * Payment dispute / chargeback — keep plan tier; do not silently downgrade to Free.
 * @param {string} uid
 * @param {{ paymentReference?: string, reason?: string }} [meta]
 */
export async function markConsumerSubscriptionPaymentDisputed(uid, meta = {}) {
    if (!uid) return null;
    const existing = await col.get(docId(uid));
    if (!existing) return null;
    const row = {
        ...existing,
        status: "past_due",
        paymentDisputedAt: new Date().toISOString(),
        paymentDisputeReference: meta.paymentReference || null,
        paymentDisputeReason: meta.reason || null,
        updatedAt: new Date().toISOString(),
    };
    await col.put(docId(uid), row, { merge: false });
    return row;
}

export function clearConsumerSubscriptionsForTests() {
    col.clearMemory();
}
