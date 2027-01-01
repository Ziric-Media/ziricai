/**
 * Synthetic Status cards from public Discover company gallery images (seed timeline until real posts grow).
 */
import { createHash } from "node:crypto";
import { hydrateBusinessDirectory, listDiscoverCards } from "../users/businessDirectoryService.js";

function postIdForGallery(companyId, imageUrl) {
    const raw = `${companyId}|${String(imageUrl || "").trim()}`;
    return `sgal_${createHash("sha256").update(raw).digest("hex").slice(0, 24)}`;
}

/**
 * @returns {Promise<object[]>}
 */
export async function listDiscoverGalleryStatusBackfill() {
    await hydrateBusinessDirectory();
    const cards = await listDiscoverCards();
    const out = [];
    const seen = new Set();
    for (const card of cards) {
        const gallery = Array.isArray(card.gallery) ? card.gallery : [];
        for (const row of gallery) {
            const imageUrl = row?.imageUrl || row?.url || row?.src || null;
            if (!imageUrl) continue;
            const key = String(imageUrl).trim();
            if (seen.has(key)) continue;
            seen.add(key);
            const companyId = card.id || card.companyId;
            out.push({
                postId: postIdForGallery(companyId, key),
                publisherType: "company",
                companyId,
                companyName: card.displayName || card.name || companyId,
                logoUrl: card.logoUrl || card.avatarUrl || null,
                body: String(row?.caption || row?.title || "").trim().slice(0, 500),
                imageUrl: key,
                videoUrl: null,
                reactions: 0,
                status: "published",
                publishedAt: card.updatedAt || card.listedAt || null,
                createdAt: card.updatedAt || card.listedAt || new Date().toISOString(),
                backfill: true,
                sortAt: card.updatedAt || card.listedAt || "",
            });
        }
    }
    out.sort((a, b) => String(b.sortAt || "").localeCompare(String(a.sortAt || "")));
    return out;
}