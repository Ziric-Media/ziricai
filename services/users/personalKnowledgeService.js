/**
 * U3 — My Knowledge sections (personalKnowledge/{uid}/sections/{sectionKey}).
 */
import { getConfiguredStorageBackend } from "../storage/storageAdapter.js";
import { buildSarahBehaviorPromptBlock, normalizeSarahBehavior } from "../sarah/personal/sarahBehaviorOptions.js";
import {
    getDoc,
    setDoc,
    personalKnowledgeSectionRef,
    serverTimestamp,
    useAdminBackend,
} from "../database/firestoreClient.js";

export const KNOWLEDGE_SECTION_KEYS = [
    "personal_profile",
    "family",
    "education",
    "career",
    "documents",
    "health",
    "finance",
    "lifestyle",
    "important_dates",
    "goals",
    /* Sarah App My Knowledge categories (MK-02) */
    "business",
    "routines",
    "property",
    "travel",
    "values",
];

const EXTRA_SECTION_META = {
    business: { label: "Business & entrepreneurship", classification: "medium", defaultSarahMayUse: true },
    routines: { label: "Routines & daily life", classification: "medium", defaultSarahMayUse: true },
    property: { label: "Property & assets", classification: "medium", defaultSarahMayUse: true },
    travel: { label: "Travel & places", classification: "low", defaultSarahMayUse: true },
    values: { label: "Values & principles", classification: "high", defaultSarahMayUse: false },
};

export const KNOWLEDGE_SECTION_META = {
    ...EXTRA_SECTION_META,
    personal_profile: { label: "Personal profile", classification: "medium", defaultSarahMayUse: true },
    family: { label: "Family", classification: "high", defaultSarahMayUse: false },
    education: { label: "Education", classification: "medium", defaultSarahMayUse: true },
    career: { label: "Career & CV", classification: "medium", defaultSarahMayUse: true },
    documents: { label: "Documents", classification: "high", defaultSarahMayUse: false },
    health: { label: "Health", classification: "restricted", defaultSarahMayUse: false },
    finance: { label: "Finance", classification: "restricted", defaultSarahMayUse: false },
    lifestyle: { label: "Lifestyle", classification: "low", defaultSarahMayUse: true },
    important_dates: { label: "Important dates", classification: "medium", defaultSarahMayUse: true },
    goals: { label: "Goals", classification: "medium", defaultSarahMayUse: true },
};

const memorySections = new Map();

function memoryKey(uid, sectionKey) {
    return `${uid}:${sectionKey}`;
}

function defaultSection(uid, sectionKey) {
    const meta = KNOWLEDGE_SECTION_META[sectionKey] || {
        label: sectionKey,
        classification: "medium",
        defaultSarahMayUse: false,
    };
    return {
        sectionKey,
        uid,
        label: meta.label,
        classification: meta.classification,
        sarahMayUse: meta.defaultSarahMayUse,
        content: "",
        source: "user",
        updatedAt: null,
    };
}

export function listKnowledgeSectionCatalog() {
    return KNOWLEDGE_SECTION_KEYS.map((key) => ({
        sectionKey: key,
        ...KNOWLEDGE_SECTION_META[key],
    }));
}

export async function listKnowledgeSections(uid) {
    if (!uid) return [];
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        return KNOWLEDGE_SECTION_KEYS.map((key) => {
            return memorySections.get(memoryKey(uid, key)) || defaultSection(uid, key);
        });
    }

    const out = [];
    for (const key of KNOWLEDGE_SECTION_KEYS) {
        const snap = await getDoc(personalKnowledgeSectionRef(uid, key));
        out.push(snap.exists() ? { sectionKey: key, uid, ...snap.data() } : defaultSection(uid, key));
    }
    return out;
}

export async function getKnowledgeSection(uid, sectionKey) {
    if (!KNOWLEDGE_SECTION_KEYS.includes(sectionKey)) {
        throw Object.assign(new Error("Invalid section"), { status: 400, code: "INVALID_SECTION" });
    }
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        return memorySections.get(memoryKey(uid, sectionKey)) || defaultSection(uid, sectionKey);
    }
    const snap = await getDoc(personalKnowledgeSectionRef(uid, sectionKey));
    return snap.exists() ? { sectionKey, uid, ...snap.data() } : defaultSection(uid, sectionKey);
}

export async function patchKnowledgeSection(uid, sectionKey, { sarahMayUse, learnFromConversations } = {}) {
    if (sarahMayUse === undefined && learnFromConversations === undefined) {
        throw Object.assign(new Error("No fields to update"), { status: 400, code: "PATCH_EMPTY" });
    }
    const patch = {};
    if (sarahMayUse !== undefined) patch.sarahMayUse = sarahMayUse;
    if (learnFromConversations !== undefined) patch.learnFromConversations = Boolean(learnFromConversations);
    return upsertKnowledgeSection(uid, sectionKey, patch);
}

export async function upsertKnowledgeSection(uid, sectionKey, patch = {}) {
    if (!KNOWLEDGE_SECTION_KEYS.includes(sectionKey)) {
        throw Object.assign(new Error("Invalid section"), { status: 400, code: "INVALID_SECTION" });
    }
    const current = await getKnowledgeSection(uid, sectionKey);
    const meta = KNOWLEDGE_SECTION_META[sectionKey];
    const next = {
        ...current,
        label: meta.label,
        classification: meta.classification,
        content: patch.content !== undefined ? String(patch.content).slice(0, 12000) : current.content,
        sarahMayUse:
            patch.sarahMayUse !== undefined ? Boolean(patch.sarahMayUse) : current.sarahMayUse,
        learnFromConversations:
            patch.learnFromConversations !== undefined
                ? Boolean(patch.learnFromConversations)
                : current.learnFromConversations ?? false,
        source: "user",
        updatedAt: Date.now(),
    };

    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        memorySections.set(memoryKey(uid, sectionKey), next);
        return next;
    }

    await setDoc(
        personalKnowledgeSectionRef(uid, sectionKey),
        {
            uid,
            sectionKey,
            label: next.label,
            classification: next.classification,
            content: next.content,
            sarahMayUse: next.sarahMayUse,
            learnFromConversations: next.learnFromConversations,
            source: next.source,
            updatedAt: serverTimestamp(),
        },
        { merge: true }
    );
    return getKnowledgeSection(uid, sectionKey);
}

/**
 * Text for Personal Sarah system prompt (authorized sections only).
 */
export function parsePersonalProfilePayload(content) {
    const raw = String(content || "").trim();
    if (!raw) return { fields: {}, sarahBehavior: {} };
    try {
        const j = JSON.parse(raw);
        if (j && typeof j === "object" && !Array.isArray(j)) {
            const { sarahBehavior, ...fields } = j;
            return {
                fields,
                sarahBehavior: normalizeSarahBehavior(sarahBehavior || {}),
            };
        }
    } catch {
        /* plain text legacy */
    }
    return { fields: { narrative: raw }, sarahBehavior: {} };
}

export async function getSarahBehaviorForUser(uid) {
    const sec = await getKnowledgeSection(uid, "personal_profile").catch(() => null);
    if (!sec?.sarahMayUse) return null;
    const { sarahBehavior } = parsePersonalProfilePayload(sec.content);
    const block = buildSarahBehaviorPromptBlock(sarahBehavior);
    return block || null;
}

const FIELD_LABEL_OVERRIDES = {
    preferredName: "Preferred name",
    fullName: "Full name",
    maritalStatus: "Marital status",
    hasChildren: "Has children",
    childrenCount: "Number of children",
    musicTastes: "Music tastes",
    sportsTeams: "Sports teams supported",
    socialStyle: "Social style",
    closeFriends: "Close friends",
    usualHangouts: "Usual hangouts",
    homeRegion: "Home region",
    employmentStatus: "Employment status",
    primaryCurrency: "Primary currency",
    contactFrequency: "Contact frequency",
    livesWith: "Where they live",
};

function humanizeFieldKey(key) {
    if (FIELD_LABEL_OVERRIDES[key]) return FIELD_LABEL_OVERRIDES[key];
    return String(key || "")
        .replace(/([A-Z])/g, " $1")
        .replace(/_/g, " ")
        .trim()
        .replace(/^\w/, (c) => c.toUpperCase());
}

function flattenKnowledgeData(value, prefix = "") {
    const lines = [];
    if (value == null) return lines;
    if (Array.isArray(value)) {
        if (!value.length) return lines;
        lines.push(`${prefix || "items"}: ${value.length} entries`);
        value.slice(0, 8).forEach((row, i) => {
            if (row && typeof row === "object") {
                const summary = Object.entries(row)
                    .filter(([, v]) => v != null && String(v).trim())
                    .slice(0, 6)
                    .map(([k, v]) => `${humanizeFieldKey(k)}: ${String(v).slice(0, 120)}`)
                    .join("; ");
                if (summary) lines.push(`- ${prefix ? `${prefix} ` : ""}#${i + 1}: ${summary}`);
            } else if (row != null && String(row).trim()) {
                lines.push(`- ${String(row).slice(0, 200)}`);
            }
        });
        return lines;
    }
    if (typeof value === "object") {
        for (const [k, v] of Object.entries(value)) {
            if (v == null || (typeof v === "string" && !v.trim())) continue;
            if (typeof v === "object") {
                lines.push(...flattenKnowledgeData(v, humanizeFieldKey(k)));
            } else {
                lines.push(`${humanizeFieldKey(k)}: ${String(v).slice(0, 400)}`);
            }
        }
        return lines;
    }
    lines.push(`${prefix ? `${prefix}: ` : ""}${String(value).slice(0, 400)}`);
    return lines;
}

export function formatKnowledgeSectionForPrompt(sec) {
    let body = String(sec?.content || "").trim();
    if (!body) return "";
    if (sec.sectionKey === "personal_profile") {
        const { fields } = parsePersonalProfilePayload(body);
        const lines = flattenKnowledgeData(fields);
        return lines.length ? lines.join("\n") : "";
    }
    try {
        const parsed = JSON.parse(body);
        if (parsed && typeof parsed === "object") {
            const payload = parsed.data != null ? parsed.data : parsed;
            if (parsed.category && typeof payload === "object") {
                const lines = flattenKnowledgeData(payload);
                return lines.length ? lines.join("\n") : "";
            }
            const lines = flattenKnowledgeData(payload);
            return lines.length ? lines.join("\n") : "";
        }
    } catch {
        /* plain text */
    }
    return body.slice(0, 1200);
}

export async function buildPersonalKnowledgeDigest(uid, maxChars = 4000) {
    const sections = await listKnowledgeSections(uid);
    const parts = [];
    let used = 0;
    const behavior = await getSarahBehaviorForUser(uid);
    if (behavior) {
        parts.push(behavior);
        used += behavior.length + 2;
    }
    for (const sec of sections) {
        if (!sec.sarahMayUse) continue;
        const body = formatKnowledgeSectionForPrompt(sec);
        if (!body) continue;
        const block = `[${sec.label || sec.sectionKey}]\n${body.slice(0, 1200)}`;
        if (used + block.length > maxChars) break;
        parts.push(block);
        used += block.length + 2;
    }
    return parts.length ? parts.join("\n\n") : null;
}

export function knowledgeSectionHasContent(sec) {
    return Boolean(String(formatKnowledgeSectionForPrompt(sec) || "").trim());
}

function extractKnowledgeSnippet(text, query, maxLen = 320) {
    const raw = String(text || "").trim();
    if (!raw) return "";
    const q = String(query || "").trim().toLowerCase();
    const words = q.split(/\s+/).filter((w) => w.length >= 3);
    const lower = raw.toLowerCase();
    let idx = -1;
    if (q && lower.includes(q)) idx = lower.indexOf(q);
    else for (const w of words) {
        const wi = lower.indexOf(w);
        if (wi >= 0) {
            idx = wi;
            break;
        }
    }
    if (idx < 0) return raw.slice(0, maxLen);
    const start = Math.max(0, idx - 100);
    return raw.slice(start, start + maxLen);
}

/**
 * Inventory for Personal Sarah tools (PSP-02).
 */
export async function listKnowledgeSectionsForSarah(uid) {
    const sections = await listKnowledgeSections(uid);
    return sections.map((sec) => {
        const formatted = formatKnowledgeSectionForPrompt(sec);
        const hasContent = Boolean(formatted?.trim());
        return {
            sectionKey: sec.sectionKey,
            label: sec.label || KNOWLEDGE_SECTION_META[sec.sectionKey]?.label || sec.sectionKey,
            classification: sec.classification || KNOWLEDGE_SECTION_META[sec.sectionKey]?.classification,
            sarahMayUse: Boolean(sec.sarahMayUse),
            hasContent,
            excerpt: hasContent ? formatted.replace(/\s+/g, " ").trim().slice(0, 220) : "",
            updatedAt: sec.updatedAt || null,
        };
    });
}

/**
 * Read section for assistant; respects sarahMayUse unless forAssistant is false (reserved).
 */
export async function readKnowledgeSectionForSarah(uid, sectionKey, { forAssistant = true } = {}) {
    const sec = await getKnowledgeSection(uid, sectionKey);
    const label = sec.label || KNOWLEDGE_SECTION_META[sectionKey]?.label || sectionKey;
    if (forAssistant && !sec.sarahMayUse) {
        return {
            section: { sectionKey, label, sarahMayUse: false },
            formatted: null,
            authorized: false,
            message: `You have "${label}" saved, but **Sarah may use** is off for that category. Ask the user to open My Knowledge → that section → turn **Sarah may use** on if they want you to read it.`,
        };
    }
    const formatted = formatKnowledgeSectionForPrompt(sec);
    return {
        section: { sectionKey, label, sarahMayUse: Boolean(sec.sarahMayUse) },
        formatted: formatted || "",
        authorized: true,
    };
}

/**
 * Keyword search across authorized sections (structured saves only — not file bytes).
 */
export async function searchMyKnowledgeSections(uid, query, { limit = 8 } = {}) {
    const cap = Math.min(Math.max(Number(limit) || 8, 1), 12);
    const q = String(query || "").trim().toLowerCase();
    const words = q.split(/\s+/).filter((w) => w.length >= 2);
    const sections = await listKnowledgeSections(uid);
    const matches = [];
    for (const sec of sections) {
        if (!sec.sarahMayUse) continue;
        const formatted = formatKnowledgeSectionForPrompt(sec);
        if (!formatted?.trim()) continue;
        const hay = `${sec.label || ""} ${sec.sectionKey} ${formatted}`.toLowerCase();
        let score = 0;
        if (q && hay.includes(q)) score += 4;
        for (const w of words) {
            if (hay.includes(w)) score += 1;
        }
        if (score <= 0) continue;
        matches.push({
            sectionKey: sec.sectionKey,
            label: sec.label || KNOWLEDGE_SECTION_META[sec.sectionKey]?.label || sec.sectionKey,
            snippet: extractKnowledgeSnippet(formatted, q),
            score,
        });
    }
    matches.sort((a, b) => b.score - a.score);
    return { matches: matches.slice(0, cap), query: q };
}
