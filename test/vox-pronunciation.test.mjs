import test from "node:test";
import assert from "node:assert/strict";

const { prepareSarahSpeechText } = await import("../services/sarah/personal/psi/vox/pronunciationProcessingLayer.js");
const { detectPassageLanguage, detectCandidateNameTokens } = await import(
    "../services/sarah/personal/psi/vox/shonaLanguageDetection.js"
);
const { getPublicLexiconPayload } = await import("../services/sarah/personal/psi/vox/pronunciationDictionary.js");

test("VOX-01 dictionary has Zimbabwe minister name", () => {
    const lex = getPublicLexiconPayload();
    const names = lex.entries.map((e) => e.written);
    assert.ok(names.includes("Mavetera"));
    assert.ok(names.includes("Tatenda"));
});

test("VOX-02 detects Shona greeting", () => {
    const d = detectPassageLanguage("Mhoroi Spencer, mangwanani!");
    assert.equal(d.lang, "sn");
});

test("VOX-03 applies dictionary to minister sentence", () => {
    const r = prepareSarahSpeechText("Dr. Tatenda Mavetera is Zimbabwe's ICT Minister.");
    assert.match(r.speak, /Tah-TEN-dah/);
    assert.match(r.speak, /Mah-veh-TEH-rah/);
    assert.equal(r.display, "Dr. Tatenda Mavetera is Zimbabwe's ICT Minister.");
});

test("VOX-06 user override wins over dictionary", () => {
    const r = prepareSarahSpeechText("Hello Tatenda.", {
        userOverrides: { Tatenda: "Tah-TEN-duh-custom" },
    });
    assert.match(r.speak, /Tah-TEN-duh-custom/);
});

test("VOX-07 acceptance phrase — English with local names", () => {
    const r = prepareSarahSpeechText("Mhoroi — Minister Tatenda Mavetera spoke in Harare.");
    assert.ok(r.applied.length >= 2);
    assert.ok(detectCandidateNameTokens(r.display).includes("Harare") || r.speak.includes("Hah-RAH-reh"));
});