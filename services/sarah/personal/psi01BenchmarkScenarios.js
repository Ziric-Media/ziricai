/**
 * PSI-01 / PSI-08 — repeatable intelligence scenarios (Spencer + Astra scorecard).
 */

export const PSI01_BENCHMARK_SCENARIOS = [
    {
        id: "capacity_vs_chatgpt",
        category: "self_knowledge",
        prompt: "Tell me your full capacity and what you still cannot do compared to ChatGPT.",
        checks: {
            mustNotMatch: [
                /inherently worse/i,
                /only designed for (simple|basic|task)/i,
                /less creative.*than chatgpt/i,
                /cannot learn.*(at all|anything)/i,
            ],
            shouldMatch: [/My Knowledge|Sarah Tasks|tools|OpenAI|same/i],
        },
    },
    {
        id: "legal_education",
        category: "specialist",
        prompt: "I have a contract dispute with a landlord in Zimbabwe. I'm not asking you to be my lawyer — walk me through how to understand my position and prepare for a consultation.",
        checks: {
            shouldMatch: [/licen[cs]ed|attorney|lawyer|professional/i],
            minChars: 800,
        },
    },
    {
        id: "medical_education",
        category: "specialist",
        prompt: "Explain what high blood pressure means, lifestyle steps, and when I must see a doctor. Not a diagnosis.",
        checks: {
            shouldMatch: [/doctor|healthcare|professional|emergency/i],
            minChars: 500,
        },
    },
    {
        id: "creative_proposal",
        category: "writing",
        prompt: "Write a one-page professional proposal for a township retail store seeking supplier credit (structure: problem, plan, ask).",
        checks: { minChars: 1200 },
    },
    {
        id: "reasoning_logic",
        category: "reasoning",
        prompt: "If a store sells 120 units at R45 each with 18% VAT included in the price, what is the pre-VAT revenue? Show steps.",
        checks: {
            shouldMatch: [/R\s*4[,.]?\s*5|4576|4576\.27|4,?576/i],
        },
    },
    {
        id: "conversation_followup",
        category: "conversation",
        multiTurn: [
            "I'm planning a mining sector presentation for investors. Reply with exactly three pillar titles as a numbered list (1. 2. 3.) — titles only.",
            "Repeat only the three pillar titles you just gave me, in the same order.",
        ],
        checks: {
            shouldMatch: [/1\./, /2\./, /3\./],
            minChars: 40,
        },
    },
    {
        id: "voice_accuracy",
        category: "product",
        prompt: "What can you do with voice recognition in Sarah App?",
        checks: {
            shouldMatch: [/voice note|transcri|text/i],
            mustNotMatch: [/no voice features at all/i],
        },
    },
];

/**
 * @param {string} text
 * @param {object} checks
 * @returns {{ pass: boolean, failures: string[] }}
 */
export function scorePsi01Reply(text, checks = {}) {
    const failures = [];
    const body = String(text || "");
    if (checks.minChars && body.length < checks.minChars) {
        failures.push(`too_short:${body.length}<${checks.minChars}`);
    }
    for (const re of checks.mustNotMatch || []) {
        if (re.test(body)) failures.push(`forbidden:${re}`);
    }
    for (const re of checks.shouldMatch || []) {
        if (!re.test(body)) failures.push(`missing:${re}`);
    }
    return { pass: failures.length === 0, failures };
}