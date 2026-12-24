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
    patchKnowledgeSection,
} from "../users/personalKnowledgeService.js";
import {
    createPersonalKnowledgeDocumentUpload,
    completePersonalKnowledgeDocumentUpload,
    listPersonalKnowledgeDocuments,
    getPersonalKnowledgeDocument,
    patchPersonalKnowledgeDocument,
    retryPersonalKnowledgeDocumentProcessing,
    getPersonalKnowledgeProcessingJobForDoc,
    deletePersonalKnowledgeDocument,
} from "../users/personalKnowledgeDocumentService.js";
import { getAuthorizedKnowledge } from "../users/personalKnowledgeRetrievalService.js";
import {
    listUnderstandingMemories,
    upsertUnderstandingMemory,
    deleteUnderstandingMemory,
    inferUnderstandingMemoryProvenance,
} from "../users/personalKnowledgeMemoryService.js";
import {
    createKnowledgeShare,
    listKnowledgeShares,
    revokeKnowledgeShare,
    listShareableKnowledgeSummary,
} from "../users/personalKnowledgeShareService.js";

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

    app.patch("/api/personal-knowledge/sections/:sectionKey", requireConsumerScope(), async (req, res) => {
        try {
            const section = await patchKnowledgeSection(req.consumerAuth.uid, req.params.sectionKey, req.body || {});
            res.json({ section });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.get("/api/personal-knowledge/memories", requireConsumerScope(), async (req, res) => {
        try {
            const memories = await listUnderstandingMemories(req.consumerAuth.uid, {
                limit: Number(req.query.limit) || 50,
            });
            res.json({ memories });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.put("/api/personal-knowledge/memories/:memoryId", requireConsumerScope(), async (req, res) => {
        try {
            const memory = await upsertUnderstandingMemory(req.consumerAuth.uid, {
                ...(req.body || {}),
                memoryId: req.params.memoryId,
            });
            res.json({ memory });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.post("/api/personal-knowledge/memories", requireConsumerScope(), async (req, res) => {
        try {
            const memory = await upsertUnderstandingMemory(req.consumerAuth.uid, req.body || {});
            res.status(201).json({ memory });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.delete("/api/personal-knowledge/memories/:memoryId", requireConsumerScope(), async (req, res) => {
        try {
            const result = await deleteUnderstandingMemory(req.consumerAuth.uid, req.params.memoryId);
            res.json(result);
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.post("/api/personal-knowledge/memories/infer-provenance", requireConsumerScope(), async (req, res) => {
        try {
            const result = await inferUnderstandingMemoryProvenance(req.consumerAuth.uid, req.body || {});
            res.json(result);
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.get("/api/personal-knowledge/shares/catalog", requireConsumerScope(), async (req, res) => {
        try {
            const catalog = await listShareableKnowledgeSummary(req.consumerAuth.uid);
            res.json(catalog);
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.get("/api/personal-knowledge/shares", requireConsumerScope(), async (req, res) => {
        try {
            const shares = await listKnowledgeShares(req.consumerAuth.uid);
            res.json({ shares });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.post("/api/personal-knowledge/shares", requireConsumerScope(), async (req, res) => {
        try {
            const share = await createKnowledgeShare(req.consumerAuth.uid, req.body || {});
            res.status(201).json({ share });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.post("/api/personal-knowledge/shares/:shareId/revoke", requireConsumerScope(), async (req, res) => {
        try {
            const share = await revokeKnowledgeShare(req.consumerAuth.uid, req.params.shareId);
            res.json({ share });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.post("/api/personal-knowledge/search", requireConsumerScope(), async (req, res) => {
        try {
            const query = String(req.body?.query || "").trim();
            if (!query) {
                res.status(400).json({ error: "query required", code: "QUERY_REQUIRED" });
                return;
            }
            const scope = req.body?.scope ? String(req.body.scope) : "all";
            const limit = Number(req.body?.limit) || 8;
            const result = await getAuthorizedKnowledge(req.consumerAuth.uid, query, { scope, limit });
            res.json(result);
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

    app.delete("/api/personal-knowledge/documents/:docId", requireConsumerScope(), async (req, res) => {
        try {
            const result = await deletePersonalKnowledgeDocument(req.consumerAuth.uid, req.params.docId);
            res.json(result);
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.patch("/api/personal-knowledge/documents/:docId", requireConsumerScope(), async (req, res) => {
        try {
            const document = await patchPersonalKnowledgeDocument(req.consumerAuth.uid, req.params.docId, req.body || {});
            res.json({ document });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.get("/api/personal-knowledge/documents/:docId/processing", requireConsumerScope(), async (req, res) => {
        try {
            const document = await getPersonalKnowledgeDocument(req.consumerAuth.uid, req.params.docId);
            if (!document) {
                res.status(404).json({ error: "Document not found", code: "DOCUMENT_NOT_FOUND" });
                return;
            }
            const job = await getPersonalKnowledgeProcessingJobForDoc(req.consumerAuth.uid, req.params.docId);
            res.json({ document: { docId: document.docId, status: document.status, processingAttempts: document.processingAttempts }, job });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.post("/api/personal-knowledge/documents/:docId/retry", requireConsumerScope(), async (req, res) => {
        try {
            const result = await retryPersonalKnowledgeDocumentProcessing(req.consumerAuth.uid, req.params.docId);
            res.json(result);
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
