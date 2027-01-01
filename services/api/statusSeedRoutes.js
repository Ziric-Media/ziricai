/**
 * SEED-02 — Mission Control Status seed accounts API.
 */
import { requirePlatformPermission, PLATFORM_PERMISSIONS as PP } from "../auth/platformRbac.js";
import { requirePlatformAccess } from "../auth/platformAuth.js";
import {
    getStatusSeedAccount,
    getStatusSeedProgrammeOverview,
    listStatusSeedAccounts,
    patchStatusSeedAccount,
} from "../platformGovernance/statusSeedAccountService.js";
import {
    activateStatusSeedAccount,
    pauseStatusSeedAccount,
    provisionStatusSeedAccount,
} from "../platformGovernance/statusSeedProvisionService.js";
import {
    completeSeedStatusMediaUpload,
    initSeedStatusMediaUpload,
    listSeedAccountPosts,
    patchSeedStatusPost,
    publishSeedStatusPost,
    publishSeedStatusPostNow,
    removeSeedStatusPost,
} from "../platformGovernance/statusSeedPublishService.js";
import { promoteDueConsumerScheduledPosts } from "../network/networkConsumerStatusPostService.js";
import { patchPersonNetworkProfile, claimPersonNetworkHandle } from "../network/networkPersonProfileService.js";
import { patchConsumerProfileFields } from "../users/consumerProfileService.js";
import { recordPlatformAdminAudit } from "../platformGovernance/platformAdminAuditService.js";
import multer from "multer";
import {
    getStatusSeedStudioCard,
    uploadStatusSeedAvatar,
    uploadStatusSeedCover,
} from "../platformGovernance/statusSeedProfileService.js";
import { uploadSeedStatusPostMedia } from "../platformGovernance/statusSeedPublishService.js";

const avatarUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024 },
});

const coverUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
});

const postMediaUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
});

function actorUid(req) {
    return req.platformAuth?.uid || req.auth?.uid || "platform_api_key";
}

/**
 * @param {import('express').Express} app
 */
export function mountStatusSeedRoutes(app) {
    const base = "/api/platform/governance/status-seeds";

    app.get(base, requirePlatformPermission(PP.STATUS_SEEDS_READ), async (req, res) => {
        try {
            const accounts = await listStatusSeedAccounts({
                programmeId: req.query.programmeId,
                state: req.query.state,
                limit: req.query.limit,
            });
            res.json({ ok: true, data: { accounts } });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.get(`${base}/programmes/:programmeId/overview`, requirePlatformPermission(PP.STATUS_SEEDS_READ), async (req, res) => {
        try {
            res.json({ ok: true, data: await getStatusSeedProgrammeOverview(req.params.programmeId) });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.post(`${base}/provision`, requirePlatformPermission(PP.STATUS_SEEDS_MANAGE), async (req, res) => {
        try {
            const result = await provisionStatusSeedAccount(req.body || {}, actorUid(req));
            res.status(result.created ? 201 : 200).json({ ok: true, data: result });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.post(`${base}/jobs/promote-scheduled`, requirePlatformAccess(), async (req, res) => {
        try {
            const promoted = await promoteDueConsumerScheduledPosts();
            res.json({ ok: true, data: { promoted } });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.get(`${base}/:uid/studio`, requirePlatformPermission(PP.STATUS_SEEDS_READ), async (req, res) => {
        try {
            res.json({ ok: true, data: await getStatusSeedStudioCard(req.params.uid) });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.get(`${base}/:uid`, requirePlatformPermission(PP.STATUS_SEEDS_READ), async (req, res) => {
        try {
            const account = await getStatusSeedAccount(req.params.uid);
            if (!account) return res.status(404).json({ error: "Seed account not found", code: "SEED_NOT_FOUND" });
            res.json({ ok: true, data: { account } });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.patch(`${base}/:uid`, requirePlatformPermission(PP.STATUS_SEEDS_MANAGE), async (req, res) => {
        try {
            const account = await patchStatusSeedAccount(req.params.uid, req.body || {});
            await recordPlatformAdminAudit({
                action: "status_seed.update",
                actorUid: actorUid(req),
                targetType: "statusSeedAccount",
                targetId: req.params.uid,
            });
            res.json({ ok: true, data: { account } });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.post(`${base}/:uid/pause`, requirePlatformPermission(PP.STATUS_SEEDS_MANAGE), async (req, res) => {
        try {
            res.json({ ok: true, data: { account: await pauseStatusSeedAccount(req.params.uid, actorUid(req)) } });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.post(`${base}/:uid/activate`, requirePlatformPermission(PP.STATUS_SEEDS_MANAGE), async (req, res) => {
        try {
            res.json({ ok: true, data: { account: await activateStatusSeedAccount(req.params.uid, actorUid(req)) } });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.patch(`${base}/:uid/profile`, requirePlatformPermission(PP.STATUS_SEEDS_MANAGE), async (req, res) => {
        try {
            const uid = req.params.uid;
            const body = req.body || {};
            if (body.userProfile) await patchConsumerProfileFields(uid, body.userProfile);
            if (body.networkPerson) await patchPersonNetworkProfile(uid, body.networkPerson);
            if (body.handle) await claimPersonNetworkHandle(uid, body.handle);
            await recordPlatformAdminAudit({
                action: "status_seed.profile_patch",
                actorUid: actorUid(req),
                targetType: "statusSeedAccount",
                targetId: uid,
            });
            res.json({ ok: true, data: { uid } });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.get(`${base}/:uid/posts`, requirePlatformPermission(PP.STATUS_SEEDS_READ), async (req, res) => {
        try {
            const posts = await listSeedAccountPosts(req.params.uid, { limit: req.query.limit });
            res.json({ ok: true, data: { posts } });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.post(`${base}/:uid/posts`, requirePlatformPermission(PP.STATUS_SEEDS_PUBLISH), async (req, res) => {
        try {
            const post = await publishSeedStatusPost(req.params.uid, actorUid(req), req.body || {});
            res.status(201).json({ ok: true, data: { post } });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.patch(`${base}/:uid/posts/:postId`, requirePlatformPermission(PP.STATUS_SEEDS_PUBLISH), async (req, res) => {
        try {
            const post = await patchSeedStatusPost(req.params.uid, req.params.postId, actorUid(req), req.body || {});
            res.json({ ok: true, data: { post } });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.post(`${base}/:uid/posts/:postId/publish`, requirePlatformPermission(PP.STATUS_SEEDS_PUBLISH), async (req, res) => {
        try {
            const post = await publishSeedStatusPostNow(req.params.uid, req.params.postId, actorUid(req));
            res.json({ ok: true, data: { post } });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.delete(`${base}/:uid/posts/:postId`, requirePlatformPermission(PP.STATUS_SEEDS_PUBLISH), async (req, res) => {
        try {
            res.json({ ok: true, data: await removeSeedStatusPost(req.params.uid, req.params.postId, actorUid(req)) });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.post(
        `${base}/:uid/avatar`,
        requirePlatformPermission(PP.STATUS_SEEDS_MANAGE),
        avatarUpload.single("file"),
        async (req, res) => {
            try {
                if (!req.file?.buffer?.length) {
                    return res.status(400).json({ error: "Choose an image file.", code: "MISSING_FILE" });
                }
                const profile = await uploadStatusSeedAvatar(
                    req.params.uid,
                    req.file.buffer,
                    req.file.mimetype,
                    actorUid(req)
                );
                res.json({ ok: true, data: { profile } });
            } catch (err) {
                res.status(err.status || 500).json({ error: err.message, code: err.code });
            }
        }
    );

    app.post(
        `${base}/:uid/cover`,
        requirePlatformPermission(PP.STATUS_SEEDS_MANAGE),
        coverUpload.single("file"),
        async (req, res) => {
            try {
                if (!req.file?.buffer?.length) {
                    return res.status(400).json({ error: "Choose a banner image.", code: "MISSING_FILE" });
                }
                const profile = await uploadStatusSeedCover(
                    req.params.uid,
                    req.file.buffer,
                    req.file.mimetype,
                    actorUid(req)
                );
                res.json({ ok: true, data: { profile } });
            } catch (err) {
                res.status(err.status || 500).json({ error: err.message, code: err.code });
            }
        }
    );

    app.post(
        `${base}/:uid/post-media`,
        requirePlatformPermission(PP.STATUS_SEEDS_MANAGE),
        postMediaUpload.single("file"),
        async (req, res) => {
            try {
                if (!req.file?.buffer?.length) {
                    return res.status(400).json({ error: "Choose an image or video file.", code: "MISSING_FILE" });
                }
                const attachment = await uploadSeedStatusPostMedia(req.params.uid, req.file.buffer, {
                    mimeType: req.file.mimetype,
                    fileName: req.file.originalname,
                });
                res.json({ ok: true, data: { attachment } });
            } catch (err) {
                res.status(err.status || 500).json({ error: err.message, code: err.code });
            }
        }
    );

    app.post(`${base}/:uid/status-media/init`, requirePlatformPermission(PP.STATUS_SEEDS_MANAGE), async (req, res) => {
        try {
            res.json({ ok: true, data: initSeedStatusMediaUpload(req.params.uid, req.body || {}) });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.post(
        `${base}/:uid/status-media/:uploadId/complete`,
        requirePlatformPermission(PP.STATUS_SEEDS_MANAGE),
        async (req, res) => {
            try {
                const token = req.body?.token || req.query?.token;
                const raw = req.body?.base64;
                const buffer = raw ? Buffer.from(String(raw), "base64") : null;
                const attachment = await completeSeedStatusMediaUpload(
                    req.params.uid,
                    req.params.uploadId,
                    token,
                    buffer
                );
                res.json({ ok: true, data: { attachment } });
            } catch (err) {
                res.status(err.status || 500).json({ error: err.message, code: err.code });
            }
        }
    );
}