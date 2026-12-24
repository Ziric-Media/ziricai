import assert from "node:assert/strict";
import {
    clearConsumerSubscriptionsForTests,
    applyConsumerCheckout,
    getConsumerSubscription,
} from "../services/revenue/consumerSubscriptionService.js";

clearConsumerSubscriptionsForTests();
const uid = "downgrade-guard-test";

await applyConsumerCheckout(uid, "rs02.sarah.ultimate.zar.monthly", {
    paymentReference: "test_ultimate",
});

let blocked = false;
try {
    await applyConsumerCheckout(uid, "rs02.sarah.free.zar.monthly");
} catch (err) {
    blocked = err.code === "SUBSCRIPTION_DOWNGRADE_BLOCKED";
}
assert.equal(blocked, true, "free checkout must not downgrade paid without confirmation");

await applyConsumerCheckout(uid, "rs02.sarah.free.zar.monthly", { userConfirmedDowngrade: true });
const sub = await getConsumerSubscription(uid);
assert.equal(sub.skuId, "rs02.sarah.free.zar.monthly");

clearConsumerSubscriptionsForTests();
const uid2 = "unauthorized-change-test";
await applyConsumerCheckout(uid2, "rs02.sarah.plus.zar.monthly", { paymentReference: "pay_plus" });
let unauthorized = false;
try {
    await applyConsumerCheckout(uid2, "rs02.sarah.premium.zar.monthly");
} catch (err) {
    unauthorized = err.code === "SUBSCRIPTION_CHANGE_UNAUTHORIZED";
}
assert.equal(unauthorized, true, "plan tier must not change without checkout/grant/confirmation");

console.log("rs02-subscription-downgrade-guard: ok");