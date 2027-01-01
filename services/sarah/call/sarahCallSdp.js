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
    let val = String(m[2] || "").trim();
    if (val.startsWith('"') && val.endsWith('"')) {
        val = val.slice(1, -1);
    }
  if (val.includes(" ") && !val.includes("+") && /^[A-Za-z0-9+/ ]+$/.test(val)) {
        val = val.replace(/ /g, "+");
    }
    val = val.replace(/[\r\n\t]/g, "");
    if ((val.includes("/") || val.includes("+")) && /^[A-Za-z0-9+/]+$/.test(val)) {
        return `a=ice-${m[1]}:"${val}"`;
    }
    return `a=ice-${m[1]}:${val}`;
}

/**
 * Chromium/Android WebRTC can reject unquoted ice-pwd values that contain "/".
 * @param {string} sdp
 */
export function sanitizeAndroidWebRtcAnswer(sdp) {
    const normalized = normalizeSdpForWebRtc(sdp);
    const lines = normalized.split(/\r?\n/).filter((l) => l.length > 0);
    const out = lines.filter((line) => !/^a=extmap-allow-mixed$/i.test(line.trim()));
    return `${out.join("\r\n")}\r\n`;
}