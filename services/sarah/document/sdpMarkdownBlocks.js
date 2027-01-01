/**
 * SDP-01/02 — markdown → layout blocks (headings, lists, GFM pipe tables).
 */
import { parseTableRow } from "./sdpPdfTable.js";

function isTableSeparatorLine(line) {
    const cells = parseTableRow(line.trim());
    if (!cells?.length) return false;
    return cells.every((c) => /^:?-{3,}:?$/.test(String(c).trim()));
}

/**
 * @param {string} markdown
 * @returns {Array<object>}
 */
export function markdownToLayoutBlocks(markdown) {
    const lines = String(markdown || "").replace(/\r\n/g, "\n").split("\n");
    /** @type {Array<object>} */
    const blocks = [];
    let para = [];
    let list = null;

    const flushPara = () => {
        const text = para.join(" ").trim();
        if (text) blocks.push({ type: "paragraph", text });
        para = [];
    };
    const flushList = () => {
        if (list?.items?.length) blocks.push(list);
        list = null;
    };

    for (let i = 0; i < lines.length; i += 1) {
        const raw = lines[i];
        const line = raw.trimEnd();
        const trimmed = line.trim();

        if (!trimmed) {
            flushPara();
            flushList();
            continue;
        }

        const tableHeader = parseTableRow(trimmed);
        if (tableHeader && lines[i + 1] && isTableSeparatorLine(lines[i + 1])) {
            flushPara();
            flushList();
            const headers = tableHeader;
            i += 2;
            /** @type {string[][]} */
            const rows = [];
            while (i < lines.length) {
                const rowLine = lines[i].trim();
                if (!rowLine) break;
                const rowCells = parseTableRow(rowLine);
                if (!rowCells || rowCells.length !== headers.length) break;
                rows.push(rowCells);
                i += 1;
            }
            i -= 1;
            blocks.push({ type: "table", headers, rows });
            continue;
        }

        if (/^---+$/.test(trimmed)) {
            flushPara();
            flushList();
            blocks.push({ type: "rule" });
            continue;
        }
        const heading = trimmed.match(/^(#{1,6})\s+(.+)$/);
        if (heading) {
            flushPara();
            flushList();
            blocks.push({ type: "heading", level: heading[1].length, text: heading[2].trim() });
            continue;
        }
        const bullet = trimmed.match(/^[-*•]\s+(.+)$/);
        if (bullet) {
            flushPara();
            if (!list || list.type !== "bullet") {
                flushList();
                list = { type: "bullet", items: [] };
            }
            list.items.push(bullet[1].trim());
            continue;
        }
        const ordered = trimmed.match(/^\d+[.)]\s+(.+)$/);
        if (ordered) {
            flushPara();
            if (!list || list.type !== "ordered") {
                flushList();
                list = { type: "ordered", items: [] };
            }
            list.items.push(ordered[1].trim());
            continue;
        }
        flushList();
        para.push(trimmed);
    }
    flushPara();
    flushList();
    return blocks;
}