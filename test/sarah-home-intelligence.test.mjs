process.env.STORAGE_BACKEND = "memory";

import assert from "node:assert/strict";
import { getSarahHomeCards } from "../services/sarah/home/sarahHomeIntelligenceService.js";
import { setSarahNewsProfile } from "../services/sarah/news/sarahNewsProfileService.js";
import { bootstrapConsumerProfile } from "../services/users/consumerProfileService.js";
import { createPersonalSarahSession } from "../services/sarah/personal/personalSarahSessionStore.js";

const uid = "u-shi-1";

await bootstrapConsumerProfile(uid, {
    firstName: "Spencer",
    lastName: "Gore",
    preferredName: "Spencer",
    city: "Johannesburg",
    country: "ZA",
});

await setSarahNewsProfile(uid, {
    regions: ["world"],
    interests: ["business"],
    briefings: { morning: true, lunch: true, evening: true },
    breaking: false,
});

const chatNew = await getSarahHomeCards(uid, { mode: "chat" });
assert.ok(chatNew.cards.length <= 4);
assert.ok(chatNew.greeting);
assert.equal(chatNew.mode, "chat");
assert.ok(chatNew.cards.some((c) => c.id === "onboard_meet_sarah"));

await createPersonalSarahSession(uid, { mode: "chat", title: "Test chat" });
const chat = await getSarahHomeCards(uid, { mode: "chat" });
assert.equal(chat.cards.length, 4);
assert.equal(chat.cards[0].id, "home_panel_news");
assert.equal(chat.cards[1].id, "home_panel_tasks");
assert.equal(chat.cards[2].id, "home_panel_network");
assert.equal(chat.cards[3].id, "home_panel_learning");
assert.equal(chat.cards[0].lines.length, 2);
assert.equal(chat.cards[1].lines.length, 4);

const work = await getSarahHomeCards(uid, { mode: "work" });
assert.equal(work.mode, "work");
assert.equal(work.cards.length, 4);
assert.equal(work.cards[3].id, "home_panel_work_new");
assert.equal(work.cards[0].lines.length, 4);

const dismissed = await getSarahHomeCards(uid, { mode: "chat", dismissedCardIds: ["chat_insights"] });
assert.ok(!dismissed.cards.some((c) => c.id === "chat_insights"));

const withNews = await getSarahHomeCards(uid, { mode: "chat" });
assert.equal(withNews.signals?.newsConfigured, true);
assert.equal(withNews.cards[0].id, "home_panel_news");
assert.equal(withNews.cards[0].lines.length, 2);

console.log("sarah-home-intelligence.test.mjs: ok");
