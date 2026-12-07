/**
 * Normalize SDP for browser setRemoteDescription (CRLF, unfold, trim).
 * @param {string} sdp
 */
export function normalizeSdpForWebRtc(sdp) {
    let text = String(sdp || "")
        .replace(/\uFEFF/g, "")
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n");

    if (text.includes("v=0") && !text.includes("\n") && text.includes("\\n")) {
        text = text.replace(/\\n/g, "\n");
    }

    const raw = text.split("\n");
    const unfolded = [];
    for (const line of raw) {
        if (line.startsWith(" ") && unfolded.length) {
            unfolded[unfolded.length - 1] += line.slice(1);
        } else {
            unfolded.push(line);
        }
    }

    const lines = unfolded
        .map((line) => repairIceAttributeLine(line.trimEnd()))
        .filter((line) => line.length > 0);

    return `${lines.join("\r\n")}\r\n`;
}

/**
 * Some signaling paths turn '+' into space inside ice-ufrag / ice-pwd.
 * @param {string} line
 */
function repairIceAttributeLine(line) {
    const m = line.match(/^a=ice-(pwd|ufrag):(.+)$/);
    if (!m) return line;
    const val = m[2];
    if (!val.includes(" ") || val.includes("+")) return line;
    if (/[^A-Za-z0-9+/ ]/.test(val)) return line;
    return `a=ice-${m[1]}:${val.replace(/ /g, "+")}`;
}