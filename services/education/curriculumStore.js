/**
 * SL-03 — Platform curriculum store (memory + optional Firestore).
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, "..", "..");

/** @type {Map<string, object>} */
const memoryCurricula = new Map();
/** @type {Map<string, object>} */
const memoryNodes = new Map();

function normalizeNode(curriculumId, raw) {
    if (!raw?.nodeId) return null;
    return {
        curriculumId,
        nodeId: String(raw.nodeId),
        educationLevel: raw.educationLevel || "secondary",
        gradeBand: raw.gradeBand || null,
        subject: String(raw.subject || "").slice(0, 120),
        topic: String(raw.topic || raw.title || "").slice(0, 200),
        title: String(raw.title || raw.topic || "").slice(0, 200),
        learningObjectives: Array.isArray(raw.learningObjectives) ? raw.learningObjectives : [],
        assessmentHints: raw.assessmentHints ? String(raw.assessmentHints).slice(0, 2000) : null,
        reviewStatus: raw.reviewStatus || "draft",
        sourceDocument: raw.sourceDocument || null,
        licence: raw.licence || null,
    };
}

function loadSeedFile(relPath) {
    const full = path.join(REPO_ROOT, relPath);
    if (!fs.existsSync(full)) return null;
    return JSON.parse(fs.readFileSync(full, "utf8"));
}

export function bootstrapCurriculumFromSeed(relPath = "data/education/caps-za-g10-life-sciences-v0.json") {
    const seed = loadSeedFile(relPath);
    if (!seed?.curriculumId) return { ok: false, reason: "seed_missing" };
    const curriculumId = seed.curriculumId;
    memoryCurricula.set(curriculumId, {
        curriculumId,
        title: seed.title,
        country: seed.country,
        authority: seed.authority,
        educationLevel: seed.educationLevel,
        gradeBand: seed.gradeBand,
        version: seed.version,
        licence: seed.licence,
        reviewStatus: seed.reviewStatus,
        effectiveFrom: seed.effectiveFrom,
    });
    for (const raw of seed.nodes || []) {
        const node = normalizeNode(curriculumId, { ...raw, educationLevel: seed.educationLevel, gradeBand: seed.gradeBand });
        if (node) memoryNodes.set(node.nodeId, node);
    }
    return { ok: true, curriculumId, nodeCount: seed.nodes?.length || 0 };
}

const CURRICULUM_SEED_FILES = [
    "data/education/caps-za-g10-life-sciences-v0.json",
    "data/education/cbse-in-g9-maths-v0.json",
    "data/education/waec-ng-jss3-science-v0.json",
    "data/education/gcse-uk-g10-combined-v0.json",
    "data/education/cbc-ke-g8-science-v0.json",
    "data/education/common-core-us-g9-algebra-v0.json",
    "data/education/moe-ae-g9-science-v0.json",
    "data/education/moe-cn-g9-maths-v0.json",
    "data/education/moe-sg-g8-science-v0.json",
    "data/education/kssr-my-g9-science-v0.json",
    "data/education/acara-au-g9-science-v0.json",
    "data/education/provincial-ca-g9-science-v0.json",
    "data/education/zimsec-zw-g9-science-v0.json",
];

export function bootstrapAllCurriculumSeeds() {
    memoryCurricula.clear();
    memoryNodes.clear();
    const results = [];
    for (const rel of CURRICULUM_SEED_FILES) {
        results.push(bootstrapCurriculumFromSeed(rel));
    }
    return results;
}

bootstrapAllCurriculumSeeds();

export function listCurricula() {
    return [...memoryCurricula.values()].map((c) => ({
        curriculumId: c.curriculumId,
        title: c.title,
        country: c.country || null,
        educationLevel: c.educationLevel,
        gradeBand: c.gradeBand,
        version: c.version,
        reviewStatus: c.reviewStatus,
    }));
}

/** @param {string|null|undefined} countryCode */
export function listCurriculaForCountry(countryCode) {
    const code = String(countryCode || "").toUpperCase();
    const all = listCurricula();
    if (!code) return all;
    return all.filter((c) => String(c.country || "").toUpperCase() === code);
}

export function getCurriculum(curriculumId) {
    return memoryCurricula.get(String(curriculumId || "").trim()) || null;
}

export function getCurriculumNode(nodeId) {
    return memoryNodes.get(String(nodeId || "").trim()) || null;
}

/**
 * @param {{ q?: string, subject?: string, educationLevel?: string, gradeBand?: string, limit?: number }} opts
 */
export function searchCurriculumNodes(opts = {}) {
    const q = String(opts.q || "").trim().toLowerCase();
    const subject = String(opts.subject || "").trim().toLowerCase();
    const educationLevel = opts.educationLevel ? String(opts.educationLevel).toLowerCase() : null;
    const gradeBand = opts.gradeBand ? String(opts.gradeBand) : null;
    const curriculumId = opts.curriculumId ? String(opts.curriculumId).trim() : null;
    const limit = Math.min(Math.max(Number(opts.limit) || 12, 1), 40);
    const out = [];
    for (const node of memoryNodes.values()) {
        if (curriculumId && node.curriculumId !== curriculumId) continue;
        if (educationLevel && String(node.educationLevel || "").toLowerCase() !== educationLevel) continue;
        if (gradeBand && String(node.gradeBand || "") !== gradeBand) continue;
        if (subject && !String(node.subject || "").toLowerCase().includes(subject)) continue;
        if (q) {
            const hay = `${node.title} ${node.topic} ${node.subject} ${(node.learningObjectives || []).join(" ")}`.toLowerCase();
            if (!hay.includes(q)) continue;
        }
        out.push(node);
        if (out.length >= limit) break;
    }
    return out;
}

/**
 * Reload seed from disk (deploy hook / script).
 */
export async function persistCurriculumSeedToFirestore(relPath) {
    const boot = bootstrapCurriculumFromSeed(relPath);
    return { ...boot, persisted: false, note: "v0 curriculum loaded in API memory; Firestore mirror deferred SL-03b" };
}

export function formatCurriculumBlockForPrompt(node) {
    if (!node) return "";
    const objectives = (node.learningObjectives || []).map((o, i) => `${i + 1}. ${o}`).join("\n");
    return `Curriculum alignment (${node.curriculumId}, ${node.title}):
Learning objectives:
${objectives}
Assessment guidance: ${node.assessmentHints || "Grade-appropriate responses for the learner curriculum."}`;
}

export function __resetCurriculumStoreForTests() {
    bootstrapAllCurriculumSeeds();
}