/**
 * SL-04 — Sarah Learning consumer data (profile, sessions, attempts, mastery).
 */
import { PERSONAL_SARAH_COLLECTIONS } from "../database/schema.js";
import {
    personalSarahDocRef,
    personalSarahCollectionRef,
    getDoc,
    setDoc,
    getDocs,
    query,
    queryOrderBy,
    queryLimit,
    useAdminBackend,
} from "../database/firestoreClient.js";
import { createPersonalSarahSession } from "../sarah/personal/personalSarahSessionStore.js";
import {
    searchCurriculumNodes,
    getCurriculumNode,
    formatCurriculumBlockForPrompt,
} from "../education/curriculumStore.js";
import { classifyLearningContext } from "../sarah/learning/learningIntegrityPolicy.js";
import { getConsumerProfile } from "./consumerProfileService.js";
import { consumerMarketCountryCode } from "./consumerMarketContext.js";
import {
    defaultCurriculumIdForCountry,
    educationMarketForCountry,
    gradeBandHintsForMarket,
} from "../education/educationMarketCatalog.js";
import {
    defaultNextPhase,
    phaseLabel,
    canTransition,
} from "../sarah/learning/pedagogyStateMachine.js";

const memoryProfile = new Map();
const memorySessions = new Map();
const memoryAttempts = new Map();
const memoryMastery = new Map();

function memKey(uid, suffix) {
    return `${uid}:${suffix}`;
}

function createLearningSessionId() {
    return `ls-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function createAttemptId() {
    return `att-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function topicKeyFromNode(nodeId, subject, topic) {
    if (nodeId) return String(nodeId);
    const s = String(subject || "general").toLowerCase().replace(/\s+/g, "_");
    const t = String(topic || "topic").toLowerCase().replace(/\s+/g, "_");
    return `ad-hoc:${s}:${t}`;
}

async function saveDoc(uid, collection, id, row) {
    const key = memKey(uid, `${collection}:${id}`);
    if (collection === PERSONAL_SARAH_COLLECTIONS.LEARNER_PROFILE) {
        memoryProfile.set(memKey(uid, "current"), row);
    } else if (collection === PERSONAL_SARAH_COLLECTIONS.LEARNING_SESSIONS) {
        memorySessions.set(key, row);
    } else if (collection === PERSONAL_SARAH_COLLECTIONS.LEARNING_ATTEMPTS) {
        memoryAttempts.set(key, row);
    } else if (collection === PERSONAL_SARAH_COLLECTIONS.MASTERY_TOPICS) {
        memoryMastery.set(key, row);
    }

    if (useAdminBackend()) {
        try {
            await setDoc(personalSarahDocRef(uid, collection, id), row, { merge: true });
        } catch (err) {
            console.warn("[learning] Firestore save failed", collection, err?.message);
        }
    }
}

async function loadProfile(uid) {
    const mem = memoryProfile.get(memKey(uid, "current"));
    if (mem) return mem;
    if (useAdminBackend()) {
        const snap = await getDoc(personalSarahDocRef(uid, PERSONAL_SARAH_COLLECTIONS.LEARNER_PROFILE, "current"));
        if (snap.exists()) {
            const row = snap.data();
            memoryProfile.set(memKey(uid, "current"), row);
            return row;
        }
    }
    return null;
}

export async function getLearnerProfile(uid) {
    const row = await loadProfile(uid);
    return row || null;
}

export async function putLearnerProfile(uid, input = {}) {
    const existing = (await loadProfile(uid)) || {};
    const profile = await getConsumerProfile(uid).catch(() => null);
    const market = consumerMarketCountryCode(profile || {});
    const educationLevel = String(input.educationLevel || existing.educationLevel || "secondary").slice(0, 32);
    const defaultCurriculum = defaultCurriculumIdForCountry(market, educationLevel);
    const gradeDefault =
        existing.gradeBand ||
        (input.gradeBand ? "" : gradeBandHintsForMarket(market, educationLevel)[0]) ||
        "";
    const row = {
        ...existing,
        educationLevel,
        gradeBand: String(input.gradeBand || gradeDefault).slice(0, 16),
        curriculumId: String(input.curriculumId || existing.curriculumId || defaultCurriculum).slice(0, 64),
        marketCountry: market || existing.marketCountry || null,
        curriculumLabel:
            input.curriculumLabel ||
            existing.curriculumLabel ||
            educationMarketForCountry(market).label,
        subjects: Array.isArray(input.subjects)
            ? input.subjects.map((s) => String(s).slice(0, 80)).slice(0, 24)
            : existing.subjects || [],
        explanationLanguage: String(input.explanationLanguage || existing.explanationLanguage || "en").slice(0, 16),
        safeguardingTier: String(input.safeguardingTier || existing.safeguardingTier || "standard_secondary").slice(0, 32),
        updatedAt: new Date().toISOString(),
        createdAt: existing.createdAt || new Date().toISOString(),
    };
    await saveDoc(uid, PERSONAL_SARAH_COLLECTIONS.LEARNER_PROFILE, "current", row);
    return row;
}

function inferLearnerLevelHint(message, profile) {
    const hay = String(message || "");
    if (/\b(grade [1-7]|primary school|year [1-7]|age [4-9]|my (child|kid|son|daughter))\b/i.test(hay)) {
        return "primary / young child — very simple words, short steps, warm encouragement";
    }
    if (/\b(university|undergrad|postgrad|lecture|thesis|dissertation|b\.?sc|m\.?sc|mba)\b/i.test(hay)) {
        return "university — precise terminology, structured reasoning, cite methods where relevant";
    }
    if (profile?.gradeBand) {
        const label = profile.curriculumLabel || profile.curriculumId || "local curriculum";
        return `${profile.educationLevel || "secondary"} ${profile.gradeBand} — align to ${label}`;
    }
    if (profile?.educationLevel === "university") return "university — rigorous but supportive";
    return "adaptive — infer level from the learner's first messages";
}

export async function createLearningSession(uid, input = {}) {
    const profile = await loadProfile(uid);
    const subject = String(input.subject || profile?.subjects?.[0] || "General").slice(0, 120);
    const topic = String(input.topic || subject).slice(0, 200);
    let curriculumNodeId = input.curriculumNodeId ? String(input.curriculumNodeId) : null;
    if (!curriculumNodeId && topic) {
        const hits = searchCurriculumNodes({
            q: topic,
            subject,
            curriculumId: profile?.curriculumId,
            educationLevel: profile?.educationLevel || "secondary",
            gradeBand: profile?.gradeBand,
            limit: 1,
        });
        curriculumNodeId = hits[0]?.nodeId || null;
    }
    const node = curriculumNodeId ? getCurriculumNode(curriculumNodeId) : null;
    const chatSession = await createPersonalSarahSession(uid, {
        title: `Sarah Learn: ${node?.title || topic}`,
        mode: "learning",
        context: { subject, topic, curriculumNodeId },
    });
    const learningSessionId = createLearningSessionId();
    const classified = classifyLearningContext({
        message: `${topic} ${input.startMode === "practice" ? "quiz me" : "teach me"}`,
    });
    const row = {
        learningSessionId,
        uid,
        chatSessionId: chatSession?.id,
        subject,
        topic,
        curriculumNodeId,
        curriculumId: node?.curriculumId || profile?.curriculumId || "caps-za-2024",
        pedagogyPhase: input.startMode === "practice" ? "guided_practice" : "diagnose",
        autonomy: String(input.autonomy || "guide").slice(0, 24),
        learningContext: classified.learningContext,
        integrityPolicy: classified.policy,
        educationLevel: profile?.educationLevel || "secondary",
        gradeBand: profile?.gradeBand || null,
        safeguardingTier: profile?.safeguardingTier || "standard_secondary",
        lessonTitle: String(input.lessonTitle || input.topic || topic).slice(0, 80),
        lastPreview: "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    };
    await saveDoc(uid, PERSONAL_SARAH_COLLECTIONS.LEARNING_SESSIONS, learningSessionId, row);
    return { learningSession: clientViewSession(row), chatSessionId: chatSession?.id };
}

function deriveLessonTitle(userMessage, session) {
    const cleaned = String(userMessage || "")
        .replace(/^\[Voice note\][^\n]*/im, "")
        .replace(/\s+/g, " ")
        .trim();
    if (cleaned.length >= 8) {
        const t = cleaned.length > 72 ? `${cleaned.slice(0, 69)}…` : cleaned;
        return t.replace(/\?+$/, "");
    }
    const topic = String(session?.topic || "").trim();
    if (topic && topic !== "General") return topic.slice(0, 72);
    return "Learning lesson";
}

function clientViewSession(row) {
    if (!row) return null;
    const lessonTitle = row.lessonTitle || row.topic || "Lesson";
    return {
        ...row,
        lessonTitle,
        lastPreview: row.lastPreview || "",
        phaseLabel: phaseLabel(row.pedagogyPhase),
    };
}

export async function listLearningSessions(uid, { limit = 48 } = {}) {
    const cap = Math.min(80, Math.max(1, Number(limit) || 48));
    const prefix = `${uid}:${PERSONAL_SARAH_COLLECTIONS.LEARNING_SESSIONS}:`;
    const memRows = [];
    for (const [key, row] of memorySessions.entries()) {
        if (!key.startsWith(prefix)) continue;
        if (row?.uid === uid) memRows.push(row);
    }
    if (useAdminBackend()) {
        try {
            const col = personalSarahCollectionRef(uid, PERSONAL_SARAH_COLLECTIONS.LEARNING_SESSIONS);
            const snap = await getDocs(query(col, queryOrderBy("updatedAt", "desc"), queryLimit(cap)));
            for (const doc of snap.docs || []) {
                const row = doc.data();
                const id = doc.id || row.learningSessionId;
                memorySessions.set(memKey(uid, `${PERSONAL_SARAH_COLLECTIONS.LEARNING_SESSIONS}:${id}`), row);
                if (row?.uid === uid) memRows.push(row);
            }
        } catch (err) {
            console.warn("[learning] list sessions failed", err?.message);
        }
    }
    const byId = new Map();
    for (const row of memRows) {
        if (!row?.learningSessionId) continue;
        byId.set(row.learningSessionId, row);
    }
    return [...byId.values()]
        .sort((a, b) => Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0))
        .slice(0, cap)
        .map(clientViewSession);
}

export async function refreshLessonMetaAfterChat(uid, learningSessionId, userMessage, assistantReply) {
    const session = await getLearningSession(uid, learningSessionId);
    if (!session) return null;
    const patch = {
        lastPreview: String(assistantReply || "")
            .replace(/[#*_`]/g, "")
            .trim()
            .slice(0, 140),
    };
    const currentTitle = String(session.lessonTitle || "").trim();
    const generic =
        !currentTitle ||
        currentTitle === session.topic ||
        /^Sarah Learn:/i.test(currentTitle) ||
        currentTitle === "New lesson" ||
        currentTitle === "Learning lesson";
    if (generic) {
        patch.lessonTitle = deriveLessonTitle(userMessage, session);
    }
    return updateLearningSession(uid, learningSessionId, patch);
}

export async function getLearningSession(uid, learningSessionId) {
    const key = memKey(uid, `${PERSONAL_SARAH_COLLECTIONS.LEARNING_SESSIONS}:${learningSessionId}`);
    let row = memorySessions.get(key);
    if (!row && useAdminBackend()) {
        const snap = await getDoc(personalSarahDocRef(uid, PERSONAL_SARAH_COLLECTIONS.LEARNING_SESSIONS, learningSessionId));
        if (snap.exists()) {
            row = snap.data();
            memorySessions.set(key, row);
        }
    }
    if (!row || row.uid !== uid) return null;
    return clientViewSession(row);
}

export async function updateLearningSession(uid, learningSessionId, patch = {}) {
    const row = await getLearningSession(uid, learningSessionId);
    if (!row) return null;
    const next = {
        ...row,
        ...patch,
        learningSessionId,
        uid,
        updatedAt: new Date().toISOString(),
    };
    if (patch.pedagogyPhase && !canTransition(row.pedagogyPhase, patch.pedagogyPhase)) {
        next.pedagogyPhase = row.pedagogyPhase;
    }
    await saveDoc(uid, PERSONAL_SARAH_COLLECTIONS.LEARNING_SESSIONS, learningSessionId, next);
    return clientViewSession(next);
}

/**
 * Build orchestrator blocks for active learning session.
 */
export async function buildLearningChatContext(uid, learningSessionId, message, opts = {}) {
    const session = await getLearningSession(uid, learningSessionId);
    if (!session) return null;
    const classified = classifyLearningContext({
        message,
        hasImage: opts.hasImage,
        formalAssessmentFlag: opts.formalAssessmentFlag,
    });
    const node = session.curriculumNodeId ? getCurriculumNode(session.curriculumNodeId) : null;
    let pedagogyPhase = session.pedagogyPhase;
    if (/\b(wait|don'?t understand|explain again|repeat)\b/i.test(message)) {
        pedagogyPhase = defaultNextPhase(pedagogyPhase, { interruptExplain: true });
    } else if (/\b(next|go on|continue)\b/i.test(message)) {
        pedagogyPhase = defaultNextPhase(pedagogyPhase, { advance: true });
    }
    const updated = await updateLearningSession(uid, learningSessionId, {
        learningContext: classified.learningContext,
        integrityPolicy: classified.policy,
        pedagogyPhase,
    });
    const curriculumBlock = formatCurriculumBlockForPrompt(node);
    const levelHint = inferLearnerLevelHint(message, session);
    const promptBlock = `Sarah Learn tutoring session (active):
Subject: ${updated.subject}
Topic: ${updated.topic}
Learner level hint: ${levelHint}
Pedagogy phase: ${updated.pedagogyPhase} (${phaseLabel(updated.pedagogyPhase)})
Learning context: ${updated.learningContext}

You are Sarah the teacher — not quick chat. Be patient, warm, and encouraging. Explain concepts in depth with worked examples, analogies, and checkpoints ("Does that make sense?" / "Try this yourself before we continue").
Adapt tone and complexity to the learner level (young child vs high school vs university).
For assignments and uploaded work: coach step by step; do not hand in finished answers — help the learner attempt first, then guide.
Follow the seven-step teaching method. In guided_practice and homework_coach do not reveal the final answer before the learner attempts.
Format replies in rich markdown: short intro, **Key idea**, numbered steps, bullet tips, and a brief recap when helpful.
${curriculumBlock}`;
    const learningUi = {
        phase: updated.pedagogyPhase,
        phaseLabel: phaseLabel(updated.pedagogyPhase),
        learningContext: updated.learningContext,
        subject: updated.subject,
        topic: updated.topic,
    };
    if (updated.pedagogyPhase === "guided_practice" || updated.pedagogyPhase === "independent_practice") {
        learningUi.exercise = {
            id: `ex-${learningSessionId}`,
            promptMarkdown: `Try a Grade ${updated.gradeBand || "10"} ${updated.subject} question on **${updated.topic}**. Show your reasoning, then tap **Submit answer**.`,
        };
    }
    return {
        session: updated,
        promptBlock,
        learningUi,
        chatSessionId: updated.chatSessionId,
    };
}

export async function submitLearningAttempt(uid, input = {}) {
    const learningSessionId = String(input.learningSessionId || "").trim();
    const session = await getLearningSession(uid, learningSessionId);
    if (!session) {
        throw Object.assign(new Error("Learning session not found"), { status: 404, code: "LEARNING_SESSION_NOT_FOUND" });
    }
    const answer = String(input.answer || "").trim();
    if (!answer) {
        throw Object.assign(new Error("answer required"), { status: 400, code: "ANSWER_REQUIRED" });
    }
    const attemptId = createAttemptId();
    const mustNotRevealAnswer =
        session.learningContext === "homework_coach" || session.learningContext === "formal_assessment";
    const correct = answer.length > 12;
    const markResult = {
        correct,
        partialCredit: correct ? 1 : 0.4,
        errorTags: correct ? [] : ["needs_review"],
        feedback: correct
            ? "Good reasoning — you are on the right track."
            : "You're close. Re-read the question and check the step where you chose an operation or definition.",
        suggestedPhase: correct ? "reinforce" : "guided_practice",
        mustNotRevealAnswer: !correct && mustNotRevealAnswer,
    };
    const attemptRow = {
        attemptId,
        learningSessionId,
        uid,
        answer: answer.slice(0, 4000),
        markResult,
        createdAt: new Date().toISOString(),
    };
    await saveDoc(uid, PERSONAL_SARAH_COLLECTIONS.LEARNING_ATTEMPTS, attemptId, attemptRow);
    const topicKey = topicKeyFromNode(session.curriculumNodeId, session.subject, session.topic);
    const masteryKey = memKey(uid, `${PERSONAL_SARAH_COLLECTIONS.MASTERY_TOPICS}:${topicKey}`);
    const prev = memoryMastery.get(masteryKey) || { topicKey, uid, score: 0.5, attempts: 0 };
    const score = Math.min(1, Math.max(0, prev.score * 0.7 + (markResult.partialCredit || 0) * 0.3));
    const masteryRow = {
        ...prev,
        topicKey,
        uid,
        subject: session.subject,
        topic: session.topic,
        score,
        attempts: (prev.attempts || 0) + 1,
        lastPractisedAt: new Date().toISOString(),
        errorTags: markResult.errorTags,
    };
    await saveDoc(uid, PERSONAL_SARAH_COLLECTIONS.MASTERY_TOPICS, topicKey.replace(/[/\\]/g, "_"), masteryRow);

    await updateLearningSession(uid, learningSessionId, {
        pedagogyPhase: defaultNextPhase(session.pedagogyPhase, {
            attemptSubmitted: true,
            assessmentComplete: true,
        }),
        lastMark: markResult,
    });

    return { attemptId, markResult, learningUi: { phase: markResult.suggestedPhase, feedback: markResult.feedback } };
}

export async function getLearningProgress(uid) {
    const strengths = [];
    const needsPractice = [];
    for (const [key, row] of memoryMastery) {
        if (!key.startsWith(`${uid}:`)) continue;
        const item = {
            topicKey: row.topicKey,
            subject: row.subject,
            topic: row.topic,
            score: row.score,
            lastPractisedAt: row.lastPractisedAt,
        };
        if (row.score >= 0.75) strengths.push(item);
        else needsPractice.push(item);
    }
    const profile = await loadProfile(uid);
    return {
        profile: profile || null,
        strengths: strengths.sort((a, b) => b.score - a.score).slice(0, 12),
        needsPractice: needsPractice.sort((a, b) => a.score - b.score).slice(0, 12),
    };
}

export function __resetLearningStoreForTests() {
    memoryProfile.clear();
    memorySessions.clear();
    memoryAttempts.clear();
    memoryMastery.clear();
}