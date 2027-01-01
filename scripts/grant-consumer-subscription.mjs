#!/usr/bin/env node
/**
 * Grant / restore a consumer Sarah subscription (ops).
 *
 *   railway run node scripts/grant-consumer-subscription.mjs --email=spencer@ziricai.com --sku=rs02.sarah.ultimate.zar.monthly
 *   railway run node scripts/grant-consumer-subscription.mjs --uid=FIREBASE_UID --sku=rs02.sarah.ultimate.zar.monthly
 */
import admin from "firebase-admin";
import { getAdminFirestore, hasAdminCredentials } from "../services/database/firestoreAdmin.js";
import { bootstrapEnv } from "../services/env/startupEnv.js";

bootstrapEnv();
import { grantConsumerSubscription, getConsumerSubscription } from "../services/revenue/consumerSubscriptionService.js";
import { CONSUMER_ULTIMATE_SKU } from "../services/revenue/consumerSkuTier.js";

function parseArg(name) {
    const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
    return hit ? hit.slice(name.length + 3) : "";
}

async function resolveUid() {
    const uid = parseArg("uid") || process.env.CONSUMER_UID || "";
    if (uid) return uid;
    const email = (parseArg("email") || process.env.CONSUMER_EMAIL || "").trim().toLowerCase();
    if (!email) {
        throw new Error("Provide --uid= or --email= (or CONSUMER_UID / CONSUMER_EMAIL)");
    }
    const user = await admin.auth().getUserByEmail(email);
    return user.uid;
}

async function main() {
    if (!hasAdminCredentials()) {
        throw new Error("Firebase Admin credentials required (Railway production or local service account).");
    }
    getAdminFirestore();
    const sku = parseArg("sku") || process.env.CONSUMER_SKU || CONSUMER_ULTIMATE_SKU;
    const uid = await resolveUid();
    const before = await getConsumerSubscription(uid);
    const applied = await grantConsumerSubscription(uid, sku, {
        grantedBy: parseArg("by") || "ops_script",
        paymentReference: parseArg("ref") || `grant_${Date.now()}`,
    });
    const after = await getConsumerSubscription(uid);
    console.log(
        JSON.stringify(
            {
                ok: true,
                uid,
                sku,
                before: before?.skuId,
                after: after?.skuId,
                status: after?.status,
                subscription: applied.subscription,
            },
            null,
            2
        )
    );
}

main().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
});