/**
 * SN-ADS — Sarah News sponsored placements (Mission Control managed).
 */
import { randomUUID } from "node:crypto";
import { PLATFORM_GOVERNANCE } from "../../database/schema.js";
import { createNetworkCollection } from "../../network/networkCollectionStore.js";
import { recordPlatformAdminAudit } from "../../platformGovernance/platformAdminAuditService.js";

const col = createNetworkCollection(PLATFORM_GOVERNANCE.SARAH_NEWS_ADS);

function err(status, code, message) {
    return Object.assign(new Error(message), { status, code });
}

const AD_TYPES = new Set(["flyer", "story"]);
const STATUSES = new Set(["draft", "published", "archived"]);

function normalizeAdRow(row) {
    if (!row) return null;
    return {
        adId: row.adId,
        type: row.type === "story" ? "story" : "flyer",
        title: row.title || "",
        summary: row.summary || "",
        imageUrl: row.imageUrl || "",
        clickUrl: row.clickUrl || "",
        sponsorLabel: row.sponsorLabel || "Sponsored",
        placement: row.placement || "feed",
        status: row.status || "draft",
        sortOrder: Number(row.sortOrder) || 0,
        publishedAt: row.publishedAt || null,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    };
}

export async function listSarahNewsAds({ includeDraft = false, limit = 100 } = {}) {
    const rows = await col.list({ limit: Math.min(limit, 200) });
    const filtered = includeDraft ? rows : rows.filter((r) => r.status === "published");
    return filtered
        .map(normalizeAdRow)
        .filter(Boolean)
        .sort((a, b) => (a.sortOrder - b.sortOrder) || String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

export async function listPublishedSarahNewsAds() {
    return listSarahNewsAds({ includeDraft: false });
}

export async function getSarahNewsAd(adId) {
    const row = await col.get(String(adId || ""));
    return normalizeAdRow(row);
}

export async function createSarahNewsAd(input, actorUid) {
    const type = AD_TYPES.has(input.type) ? input.type : "flyer";
    const imageUrl = String(input.imageUrl || "").trim();
    const clickUrl = String(input.clickUrl || "").trim();
    const title = String(input.title || "").trim();
    const summary = String(input.summary || "").trim();
    if (!imageUrl && type === "flyer") throw err(422, "IMAGE_REQUIRED", "Flyer ads need an image.");
    if (type === "story" && title.length < 3) throw err(422, "TITLE_REQUIRED", "Sponsored story needs a title.");
    if (imageUrl.length > 600_000) throw err(422, "IMAGE_TOO_LARGE", "Image payload too large (use a hosted URL).");
    const id = randomUUID();
    const now = new Date().toISOString();
    const row = {
        adId: id,
        type,
        title,
        summary,
        imageUrl,
        clickUrl,
        sponsorLabel: String(input.sponsorLabel || "Sponsored").trim() || "Sponsored",
        placement: String(input.placement || "feed").trim() || "feed",
        status: "draft",
        sortOrder: Number(input.sortOrder) || 0,
        publishedAt: null,
        createdAt: now,
        updatedAt: now,
        createdBy: actorUid || null,
        schemaVersion: 1,
    };
    await col.put(id, row, { merge: false });
    await recordPlatformAdminAudit({
        action: "sarah_news_ad.created",
        actorUid,
        targetType: "sarah_news_ad",
        targetId: id,
        meta: { type, placement: row.placement },
    });
    return normalizeAdRow(row);
}

export async function updateSarahNewsAd(adId, input, actorUid) {
    const existing = await col.get(String(adId || ""));
    if (!existing) throw err(404, "NOT_FOUND", "Ad not found.");
    const now = new Date().toISOString();
    const nextStatus = input.status && STATUSES.has(input.status) ? input.status : existing.status;
    const row = {
        ...existing,
        type: input.type && AD_TYPES.has(input.type) ? input.type : existing.type,
        title: input.title !== undefined ? String(input.title).trim() : existing.title,
        summary: input.summary !== undefined ? String(input.summary).trim() : existing.summary,
        imageUrl: input.imageUrl !== undefined ? String(input.imageUrl).trim() : existing.imageUrl,
        clickUrl: input.clickUrl !== undefined ? String(input.clickUrl).trim() : existing.clickUrl,
        sponsorLabel:
            input.sponsorLabel !== undefined
                ? String(input.sponsorLabel).trim() || "Sponsored"
                : existing.sponsorLabel,
        placement: input.placement !== undefined ? String(input.placement).trim() || "feed" : existing.placement,
        sortOrder: input.sortOrder !== undefined ? Number(input.sortOrder) || 0 : existing.sortOrder,
        status: nextStatus,
        updatedAt: now,
        publishedAt:
            nextStatus === "published" ? existing.publishedAt || now : nextStatus === "archived" ? existing.publishedAt : null,
    };
    if (row.imageUrl.length > 600_000) throw err(422, "IMAGE_TOO_LARGE", "Image payload too large.");
    await col.put(existing.adId, row, { merge: false });
    await recordPlatformAdminAudit({
        action: `sarah_news_ad.${nextStatus}`,
        actorUid,
        targetType: "sarah_news_ad",
        targetId: existing.adId,
    });
    return normalizeAdRow(row);
}