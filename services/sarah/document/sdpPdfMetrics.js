/**
 * SDP-03 — lightweight PDF metrics without full parse.
 */

/** @param {Buffer} buffer */
export function countPdfPages(buffer) {
    if (!Buffer.isBuffer(buffer) || buffer.length < 8) return 1;
    const latin = buffer.toString("latin1");
    const typePage = latin.match(/\/Type\s*\/Page(?!s)/g);
    if (typePage?.length) return typePage.length;
    const kids = latin.match(/\/Count\s+(\d+)/g);
    if (kids?.length) {
        const last = kids[kids.length - 1].match(/(\d+)/);
        if (last) return Math.max(1, Number(last[1]) || 1);
    }
    return 1;
}

/** @param {number} byteLength */
export function formatPdfByteLength(byteLength) {
    const bytes = Number(byteLength) || 0;
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${bytes} B`;
}