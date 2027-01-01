/**
 * VOX-01 — backward-compatible exports (implementation in vox/).
 */
export { getPublicLexiconPayload, getPronunciationDictionary } from "./vox/pronunciationDictionary.js";
export { applyShonaPronunciationForTts, prepareSarahSpeechText } from "./vox/pronunciationProcessingLayer.js";