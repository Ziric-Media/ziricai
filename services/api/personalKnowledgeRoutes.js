/**
 * U3 — My Knowledge API (Sarah App).
 */
import express from "express";
import { requireConsumerScope } from "../auth/consumerAuth.js";
import {
    listKnowledgeSectionCatalog,
    listKnowledgeSections,
    getKnowledgeSection,
    upsertKnowledgeSection,
} from "../users/personalKnowledgeService.js";
import {
    createPersonalKnowledgeDocumentUpload,
    completePersonalKnowledgeDocumentUpload,
    listPersonalKnowledgeDocuments,
    getPersonalKnowledgeDocument,
} from "../users/personalKnowledgeDocumentService.js";

/**
 * @param {import('express').Express} app
 */
export function mountPersonalKnowledgeRoutes(app) {
    app.get("/api/personal-knowledge/catalog", requireConsumerScope(), (_req, res) => {
        res.json({ sections: listKnowledgeSectionCatalog() });
    });

    app.get("/api/personal-knowledge/sections", requireConsumerScope(), async (req, res) => {
        try {
            const sections = await listKnowledgeSections(req.consumerAuth.uid);
            res.json({ sections });
        } catch (err) {
            res.status(500).json({ error: err.message || "Failed to list sections" });
        }
    });

    app.get("/api/personal-knowledge/sections/:sectionKey", requireConsumerScope(), async (req, res) => {
        try {
            const section = await getKnowledgeSection(req.consumerAuth.uid, req.params.sectionKey);
            res.json({ section });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.put("/api/personal-knowledge/sections/:sectionKey", requireConsumerScope(), async (req, res) => {
        try {
            const section = await upsertKnowledgeSection(req.consumerAuth.uid, req.params.sectionKey, req.body || {});
            res.json({ section });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.get("/api/personal-knowledge/documents", requireConsumerScope(), async (req, res) => {
        try {
            const documents = await listPersonalKnowledgeDocuments(req.consumerAuth.uid, {
                limit: Number(req.query.limit) || 50,
            });
            res.json({ documents });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.get("/api/personal-knowledge/documents/:docId", requireConsumerScope(), async (req, res) => {
        try {
            const document = await getPersonalKnowledgeDocument(req.consumerAuth.uid, req.params.docId);
            if (!document) {
                res.status(404).json({ error: "Document not found", code: "DOCUMENT_NOT_FOUND" });
                return;
            }
            res.json({ document });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.post("/api/personal-knowledge/documents/uploads", requireConsumerScope(), async (req, res) => {
        try {
            const upload = createPersonalKnowledgeDocumentUpload(req.consumerAuth.uid, req.body || {});
            res.status(201).json({ upload });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.put(
        "/api/personal-knowledge/documents/uploads/:uploadId",
        requireConsumerScope(),
        express.raw({ type: "*/*", limit: "9mb" }),
        async (req, res) => {
            try {
                const token = String(req.query?.token || "");
                const document = await completePersonalKnowledgeDocumentUpload(
                    req.consumerAuth.uid,
                    req.params.uploadId,
                    token,
                    Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || "")
                );
                res.json({ document });
            } catch (err) {
                res.status(err.status || 500).json({ error: err.message, code: err.code });
            }
        }
    );
}
