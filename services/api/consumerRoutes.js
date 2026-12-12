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

/**
 * @param {import('express').Express} app
 */
export function mountConsumerRoutes(app) {
    /** Public persona profile + status posts (no auth). */
    app.get("/api/users/public/:uid", async (req, res) => {
        try {
            const data = await getPublicConsumerProfile(req.params.uid);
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
            const entitlementSnapshot = await getConsumerEntitlements(uid);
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
            const [profile, preferences] = await Promise.all([
                getConsumerProfile(req.consumerAuth.uid),
                getConsumerPreferences(req.consumerAuth.uid),
            ]);
            const entitlementSnapshot = await getConsumerEntitlements(req.consumerAuth.uid);
            res.json({ profile, preferences, entitlementSnapshot });
        } catch (err) {
            res.status(500).json({ error: err.message || "Failed to load profile" });
        }
    });

    app.patch("/api/users/profile", requireConsumerScope(), async (req, res) => {
        try {
            const profile = await updateConsumerProfile(req.consumerAuth.uid, req.body || {});
            res.json({ profile });
        } catch (err) {
            res.status(err.status || 500).json({
                error: err.message || "Update failed",
                code: err.code || "PROFILE_UPDATE_FAILED",
            });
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
            if (!String(current?.country || "").trim() && inferred.name) {
                profile = await updateConsumerProfile(uid, {
                    country: inferred.name,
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
