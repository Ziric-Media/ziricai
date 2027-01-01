/**
 * VOX-04 — reference pronunciation audio catalog (files under static /assets/vox/reference/).
 */
import manifest from "./referenceAudioManifest.json" with { type: "json" };

export function getReferenceAudioManifest() {
    return manifest;
}

export function getReferenceAudioPublicList(baseUrl = "") {
    const prefix = String(baseUrl || "").replace(/\/$/, "");
    return (manifest.entries || []).map((e) => ({
        written: e.written,
        status: e.status,
        dialect: e.dialect || null,
        url: e.file ? `${prefix}/assets/vox/reference/${e.file}` : null,
    }));
}