/**
 * SDP-01/02 — markdown → professional PDF (templates, cover, tables).
 */
import PDFDocument from "pdfkit";
import { markdownToLayoutBlocks } from "./sdpMarkdownBlocks.js";
import { resolveSdpDocumentTemplate, SDP_TABLE_THEME } from "./sdpDocumentTemplates.js";
import { drawPdfTable } from "./sdpPdfTable.js";
import { formatSourcesAsMarkdownList } from "./sdpResearchDocumentPlanner.js";

const MARGIN = 56;
const FOOTER_Y_OFFSET = 28;
const RUNNING_HEADER_H = 20;
const BODY_TOP = MARGIN + RUNNING_HEADER_H;
const BODY_COLOR = "#1a1a1f";
const MUTED = "#5c5c6a";

function stripInlineMarkdown(text) {
    return String(text || "")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/\*([^*]+)\*/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
}

/**
 * @param {import('pdfkit').default} doc
 * @param {object} template
 * @param {object} meta
 */
function drawCoverPage(doc, template, meta) {
    const { page } = doc;
    const w = page.width;
    const h = page.height;
    const accent = template.accent;

    doc.save();
    doc.rect(0, 0, w, 132).fill(accent);
    doc.font("Helvetica-Bold").fontSize(11).fillColor("#ffffff");
    doc.text("Sarah Document Studio", MARGIN, 42, { width: w - MARGIN * 2 });
    doc.font("Helvetica").fontSize(9).fillColor("#f0edf8");
    doc.text("ZiricAI · Personal Sarah", MARGIN, 58, { width: w - MARGIN * 2 });
    doc.restore();

    const titleY = h * 0.36;
    doc.font("Helvetica").fontSize(11).fillColor(MUTED);
    doc.text(template.label.toUpperCase(), MARGIN, titleY - 28, { width: w - MARGIN * 2, characterSpacing: 1.2 });

    doc.font("Helvetica-Bold").fontSize(30).fillColor(accent);
    doc.text(meta.title, MARGIN, titleY, { width: w - MARGIN * 2, lineGap: 4 });

    let metaY = doc.y + 28;
    doc.font("Helvetica").fontSize(11).fillColor(BODY_COLOR);
    doc.text(
        `Date: ${meta.dateLabel}`,
        MARGIN,
        metaY,
        { width: w - MARGIN * 2 }
    );
    metaY = doc.y + 6;
    if (meta.preparedFor) {
        doc.text(`Prepared for: ${meta.preparedFor}`, MARGIN, metaY, { width: w - MARGIN * 2 });
        metaY = doc.y + 6;
    }
    doc.fontSize(10).fillColor(MUTED);
    doc.text("Prepared with Sarah — review before external circulation.", MARGIN, metaY, { width: w - MARGIN * 2 });

    if (template.confidentiality) {
        doc.font("Helvetica-Bold").fontSize(9).fillColor("#8b4513");
        doc.text("CONFIDENTIAL — FOR INTENDED RECIPIENTS ONLY", MARGIN, h - MARGIN - 36, {
            width: w - MARGIN * 2,
            align: "center",
        });
    }

    doc.save();
    doc.strokeColor(accent).lineWidth(3).moveTo(MARGIN, h - MARGIN - 52).lineTo(w - MARGIN, h - MARGIN - 52).stroke();
    doc.restore();
}

/**
 * @param {{ title: string, markdown: string, docType?: string, sources?: Array<{ title?: string, url?: string }>, preparedFor?: string }} input
 * @returns {Promise<Buffer>}
 */
export async function renderMarkdownDocumentPdf(input) {
    const title = String(input.title || "Document").slice(0, 200);
    const markdown = String(input.markdown || "").slice(0, 120_000);
    const docType = String(input.docType || "report").slice(0, 48);
    const sources = Array.isArray(input.sources) ? input.sources.slice(0, 40) : [];
    const generatedAt = new Date();
    const template = resolveSdpDocumentTemplate(docType);
    const dateLabel = generatedAt.toLocaleDateString("en-ZA", {
        year: "numeric",
        month: "long",
        day: "numeric",
    });

    const blocks = markdownToLayoutBlocks(markdown);
    const hasReferencesHeading = blocks.some(
        (b) =>
            b.type === "heading" &&
            /^(references|source register|bibliography)$/i.test(String(b.text || "").trim())
    );
    if (sources.length && !hasReferencesHeading) {
        const numbered = formatSourcesAsMarkdownList(sources).split("\n").filter(Boolean);
        blocks.push({ type: "heading", level: 2, text: "References" });
        blocks.push({ type: "ordered", items: numbered.map((line) => line.replace(/^\d+\.\s*/, "")) });
    }

    const doc = new PDFDocument({
        size: "A4",
        margins: { top: BODY_TOP, bottom: MARGIN + FOOTER_Y_OFFSET, left: MARGIN, right: MARGIN },
    });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));

    const pageWidth = doc.page.width - MARGIN * 2;
    let pageNum = 0;
    let bodyStarted = false;

    const drawPageFooter = (num) => {
        const yFoot = doc.page.height - MARGIN;
        doc.save();
        doc.fontSize(8).fillColor(MUTED);
        doc.font("Helvetica");
        doc.text("Sarah Document Studio · ZiricAI", MARGIN, yFoot, {
            width: pageWidth * 0.65,
            align: "left",
            lineBreak: false,
        });
        doc.text(`Page ${num}`, MARGIN, yFoot, { width: pageWidth, align: "right", lineBreak: false });
        doc.restore();
    };

    const drawRunningHeader = () => {
        doc.save();
        doc.font("Helvetica").fontSize(8).fillColor(MUTED);
        const shortTitle = title.length > 56 ? `${title.slice(0, 53)}…` : title;
        doc.text(shortTitle, MARGIN, MARGIN - 4, { width: pageWidth * 0.62, lineBreak: false });
        doc.text(template.label, MARGIN, MARGIN - 4, { width: pageWidth, align: "right", lineBreak: false });
        doc.strokeColor("#e8e8ef").lineWidth(0.5).moveTo(MARGIN, MARGIN + 12).lineTo(MARGIN + pageWidth, MARGIN + 12).stroke();
        doc.restore();
        doc.y = BODY_TOP;
    };

    const startNewPage = ({ withRunningHeader = true } = {}) => {
        drawPageFooter(pageNum);
        doc.addPage();
        pageNum += 1;
        if (bodyStarted && withRunningHeader) {
            drawRunningHeader();
        }
    };

    const bottomLimit = () => doc.page.height - MARGIN - FOOTER_Y_OFFSET - 8;

    const ensureSpace = (need = 40) => {
        if (doc.y + need > bottomLimit()) {
            startNewPage();
        }
    };

    const drawResearchIntegrityCallout = () => {
        const boxH = 72;
        ensureSpace(boxH + 12);
        const y0 = doc.y;
        doc.save();
        doc.roundedRect(MARGIN, y0, pageWidth, boxH, 6).fill("#f4f2fb");
        doc.restore();
        doc.font("Helvetica-Bold").fontSize(10).fillColor(template.accent);
        doc.text("Research integrity", MARGIN + 10, y0 + 10, { width: pageWidth - 20 });
        doc.font("Helvetica").fontSize(9).fillColor(BODY_COLOR);
        doc.text(
            "Key findings should match numbered references. Assumptions and recommendations are labelled separately — they are not presented as verified fact.",
            MARGIN + 10,
            y0 + 26,
            { width: pageWidth - 20, lineGap: 2 }
        );
        doc.y = y0 + boxH + 10;
    };

    let showResearchCallout = docType === "research_report";

    if (template.cover) {
        pageNum = 1;
        drawCoverPage(doc, template, {
            title,
            dateLabel,
            preparedFor: input.preparedFor ? String(input.preparedFor).slice(0, 120) : null,
        });
        drawPageFooter(pageNum);
        doc.addPage();
        pageNum = 2;
        bodyStarted = true;
        drawRunningHeader();
        if (showResearchCallout) {
            drawResearchIntegrityCallout();
            showResearchCallout = false;
        }
    } else {
        pageNum = 1;
        bodyStarted = true;
        doc.fontSize(9).fillColor(MUTED);
        doc.text(template.label.toUpperCase(), { width: pageWidth, align: "left" });
        doc.moveDown(0.5);
        doc.font("Helvetica-Bold").fontSize(22).fillColor(template.accent);
        doc.text(title, { width: pageWidth, align: "left" });
        doc.moveDown(0.4);
        doc.font("Helvetica").fontSize(10).fillColor(MUTED);
        doc.text(`Prepared ${dateLabel}`, { width: pageWidth });
        if (input.preparedFor) {
            doc.text(`For: ${String(input.preparedFor).slice(0, 120)}`, { width: pageWidth });
        }
        doc.moveDown(1.2);
        if (showResearchCallout) {
            drawResearchIntegrityCallout();
            showResearchCallout = false;
        }
    }

    for (const block of blocks) {
        if (block.type === "table") {
            drawPdfTable(doc, block, {
                x: MARGIN,
                width: pageWidth,
                ensureSpace,
                theme: SDP_TABLE_THEME,
                tableHeaderBg: template.tableHeaderBg,
            });
            continue;
        }
        if (block.type === "rule") {
            ensureSpace(16);
            doc.moveDown(0.3);
            doc.strokeColor("#ddd").moveTo(MARGIN, doc.y).lineTo(MARGIN + pageWidth, doc.y).stroke();
            doc.moveDown(0.5);
            continue;
        }
        if (block.type === "heading") {
            const sizes = { 1: 16, 2: 14, 3: 12, 4: 11, 5: 10, 6: 10 };
            const size = sizes[block.level] || 12;
            ensureSpace(size + 20);
            doc.moveDown(0.6);
            doc.font("Helvetica-Bold").fontSize(size).fillColor(template.accent);
            const headingText = stripInlineMarkdown(block.text);
            doc.text(headingText, { width: pageWidth });
            doc.save();
            doc.strokeColor(template.accent).lineWidth(0.75).opacity(0.35);
            doc.moveTo(MARGIN, doc.y + 2).lineTo(MARGIN + Math.min(pageWidth, 120), doc.y + 2).stroke();
            doc.restore();
            doc.moveDown(0.4);
            continue;
        }
        if (block.type === "paragraph") {
            ensureSpace(24);
            doc.font("Helvetica").fontSize(11).fillColor(BODY_COLOR);
            doc.text(stripInlineMarkdown(block.text), { width: pageWidth, align: "left", lineGap: 3 });
            doc.moveDown(0.25);
            continue;
        }
        if (block.type === "bullet" || block.type === "ordered") {
            doc.font("Helvetica").fontSize(11).fillColor(BODY_COLOR);
            block.items.forEach((item, i) => {
                ensureSpace(20);
                const prefix = block.type === "ordered" ? `${i + 1}. ` : "• ";
                doc.text(prefix + stripInlineMarkdown(item), {
                    width: pageWidth,
                    indent: 14,
                    lineGap: 2,
                });
            });
            doc.moveDown(0.35);
        }
    }

    drawPageFooter(pageNum);

    doc.end();
    await new Promise((resolve, reject) => {
        doc.on("end", resolve);
        doc.on("error", reject);
    });
    const buffer = Buffer.concat(chunks);
    if (buffer.length < 5 || buffer.subarray(0, 5).toString("latin1") !== "%PDF-") {
        throw Object.assign(new Error("PDF render produced invalid output"), {
            status: 500,
            code: "SDP_PDF_INVALID",
        });
    }
    return buffer;
}