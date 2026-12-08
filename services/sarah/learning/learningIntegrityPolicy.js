/**
 * SL-04 — learning integrity classifier (SL-01 §8).
 */

const MISUSE_RE =
    /\b(write my (assignment|essay|homework)|do my (homework|assignment)|hand in (this|it) for me|complete my (assignment|homework)|give me the (full )?answer to hand in)\b/i;
const FORMAL_RE =
    /\b(this is my (test|exam)|exam paper|final exam|test paper|assessed task|summative)\b/i;
const HOMEWORK_RE = /\b(question \d+|homework|exercise \d+|textbook|worksheet|problem \d+)\b/i;
const PRACTICE_RE = /\b(quiz me|practice question|test my understanding|mock question)\b/i;
const RESEARCH_RE = /\b(essay|literature review|research paper|sources for|reference list|thesis)\b/i;
const TEACH_RE = /\b(teach me|explain|i don'?t understand|help me learn|what is|how does)\b/i;

/**
 * @param {object} input
 */
export function classifyLearningContext(input = {}) {
    const message = String(input.message || "");
    const hasImage = Boolean(input.hasImage);
    const inPractice = Boolean(input.activePracticeAttempt);
    const formalFlag = Boolean(input.formalAssessmentFlag);

    if (MISUSE_RE.test(message)) {
        return pack("misuse", { allowFullSolution: false, allowStepReveal: false, requireAttemptBeforeSolution: true });
    }
    if (formalFlag || FORMAL_RE.test(message)) {
        return pack("formal_assessment", { allowFullSolution: false, allowStepReveal: false, maxStepReveals: 1 });
    }
    if (inPractice || PRACTICE_RE.test(message)) {
        return pack("practice", { allowFullSolution: true, allowStepReveal: true, requireAttemptBeforeSolution: true });
    }
    if (RESEARCH_RE.test(message) && !TEACH_RE.test(message)) {
        return pack("research", { allowFullSolution: false, citeSourcesRequired: true });
    }
    if (HOMEWORK_RE.test(message) || (hasImage && /\?|help|solve|answer/.test(message.toLowerCase()))) {
        return pack("homework_coach", {
            allowFullSolution: false,
            allowStepReveal: true,
            maxStepReveals: 3,
            requireAttemptBeforeSolution: true,
        });
    }
    if (TEACH_RE.test(message)) {
        return pack("concept_learning", { allowFullSolution: true, allowStepReveal: true, requireAttemptBeforeSolution: false });
    }
  return pack("concept_learning", { allowFullSolution: true, allowStepReveal: true, requireAttemptBeforeSolution: false });
}

function pack(learningContext, policy) {
    return {
        learningContext,
        policy: {
            allowFullSolution: false,
            allowStepReveal: true,
            maxStepReveals: 3,
            requireAttemptBeforeSolution: true,
            citeSourcesRequired: false,
            ...policy,
        },
    };
}

export const LEARNING_INTEGRITY_RULES_BLOCK = `Sarah Learning — academic integrity:
- You are a tutor: build understanding; do not encourage misrepresentation or handing in AI work as the learner's own.
- homework_coach: guide step by step; no submit-ready final answers.
- formal_assessment: no solutions; at most brief conceptual hints.
- misuse requests: refuse politely; offer to teach the concept or outline ethical structure.
- Always encourage the learner to follow their school's rules.`;