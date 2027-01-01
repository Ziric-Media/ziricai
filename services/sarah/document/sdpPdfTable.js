/**
 * SDP-02 — pipe tables in PDF (pdfkit).
 */

function stripCell(text) {
    return String(text || "")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/\*([^*]+)\*/g, "$1")
        .trim();
}

function parseTableRow(line) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|")) return null;
    const inner = trimmed.replace(/^\|/, "").replace(/\|$/, "");
    return inner.split("|").map((c) => stripCell(c));
}

/**
 * @param {string[]} headers
 * @param {string[][]} rows
 * @param {number} totalWidth
 */
function computeColumnWidths(headers, rows, totalWidth) {
    const cols = headers.length;
    const maxLens = headers.map((h, i) => {
        let max = stripCell(h).length;
        for (const row of rows) {
            const cell = stripCell(row[i] || "");
            if (cell.length > max) max = cell.length;
        }
        return Math.max(max, 4);
    });
    const sum = maxLens.reduce((a, b) => a + b, 0) || cols;
    const widths = maxLens.map((len) => Math.max(48, (len / sum) * totalWidth));
    const widthSum = widths.reduce((a, b) => a + b, 0);
    if (widthSum > totalWidth) {
        const scale = totalWidth / widthSum;
        return widths.map((w) => w * scale);
    }
    if (widthSum < totalWidth) {
        widths[widths.length - 1] += totalWidth - widthSum;
    }
    return widths;
}

/**
 * @param {import('pdfkit').default} doc
 * @param {{ headers: string[], rows: string[][] }} table
 * @param {object} opts
 */
export function drawPdfTable(doc, table, opts) {
    const { x, width, ensureSpace, theme, tableHeaderBg } = opts;
    const headers = table.headers || [];
    const rows = table.rows || [];
    if (!headers.length) return;

    const colWidths = computeColumnWidths(headers, rows, width);
    const cellPad = 5;
    const fontSize = 9;
    const border = theme?.border || "#c8c8d4";
    const bodyColor = theme?.body || "#1a1a1f";
    const stripe = theme?.rowStripe || "#f6f6fa";
    const headerBg = tableHeaderBg || theme?.tableHeaderBg || "#4a3f8c";

    const measureRow = (cells, bold) => {
        doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(fontSize);
        let maxH = fontSize + cellPad * 2;
        cells.forEach((cell, i) => {
            const h = doc.heightOfString(stripCell(cell), {
                width: Math.max(20, colWidths[i] - cellPad * 2),
            });
            maxH = Math.max(maxH, h + cellPad * 2);
        });
        return maxH;
    };

    const paintRow = (cells, { header = false, stripeFill = false }) => {
        const rowH = measureRow(cells, header);
        ensureSpace(rowH + 6);
        const y0 = doc.y;
        let cx = x;
        for (let i = 0; i < colWidths.length; i += 1) {
            const w = colWidths[i];
            if (header) {
                doc.save();
                doc.rect(cx, y0, w, rowH).fill(headerBg);
                doc.restore();
            } else if (stripeFill) {
                doc.save();
                doc.rect(cx, y0, w, rowH).fill(stripe);
                doc.restore();
            }
            doc.save();
            doc.rect(cx, y0, w, rowH).strokeColor(border).lineWidth(0.5).stroke();
            doc.restore();
            doc
                .font(header ? "Helvetica-Bold" : "Helvetica")
                .fontSize(fontSize)
                .fillColor(header ? "#ffffff" : bodyColor);
            doc.text(stripCell(cells[i] || ""), cx + cellPad, y0 + cellPad, {
                width: w - cellPad * 2,
                lineGap: 1,
            });
            cx += w;
        }
        doc.y = y0 + rowH;
    };

    paintRow(headers, { header: true });
    rows.forEach((row, idx) => {
        const cells = headers.map((_, i) => row[i] ?? "");
        paintRow(cells, { stripeFill: idx % 2 === 1 });
    });
    doc.moveDown(0.4);
}

export { parseTableRow };