/**
 * U5 — User ↔ Company Sarah conversations (Sarah App).
 */
import { requireConsumerScope } from "../auth/consumerAuth.js";
import { authRateLimit, publicReadRateLimit } from "../auth/authRateLimiter.js";
import { listUserConversations, getUserConversationById } from "../users/userConversationService.js";
import {
    sendCompanySarahMessage,
    getCompanyConversationForUser,
} from "../sarah/company/companyReceptionChatService.js";
import { getDiscoverCompanyPublicCard, searchDiscoverCompanies } from "../users/businessDirectoryService.js";
import { attachSnId, attachSnIds } from "../network/networkIntegration.js";
import {
    getTenantReviewStats,
    listTenantReviews,
    submitTenantReview,
    likeTenantReview,
    replyToTenantReview,
    likeTenantReviewReply,
} from "../network/networkTenantReviewService.js";
import { countFollowersForSnId, followerCountsBySnIdMap } from "../network/connectionService.js";
import {
    listCompanyGalleryPosts,
    likeGalleryPost,
    listGalleryComments,
    addGalleryComment,
} from "../network/networkTenantGalleryService.js";

const chatRateLimit = authRateLimit("auth");

function profileFromReq(req) {
    return req.consumerAuth?.profile || {};
}

/**
 * @param {import('express').Express} app
 */
export function mountUserConversationRoutes(app, deps = {}) {
    const guard = deps.consumerGuard || requireConsumerScope();
    /** Public Discover: anonymous read of listed, non-suspended entries only (per-IP rate limit). */
    const publicDiscoverGuard = deps.discoverGuard || publicReadRateLimit();
    async function enrichDiscoverCards(companies) {
        if (!Array.isArray(companies) || !companies.length) return companies;
        const followerMap = await followerCountsBySnIdMap();
        const withStats = await Promise.all(
            companies.map(async (card) => {
                const stats = await getTenantReviewStats(card.companyId);
                const followerCount = await countFollowersForSnId(card.snId, followerMap);
                return {
                    ...card,
                    reviewStats: stats,
                    avgRating: stats.avgRating,
                    reviewCount: stats.reviewCount,
                    followerCount,
                };
            })
        );
        return withStats;
    }

    app.get("/api/discover/companies/:companyId", publicDiscoverGuard, async (req, res) => {
        try {
            const companyId = String(req.params.companyId || "").slice(0, 120);
            const company = await getDiscoverCompanyPublicCard(companyId);
            const stats = await getTenantReviewStats(companyId);
            const followerCount = await countFollowersForSnId(company.snId);
            res.json({
                company: {
                    ...company,
                    reviewStats: stats,
                    avgRating: stats.avgRating,
                    reviewCount: stats.reviewCount,
                    followerCount,
                },
            });
        } catch (err) {
            res.status(err.status || 500).json({
                error: err.message || "Discover unavailable",
                ...(err.code ? { code: err.code } : {}),
            });
        }
    });

    app.get("/api/discover/companies", publicDiscoverGuard, async (req, res) => {
        try {
            const result = await searchDiscoverCompanies({
                q: String(req.query?.q || "").slice(0, 120),
                category: String(req.query?.category || "").slice(0, 40),
                limit: req.query?.limit,
                cursor: String(req.query?.cursor || "").slice(0, 200),
                // Phase 2.0 geo filters (same contract as /api/network/v1/directory/search)
                city: String(req.query?.city || "").slice(0, 80),
                region: String(req.query?.region || "").slice(0, 80),
                near: String(req.query?.near || "").slice(0, 60),
                radiusKm: req.query?.radiusKm,
                sort: String(req.query?.sort || "").slice(0, 20),
                marketCountry: String(req.query?.marketCountry || "").slice(0, 4),
            });
            const companies = await enrichDiscoverCards(result.companies);
            res.json({
                companies,
                total: result.total,
                nextCursor: result.nextCursor,
                facets: result.facets,
                query: result.query,
                ...(result.geo ? { geo: result.geo } : {}),
            });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message || "Discover unavailable", ...(err.code ? { code: err.code } : {}) });
        }
    });

    app.get("/api/discover/companies/:companyId/reviews", publicDiscoverGuard, async (req, res) => {
        try {
            const companyId = String(req.params.companyId || "").slice(0, 120);
            const viewerUid = req.consumerAuth?.uid || null;
            const pack = await listTenantReviews(companyId, {
                viewerUid,
                limit: req.query?.limit,
                offset: req.query?.offset,
                reviewId: req.query?.reviewId,
            });
            res.json(pack);
        } catch (err) {
            res.status(err.status || 500).json({
                error: err.message || "Reviews unavailable",
                ...(err.code ? { code: err.code } : {}),
            });
        }
    });

    app.post("/api/discover/companies/:companyId/reviews", guard, async (req, res) => {
        try {
            const uid = req.consumerAuth.uid;
            const companyId = String(req.params.companyId || "").slice(0, 120);
            const result = await submitTenantReview(uid, companyId, req.body || {});
            res.status(result.updated ? 200 : 201).json(result);
        } catch (err) {
            res.status(err.status || 500).json({
                error: err.message || "Review failed",
                ...(err.code ? { code: err.code } : {}),
            });
        }
    });

    app.post("/api/discover/reviews/:reviewId/like", guard, async (req, res) => {
        try {
            const uid = req.consumerAuth.uid;
            const result = await likeTenantReview(uid, String(req.params.reviewId || ""));
            res.json(result);
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message || "Like failed", ...(err.code ? { code: err.code } : {}) });
        }
    });

    app.post("/api/discover/reviews/:reviewId/replies", guard, async (req, res) => {
        try {
            const uid = req.consumerAuth.uid;
            const reply = await replyToTenantReview(uid, String(req.params.reviewId || ""), req.body || {});
            res.status(201).json({ reply });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message || "Reply failed", ...(err.code ? { code: err.code } : {}) });
        }
    });

    app.post("/api/discover/review-replies/:replyId/like", guard, async (req, res) => {
        try {
            const uid = req.consumerAuth.uid;
            const result = await likeTenantReviewReply(uid, String(req.params.replyId || ""));
            res.json(result);
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message || "Like failed", ...(err.code ? { code: err.code } : {}) });
        }
    });

    app.get("/api/discover/companies/:companyId/gallery/posts", publicDiscoverGuard, async (req, res) => {
        try {
            const companyId = String(req.params.companyId || "").slice(0, 120);
            const viewerUid = req.consumerAuth?.uid || null;
            const out = await listCompanyGalleryPosts(companyId, {
                viewerUid,
                offset: req.query?.offset,
                limit: req.query?.limit,
            });
            res.json(out);
        } catch (err) {
            res.status(err.status || 500).json({
                error: err.message || "Gallery unavailable",
                ...(err.code ? { code: err.code } : {}),
            });
        }
    });

    app.post("/api/discover/gallery/:postId/like", guard, async (req, res) => {
        try {
            const uid = req.consumerAuth.uid;
            const result = await likeGalleryPost(uid, String(req.params.postId || ""));
            res.json(result);
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message || "Like failed", ...(err.code ? { code: err.code } : {}) });
        }
    });

    app.get("/api/discover/gallery/:postId/comments", publicDiscoverGuard, async (req, res) => {
        try {
            const out = await listGalleryComments(String(req.params.postId || ""), {
                offset: req.query?.offset,
                limit: req.query?.limit,
            });
            res.json(out);
        } catch (err) {
            res.status(err.status || 500).json({
                error: err.message || "Comments unavailable",
                ...(err.code ? { code: err.code } : {}),
            });
        }
    });

    app.post("/api/discover/gallery/:postId/comments", guard, async (req, res) => {
        try {
            const uid = req.consumerAuth.uid;
            const result = await addGalleryComment(uid, String(req.params.postId || ""), req.body?.body);
            res.status(201).json(result);
        } catch (err) {
            res.status(err.status || 500).json({
                error: err.message || "Comment failed",
                ...(err.code ? { code: err.code } : {}),
            });
        }
    });

    app.get("/api/user-conversations", guard, async (req, res) => {
        try {
            const conversations = await attachSnIds(listUserConversations(req.consumerAuth.uid));
            res.json({ conversations });
        } catch (err) {
            res.status(500).json({ error: err.message || "Failed to list conversations" });
        }
    });

    app.get("/api/user-conversations/:companyId/messages", guard, async (req, res) => {
        try {
            const uid = req.consumerAuth.uid;
            const companyId = req.params.companyId;
            const data = await getCompanyConversationForUser(uid, companyId, profileFromReq(req));
            res.json({
                conversation: await attachSnId(data.conversation),
                messages: data.messages,
            });
        } catch (err) {
            res.status(err.status || 500).json({
                error: err.message || "Failed to load messages",
                code: err.code || "CONVERSATION_LOAD_FAILED",
            });
        }
    });

    app.post(
        "/api/user-conversations/:companyId/messages",
        chatRateLimit,
        guard,
        async (req, res) => {
            try {
                const uid = req.consumerAuth.uid;
                const companyId = req.params.companyId;
                const message = req.body?.message;
                const attachments = Array.isArray(req.body?.attachments) ? req.body.attachments : [];
                const result = await sendCompanySarahMessage(uid, companyId, message, profileFromReq(req), {
                    attachments,
                });
                res.json(result);
            } catch (err) {
                res.status(err.status || 500).json({
                    error: err.message || "Send failed",
                    code: err.code || "CONVERSATION_SEND_FAILED",
                });
            }
        }
    );

    app.get("/api/user-conversations/id/:conversationId/messages", guard, async (req, res) => {
        try {
            const uid = req.consumerAuth.uid;
            const conv = getUserConversationById(uid, req.params.conversationId);
            const data = await getCompanyConversationForUser(uid, conv.companyId, profileFromReq(req));
            res.json({
                conversation: await attachSnId(data.conversation),
                messages: data.messages,
            });
        } catch (err) {
            res.status(err.status || 500).json({
                error: err.message || "Failed to load conversation",
                code: err.code || "CONVERSATION_LOAD_FAILED",
            });
        }
    });
}
