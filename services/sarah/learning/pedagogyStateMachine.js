/**
 * SL-04 — pedagogy FSM (SL-01 §7).
 */

export const PEDAGOGY_PHASES = [
    "diagnose",
    "explain",
    "demonstrate",
    "guided_practice",
    "independent_practice",
    "assess",
    "reinforce",
];

const EDGES = {
    diagnose: ["explain"],
    explain: ["demonstrate", "explain"],
    demonstrate: ["guided_practice", "explain"],
    guided_practice: ["independent_practice", "explain", "assess"],
    independent_practice: ["assess", "guided_practice"],
    assess: ["reinforce", "guided_practice"],
    reinforce: ["diagnose", "reinforce"],
};

export function phaseLabel(phase) {
    const map = {
        diagnose: "Understanding you",
        explain: "Explaining",
        demonstrate: "Worked example",
        guided_practice: "Guided practice",
        independent_practice: "Your turn",
        assess: "Checking your work",
        reinforce: "Strengthening",
    };
    return map[phase] || phase;
}

export function canTransition(from, to) {
    const f = String(from || "diagnose");
    const t = String(to || "");
    if (!PEDAGOGY_PHASES.includes(t)) return false;
    if (f === t) return true;
    return (EDGES[f] || []).includes(t);
}

export function defaultNextPhase(current, signal = {}) {
    const phase = String(current || "diagnose");
    if (signal.interruptExplain) return canTransition(phase, "explain") ? "explain" : phase;
    if (signal.attemptSubmitted) {
        if (phase === "independent_practice" || phase === "guided_practice") return "assess";
    }
    if (signal.assessmentComplete) return "reinforce";
    if (signal.masteryOk && phase === "reinforce") return "reinforce";
    const order = PEDAGOGY_PHASES;
    const idx = order.indexOf(phase);
    if (idx >= 0 && idx < order.length - 1 && signal.advance) return order[idx + 1];
    return phase;
}

export function assertFsmInvariant(state) {
    const phase = state?.pedagogyPhase;
    const ctx = state?.learningContext;
    if (phase === "guided_practice" && (ctx === "homework_coach" || ctx === "formal_assessment")) {
        if (state.lastMark?.correct === false && state.lastMark?.mustNotRevealAnswer === false) {
            return { ok: false, code: "FSM_ANSWER_LEAK" };
        }
    }
    if (ctx === "formal_assessment" && phase === "demonstrate" && state?.policy?.allowFullSolution) {
        return { ok: false, code: "FSM_FORMAL_SOLUTION" };
    }
    return { ok: true };
}