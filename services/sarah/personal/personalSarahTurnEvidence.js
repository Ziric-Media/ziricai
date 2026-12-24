/**
 * SARAH-COST-02 phase 1 — turn-scoped open-web evidence cache (dedup within one chat turn).
 */
import { createHash } from "node:crypto";

const MAX_SEARCH_ENTRIES = 32;
const MAX_PAGE_ENTRIES = 16;

/**
 * @param {string} query
 */
export function hashOpenWebQuery(query = "") {
    const norm = String(query || "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
    if (!norm) return "";
    return createHash("sha256").update(norm, "utf8").digest("hex").slice(0, 16);
}

/**
 * @param {string} url
 */
export function hashOpenWebUrl(url = "") {
    let u = String(url || "")
        .trim()
        .toLowerCase();
    if (!u) return "";
    try {
        const parsed = new URL(u);
        parsed.hash = "";
        u = parsed.href.replace(/\/$/, "");
    } catch {
        u = u.replace(/\/$/, "");
    }
    return createHash("sha256").update(u, "utf8").digest("hex").slice(0, 16);
}

export class PersonalSarahTurnEvidenceRegistry {
    /** @type {Map<string, object>} */
    #searches = new Map();
    /** @type {Map<string, object>} */
    #pages = new Map();

    /**
     * @param {string} queryHash
     */
    getSearchPayload(queryHash) {
        if (!queryHash) return null;
        return this.#searches.get(queryHash) || null;
    }

    /**
     * @param {string} urlHash
     */
    getPagePayload(urlHash) {
        if (!urlHash) return null;
        return this.#pages.get(urlHash) || null;
    }

    /**
     * @param {string} queryHash
     * @param {object} payload
     */
    storeSearchPayload(queryHash, payload) {
        if (!queryHash || !payload) return;
        if (!this.#searches.has(queryHash) && this.#searches.size >= MAX_SEARCH_ENTRIES) return;
        this.#searches.set(queryHash, payload);
    }

    /**
     * @param {string} urlHash
     * @param {object} payload
     */
    storePagePayload(urlHash, payload) {
        if (!urlHash || !payload) return;
        if (!this.#pages.has(urlHash) && this.#pages.size >= MAX_PAGE_ENTRIES) return;
        this.#pages.set(urlHash, payload);
    }

    get searchEntryCount() {
        return this.#searches.size;
    }

    get pageEntryCount() {
        return this.#pages.size;
    }
}