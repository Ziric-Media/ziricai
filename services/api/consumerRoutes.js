/**
 * Sarah App — consumer API namespace (U1).
 */
import { requireFirebaseAuth } from "../auth/requireFirebaseAuth.js";
import { requireConsumerScope } from "../auth/consumerAuth.js";
import {
    bootstrapConsumerProfile,
    getConsumerProfile,
    getConsumerPreferences,
    updateConsumerProfile,
} from "../users/consumerProfileService.js";
import { auditLog } from "../audit/auditLog.js";
import { getConsumerEntitlements } from "../revenue/entitlementEngine.js";
import { touchConsumerLastActive } from "../users/consumerLastActive.js";
import {
    countryDisplayNameForCode,
    inferConsumerCountry,
} from "../users/consumerGeoService.js";
import { ensureSarahNewsRegionsForConsumer } from "../sarah/news/sarahNewsCountryBootstrap.js";
import { getPublicConsumerProfile } from "../users/consumerPublicProfileService.js";
import {
    fetchConsumerAvatarBytes,
    getGlobalUserVisualFields,
    resolveConsumerPhotoUrlForUid,
} from "../users/consumerAvatarService.js";
import { searchPublicConsumers } from "../users/consumerSearchService.js";
import {
    followConsumer,
    unfollowConsumer,
    listFollowingUids,
} from "../users/consumerFollowService.js";
import { resolveAuthFromRequest } from "../auth/authService.js";

async function optionalConsumerUid(req) {
    try {
        const auth = await resolveAuthFromRequest(req);
        if (!auth.tokenVerified || !auth.uid) return null;
        const profile = await getConsumerProfile(auth.uid);
        return profile ? auth.uid : null;
    } catch {
        return null;
    }
}

/**
 * @param {import('express').Express} app
 */
export function mountConsumerRoutes(app) {
    app.get("/api/users/search", async (req, res) => {
        try {
            const q = String(req.query.q || "").trim();
            const users = await searchPublicConsumers({ q, limit: req.query.limit });
            res.json({ ok: true, users });
        } catch (err) {
            res.status(err.status || 500).json({
                error: err.message || "Search failed",
                code: err.code || "USER_SEARCH_FAILED",
            });
        }
    });

    /** Public avatar image (same-origin for Sarah App; no inline handlers / external img hosts). */
    app.get("/api/users/public/:uid/avatar", async (req, res) => {
        try {
            const uid = String(req.params.uid || "").trim();
            if (!uid) return res.status(400).end();
            const photoURL = await resolveConsumerPhotoUrlForUid(uid);
            if (!photoURL) return res.status(404).end();
            const { buffer, mimeType } = await fetchConsumerAvatarBytes(photoURL);
            res.setHeader("Content-Type", mimeType || "image/jpeg");
            res.setHeader("Cache-Control", "public, max-age=300");
            res.setHeader("Content-Length", String(buffer.length));
            res.send(buffer);
        } catch (err) {
            res.status(err.status === 404 ? 404 : 502).end();
        }
    });

    /** Public persona profile + status posts (no auth). */
    app.get("/api/users/public/:uid", async (req, res) => {
        try {
            const viewerUid = await optionalConsumerUid(req);
            const data = await getPublicConsumerProfile(req.params.uid, { viewerUid });
            res.json({ ok: true, profile: data });
        } catch (err) {
            res.status(err.status || 500).json({
                error: err.message || "Profile unavailable",
                code: err.code || "PUBLIC_PROFILE_FAILED",
            });
        }
    });

    /** First sign-in — creates userProfiles/{uid} (idempotent). */
    app.post("/api/users/bootstrap", requireFirebaseAuth(), async (req, res) => {
        try {
            const uid = req.firebaseAuth.uid;
            const body = req.body || {};
            const result = await bootstrapConsumerProfile(uid, {
                email: body.email || req.firebaseAuth.email,
                firstName: body.firstName,
                lastName: body.lastName,
                preferredName: body.preferredName,
                fullName: body.fullName,
                city: body.city,
                country: body.country,
                popiaConsentVersion: body.popiaConsentVersion,
            });
            await touchConsumerLastActive(uid, { force: true });
            auditLog("consumer_bootstrap", { uid, created: result.created });
            const entitlementSnapshot = await getConsumerEntitlements(uid).catch(() => null);
            res.status(result.created ? 201 : 200).json({
                ok: true,
                created: result.created,
                profile: result.profile,
                entitlementSnapshot,
            });
        } catch (err) {
            console.error("[api/users/bootstrap]", err.message);
            res.status(err.status || 500).json({
                error: err.message || "Bootstrap failed",
                code: err.code || "BOOTSTRAP_FAILED",
            });
        }
    });

    app.get("/api/users/profile", requireConsumerScope(), async (req, res) => {
        try {
            const uid = req.consumerAuth.uid;
            const [profile, preferences, visual, photoURL] = await Promise.all([
                getConsumerProfile(uid),
                getConsumerPreferences(uid),
                getGlobalUserVisualFields(uid),
                resolveConsumerPhotoUrlForUid(uid),
            ]);
            const entitlementSnapshot = await getConsumerEntitlements(uid).catch(() => null);
            const mergedProfile = profile
                ? {
                      ...profile,
                      photoURL: photoURL || visual?.photoURL || profile.photoURL || null,
                      coverURL: profile.coverURL || visual?.coverURL || null,
                  }
                : profile;
            res.json({ profile: mergedProfile, preferences, entitlementSnapshot });
        } catch (err) {
            res.status(500).json({ error: err.message || "Failed to load profile" });
        }
    });

    app.patch("/api/users/profile", requireConsumerScope(), async (req, res) => {
        try {
            const uid = req.consumerAuth.uid;
            const profile = await updateConsumerProfile(uid, req.body || {});
            if (req.body?.onboardingCompletedAt) {
                try {
                    await ensureSarahNewsRegionsForConsumer(uid, {
                        timezone: req.body?.timezone,
                        locale: req.body?.locale,
                    });
                } catch (newsErr) {
                    console.warn("[api/users/profile] news regions skipped:", newsErr.message);
                }
            }
            res.json({ profile });
        } catch (err) {
            res.status(err.status || 500).json({
                error: err.message || "Update failed",
                code: err.code || "PROFILE_UPDATE_FAILED",
            });
        }
    });

    app.get("/api/users/following", requireConsumerScope(), async (req, res) => {
        try {
            const followingUids = await listFollowingUids(req.consumerAuth.uid);
            res.json({ ok: true, followingUids });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.post("/api/users/follow/:uid", requireConsumerScope(), async (req, res) => {
        try {
            const data = await followConsumer(req.consumerAuth.uid, req.params.uid);
            res.json({ ok: true, data });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    app.delete("/api/users/follow/:uid", requireConsumerScope(), async (req, res) => {
        try {
            const data = await unfollowConsumer(req.consumerAuth.uid, req.params.uid);
            res.json({ ok: true, data });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message, code: err.code });
        }
    });

    /** Infer country from client signals; persist when missing and align Sarah News regions. */
    app.post("/api/users/detect-country", requireConsumerScope(), async (req, res) => {
        try {
            const uid = req.consumerAuth.uid;
            const body = req.body || {};
            const current = await getConsumerProfile(uid);
            const inferred = inferConsumerCountry({
                country: current?.country,
                timezone: body.timezone,
                locale: body.locale,
            });
            let profile = current;
            const hasCountry = String(current?.country || "").trim();
            const hasCode = String(current?.countryCode || "").trim();
            if ((!hasCountry || !hasCode) && inferred.code) {
                profile = await updateConsumerProfile(uid, {
                    ...(hasCountry ? {} : { country: inferred.name || countryDisplayNameForCode(inferred.code) }),
                    ...(hasCode ? {} : { countryCode: inferred.code }),
                    countrySource: inferred.source,
                    countryDetectedAt: new Date().toISOString(),
                });
            }
            const newsProfile = await ensureSarahNewsRegionsForConsumer(uid, {
                timezone: body.timezone,
                locale: body.locale,
            });
            res.json({
                ok: true,
                country: {
                    code: inferred.code,
                    name: inferred.name || profile?.country || null,
                    displayName: countryDisplayNameForCode(inferred.code) || profile?.country || null,
                    source: profile?.countrySource || inferred.source,
                },
                profile,
                sarahNewsProfile: newsProfile,
            });
        } catch (err) {
            res.status(err.status || 500).json({
                error: err.message || "Country detection failed",
                code: err.code || "COUNTRY_DETECT_FAILED",
            });
        }
    });
}
