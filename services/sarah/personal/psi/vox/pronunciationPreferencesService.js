/**
 * VOX-06 — per-user pronunciation overrides (userPreferences.vox).
 */
import { getConfiguredStorageBackend } from "../../../../storage/storageAdapter.js";
import { getDoc, setDoc, userPreferencesRef, serverTimestamp } from "../../../../database/firestoreClient.js";

const memoryPrefs = new Map();

/**
 * @param {object|null} prefs
 */
function normalizeVox(prefs) {
    const vox = prefs?.vox && typeof prefs.vox === "object" ? prefs.vox : {};
    const raw = vox.pronunciationOverrides && typeof vox.pronunciationOverrides === "object" ? vox.pronunciationOverrides : {};
    /** @type {Record<string, string>} */
    const pronunciationOverrides = {};
    for (const [k, v] of Object.entries(raw)) {
        const word = String(k || "").trim();
        const speakForm =
            typeof v === "string" ? String(v).trim() : String(v?.speakForm || v?.speak || "").trim();
        if (word && speakForm) pronunciationOverrides[word] = speakForm;
    }
    return {
        pronunciationEnabled: vox.pronunciationEnabled !== false,
        pronunciationOverrides,
        updatedAt: vox.updatedAt || null,
    };
}

/**
 * @param {string} uid
 */
export async function getPronunciationPreferences(uid) {
    if (!uid) return { pronunciationEnabled: true, pronunciationOverrides: {} };
    if (getConfiguredStorageBackend() === "memory") {
        return normalizeVox(memoryPrefs.get(uid));
    }
    const snap = await getDoc(userPreferencesRef(uid));
    return normalizeVox(snap.exists() ? snap.data() : {});
}

/**
 * @param {string} uid
 * @param {{ pronunciationEnabled?: boolean }} patch
 */
export async function patchPronunciationSettings(uid, patch = {}) {
    const current = await getPronunciationPreferences(uid);
    const next = {
        pronunciationEnabled:
            patch.pronunciationEnabled === undefined
                ? current.pronunciationEnabled
                : Boolean(patch.pronunciationEnabled),
        pronunciationOverrides: { ...current.pronunciationOverrides },
        updatedAt: new Date().toISOString(),
    };
    await saveVoxBlock(uid, next);
    return next;
}

/**
 * @param {string} uid
 * @param {{ word: string, speakForm: string }} input
 */
export async function upsertPronunciationOverride(uid, input) {
    const word = String(input.word || "").trim();
    const speakForm = String(input.speakForm || "").trim();
    if (!uid || !word || !speakForm) {
        throw Object.assign(new Error("word and speakForm required"), { status: 400, code: "INVALID_OVERRIDE" });
    }
    if (word.length > 80 || speakForm.length > 120) {
        throw Object.assign(new Error("word or speakForm too long"), { status: 400, code: "INVALID_OVERRIDE" });
    }
    const current = await getPronunciationPreferences(uid);
    const pronunciationOverrides = { ...current.pronunciationOverrides, [word]: speakForm };
    const next = {
        pronunciationEnabled: current.pronunciationEnabled,
        pronunciationOverrides,
        updatedAt: new Date().toISOString(),
    };
    await saveVoxBlock(uid, next);
    return next;
}

/**
 * @param {string} uid
 * @param {string} word
 */
export async function deletePronunciationOverride(uid, word) {
    const key = String(word || "").trim();
    const current = await getPronunciationPreferences(uid);
    const pronunciationOverrides = { ...current.pronunciationOverrides };
    delete pronunciationOverrides[key];
    const next = {
        pronunciationEnabled: current.pronunciationEnabled,
        pronunciationOverrides,
        updatedAt: new Date().toISOString(),
    };
    await saveVoxBlock(uid, next);
    return next;
}

async function saveVoxBlock(uid, voxBlock) {
    const payload = {
        vox: {
            pronunciationEnabled: voxBlock.pronunciationEnabled,
            pronunciationOverrides: voxBlock.pronunciationOverrides,
            updatedAt: voxBlock.updatedAt,
        },
        updatedAt: serverTimestamp(),
    };
    if (getConfiguredStorageBackend() === "memory") {
        memoryPrefs.set(uid, payload);
        return;
    }
    await setDoc(userPreferencesRef(uid), payload, { merge: true });
}