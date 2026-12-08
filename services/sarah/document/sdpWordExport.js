/**
 * SDP — Markdown → Word-compatible HTML (.doc download).
 */

function escapeHtml(s) {
    return String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

/**
 * @param {string} title
 * @param {string} markdown
 */
export function markdownToWordHtml(title, markdown) {
    const lines = String(markdown || "").split(/\r?\n/);
    const blocks = [];
    let inUl = false;
    const closeUl = () => {
        if (inUl) {
            blocks.push("</ul>");
            inUl = false;
        }
    };

    for (const raw of lines) {
        const line = raw.trimEnd();
        if (/^##\s+/.test(line)) {
            closeUl();
            blocks.push(`<h2>${escapeHtml(line.replace(/^##\s+/, ""))}</h2>`);
            continue;
        }
        if (/^#\s+/.test(line)) {
            closeUl();
            blocks.push(`<h1>${escapeHtml(line.replace(/^#\s+/, ""))}</h1>`);
            continue;
        }
        if (/^[-*]\s+/.test(line)) {
            if (!inUl) {
                blocks.push("<ul>");
                inUl = true;
            }
            blocks.push(`<li>${escapeHtml(line.replace(/^[-*]\s+/, ""))}</li>`);
            continue;
        }
        closeUl();
        if (!line.trim()) {
            blocks.push("<p>&nbsp;</p>");
        } else {
            blocks.push(`<p>${escapeHtml(line)}</p>`);
        }
    }
    closeUl();

    const safeTitle = escapeHtml(title || "Document");
    return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><title>${safeTitle}</title></head>
<body style="font-family: Calibri, Arial, sans-serif; font-size: 11pt; line-height: 1.5;">
<h1>${safeTitle}</h1>
${blocks.join("\n")}
</body></html>`;
}

/**
 * @param {string} title
 * @param {string} markdown
 * @returns {Buffer}
 */
export function markdownToWordBuffer(title, markdown) {
    return Buffer.from(markdownToWordHtml(title, markdown), "utf8");
}

export function wordFileNameFromTitle(title) {
    const base = String(title || "document")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 56);
    return `${base || "sarah-document"}.doc`;
}