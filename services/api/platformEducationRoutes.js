/**
 * SL-03 — read-only platform curriculum APIs.
 */
import {
    listCurricula,
    listCurriculaForCountry,
    getCurriculum,
    searchCurriculumNodes,
    getCurriculumNode,
} from "../education/curriculumStore.js";
import { getEducationMarketOptions } from "../education/educationMarketCatalog.js";

export function mountPlatformEducationRoutes(app) {
    app.get("/api/platform/education/curricula", (req, res) => {
        const country = String(req.query?.country || "").slice(0, 4);
        res.json({ curricula: country ? listCurriculaForCountry(country) : listCurricula() });
    });

    app.get("/api/platform/education/market-options", (req, res) => {
        const country = String(req.query?.country || "ZA").slice(0, 4);
        res.json({ options: getEducationMarketOptions(country) });
    });

    app.get("/api/platform/education/curricula/:curriculumId", (req, res) => {
        const row = getCurriculum(req.params.curriculumId);
        if (!row) return res.status(404).json({ error: "Curriculum not found", code: "CURRICULUM_NOT_FOUND" });
        res.json({ curriculum: row });
    });

    app.get("/api/platform/education/nodes/search", (req, res) => {
        const nodes = searchCurriculumNodes({
            q: req.query?.q,
            subject: req.query?.subject,
            educationLevel: req.query?.educationLevel,
            gradeBand: req.query?.gradeBand,
            limit: req.query?.limit,
        });
        res.json({ nodes });
    });

    app.get("/api/platform/education/nodes/:nodeId", (req, res) => {
        const node = getCurriculumNode(req.params.nodeId);
        if (!node) return res.status(404).json({ error: "Node not found", code: "CURRICULUM_NODE_NOT_FOUND" });
        res.json({ node });
    });
}