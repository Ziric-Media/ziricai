/**
 * SEED-02 — Mission Control index for Status starter community accounts.
 */
import { PLATFORM_GOVERNANCE } from "../database/schema.js";
import { createNetworkCollection } from "../network/networkCollectionStore.js";

const col = createNetworkCollection(PLATFORM_GOVERNANCE.STATUS_SEED_ACCOUNTS);

export const SEED_ACCOUNT_STATES = Object.freeze(["active", "paused", "archived"]);

export const SEED_CATEGORIES = Object.freeze([
    "business",
    "creator",
    "technology",
    "organisation",
    "community",
    "travel",
    "wellness",
    "entertainment",
    "environment",
]);

const DEFAULT_DISCLOSURE = Object.freeze({
    isEditorialAccount: true,
    label: "Starter community profile",
    managedBy: "ZiricAI",
});

function err(status, code, message) {
    return Object.assign(new Error(message), { status, code });
}

function normRow(doc) {
    if (!doc?.uid) return null;
    return {
        uid: String(doc.uid),
        programmeId: String(doc.programmeId || ""),
        slug: String(doc.slug || ""),
        displayName: String(doc.displayName || ""),
        category: String(doc.category || ""),
        personaSummary: doc.personaSummary ? String(doc.personaSummary) : null,
        state: SEED_ACCOUNT_STATES.includes(doc.state) ? doc.state : "active",
        editorialDisclosure: doc.editorialDisclosure || { ...DEFAULT_DISCLOSURE },
        provisioning: doc.provisioning || null,
        updatedAt: doc.updatedAt || null,
        schemaVersion: Number(doc.schemaVersion) || 1,
    };
}

export function defaultEditorialDisclosure(overrides = {}) {
    return { ...DEFAULT_DISCLOSURE, ...overrides };
}

export async function getStatusSeedAccount(uid) {
    const id = String(uid || "").trim();
    if (!id) return null;
    return normRow(await col.get(id));
}

export async function findStatusSeedBySlug(programmeId, slug) {
    const pid = String(programmeId || "").trim();
    const s = String(slug || "").trim().toLowerCase();
    if (!pid || !s) return null;
    const rows = await col.list({ limit: 500 });
    const hit = rows.find((r) => r?.programmeId === pid && String(r.slug || "").toLowerCase() === s);
    return normRow(hit);
}

export async function listStatusSeedAccounts({ programmeId = null, state = null, limit = 50 } = {}) {
    const max = Math.min(Math.max(Number(limit) || 50, 1), 200);
    const rows = await col.list({ limit: 500 });
    let out = rows.map(normRow).filter(Boolean);
    if (programmeId) out = out.filter((r) => r.programmeId === programmeId);
    if (state) out = out.filter((r) => r.state === state);
    out.sort((a, b) => String(a.slug).localeCompare(String(b.slug)));
    return out.slice(0, max);
}

/**
 * @param {object} input
 * @param {string} operatorUid
 */
export async function putStatusSeedAccount(input, operatorUid) {
    const uid = String(input?.uid || "").trim();
    const programmeId = String(input?.programmeId || "").trim();
    const slug = String(input?.slug || "").trim().toLowerCase();
    const displayName = String(input?.displayName || "").trim();
    const category = String(input?.category || "").trim();
    if (!uid) throw err(400, "UID_REQUIRED", "uid required");
    if (!programmeId) throw err(400, "PROGRAMME_REQUIRED", "programmeId required");
    if (!slug) throw err(400, "SLUG_REQUIRED", "slug required");
    if (!displayName) throw err(400, "DISPLAY_NAME_REQUIRED", "displayName required");
    if (!SEED_CATEGORIES.includes(category)) {
        throw err(400, "CATEGORY_INVALID", `category must be one of: ${SEED_CATEGORIES.join(", ")}`);
    }
    const existingSlug = await findStatusSeedBySlug(programmeId, slug);
    if (existingSlug && existingSlug.uid !== uid) {
        throw err(409, "SLUG_TAKEN", "This programme slug is already in use.");
    }
    const now = new Date().toISOString();
    const prev = await col.get(uid);
    const row = {
        uid,
        programmeId,
        slug,
        displayName,
        category,
        personaSummary: input.personaSummary ? String(input.personaSummary).slice(0, 2000) : null,
        state: SEED_ACCOUNT_STATES.includes(input.state) ? input.state : prev?.state || "active",
        editorialDisclosure: input.editorialDisclosure || prev?.editorialDisclosure || defaultEditorialDisclosure(),
        provisioning: prev?.provisioning || {
            createdAt: now,
            createdByOperatorUid: operatorUid || "system",
            provisionVersion: 1,
        },
        updatedAt: now,
        schemaVersion: 1,
    };
    await col.put(uid, row, { merge: false });
    return normRow(row);
}

export async function patchStatusSeedAccount(uid, patch = {}) {
    const current = await getStatusSeedAccount(uid);
    if (!current) throw err(404, "SEED_NOT_FOUND", "Seed account not found.");
    const next = {
        ...current,
        ...(patch.personaSummary !== undefined
            ? { personaSummary: patch.personaSummary ? String(patch.personaSummary).slice(0, 2000) : null }
            : {}),
        ...(patch.displayName ? { displayName: String(patch.displayName).trim() } : {}),
        ...(patch.category && SEED_CATEGORIES.includes(patch.category) ? { category: patch.category } : {}),
        ...(patch.state && SEED_ACCOUNT_STATES.includes(patch.state) ? { state: patch.state } : {}),
        updatedAt: new Date().toISOString(),
    };
    await col.put(uid, next, { merge: true });
    return getStatusSeedAccount(uid);
}

export async function assertStatusSeedActive(uid) {
    const row = await getStatusSeedAccount(uid);
    if (!row) throw err(404, "SEED_NOT_FOUND", "Seed account not found.");
    if (row.state === "paused") throw err(403, "SEED_ACCOUNT_PAUSED", "This starter account is paused.");
    if (row.state === "archived") throw err(403, "SEED_ACCOUNT_ARCHIVED", "This starter account is archived.");
    return row;
}

export async function getStatusSeedProgrammeOverview(programmeId) {
    const pid = String(programmeId || "").trim();
    const accounts = await listStatusSeedAccounts({ programmeId: pid, limit: 200 });
    const byState = { active: 0, paused: 0, archived: 0 };
    for (const a of accounts) byState[a.state] = (byState[a.state] || 0) + 1;
    return {
        programmeId: pid,
        accountCount: accounts.length,
        byState,
        accounts: accounts.map((a) => ({
            uid: a.uid,
            slug: a.slug,
            displayName: a.displayName,
            category: a.category,
            state: a.state,
        })),
    };
}

export function clearStatusSeedAccountsForTests() {
    col.clearMemory();
}