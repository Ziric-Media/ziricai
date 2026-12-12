/**
 * Public consumer search (display names only).
 */
import { listConsumerProfilesForPlatform } from "./consumerProfileService.js";
import { getUserProfile } from "../auth/authService.js";
import { countConsumerFollowers } from "./consumerFollowService.js";

/**
 * @param {{ q?: string, limit?: number }} [opts]
 */
export async function searchPublicConsumers({ q = "", limit = 20 } = {}) {
    const needle = String(q || "").trim().toLowerCase();
    if (needle.length < 2) return [];
    const cap = Math.min(Math.max(Number(limit) || 20, 1), 50);
    const profiles = await listConsumerProfilesForPlatform({ limit: 3000 });
    const matched = profiles.filter((p) => {
        const hay = `${p.preferredName || ""} ${p.firstName || ""} ${p.lastName || ""} ${p.fullName || ""} ${p.email || ""}`.toLowerCase();
        return hay.includes(needle);
    });
    const slice = matched.slice(0, cap);
    const rows = [];
    for (const p of slice) {
        const global = await getUserProfile(p.uid).catch(() => null);
        const displayName =
            String(p.preferredName || p.firstName || p.fullName || "Member").trim() || "Member";
        const followerCount = await countConsumerFollowers(p.uid);
        rows.push({
            uid: p.uid,
            displayName,
            platformVerified: Boolean(p.platformVerified),
            photoURL: global?.photoURL ? String(global.photoURL) : null,
            followerCount,
        });
    }
    return rows;
}