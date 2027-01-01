/**
 * SN-02 — Consumer network person profile, handle, delegations.
 */
import { requireConsumerScope } from "../auth/consumerAuth.js";
import { resolveAuthFromRequest } from "../auth/authService.js";
import { getConsumerProfile } from "../users/consumerProfileService.js";
import {
    claimPersonNetworkHandle,
    ensurePersonNetworkProfile,
    getPublicPersonByHandle,
    patchPersonNetworkProfile,
    toPersonProfileResponse,
} from "../network/networkPersonProfileService.js";
import {
    createNetworkDelegation,
    listAccountNetworkProfiles,
    listDelegationsGrantedBy,
    listDelegationsGrantedTo,
    revokeNetworkDelegation,
} from "../network/networkDelegationService.js";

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

function fail(res, err, fallbackCode) {
    res.status(err.status || 500).json({
        ok: false,
        error: { code: err.code || fallbackCode, message: err.message || "Request failed" },
    });
}

/**
 * @param {import('express').Express} app
 * @param {{ consumerGuard?: Function }} [deps]
 */
export function mountNetworkPersonRoutes(app, deps = {}) {
    const consumerGuard = deps.consumerGuard || requireConsumerScope();

    app.get("/api/network/v1/me/person-profile", consumerGuard, async (req, res) => {
        try {
            const pack = await ensurePersonNetworkProfile(req.consumerAuth.uid);
            res.json({ ok: true, data: { profile: toPersonProfileResponse(pack) } });
        } catch (err) {
            fail(res, err, "PERSON_PROFILE_READ_FAILED");
        }
    });

    app.patch("/api/network/v1/me/person-profile", consumerGuard, async (req, res) => {
        try {
            const pack = await patchPersonNetworkProfile(req.consumerAuth.uid, req.body || {});
            res.json({ ok: true, data: { profile: toPersonProfileResponse(pack) } });
        } catch (err) {
            fail(res, err, "PERSON_PROFILE_PATCH_FAILED");
        }
    });

    app.put("/api/network/v1/me/handle", consumerGuard, async (req, res) => {
        try {
            const handle = req.body?.handle ?? req.body?.username;
            await claimPersonNetworkHandle(req.consumerAuth.uid, String(handle || ""));
            const pack = await ensurePersonNetworkProfile(req.consumerAuth.uid);
            res.json({
                ok: true,
                data: {
                    handle: pack.entity.handle,
                    profile: toPersonProfileResponse(pack),
                },
            });
        } catch (err) {
            fail(res, err, "HANDLE_CLAIM_FAILED");
        }
    });

    app.get("/api/network/v1/me/profiles", consumerGuard, async (req, res) => {
        try {
            const data = await listAccountNetworkProfiles(req.consumerAuth.uid);
            res.json({ ok: true, data });
        } catch (err) {
            fail(res, err, "ACCOUNT_PROFILES_FAILED");
        }
    });

    app.get("/api/network/v1/me/delegations", consumerGuard, async (req, res) => {
        try {
            const uid = req.consumerAuth.uid;
            const [granted, received] = await Promise.all([
                listDelegationsGrantedBy(uid),
                listDelegationsGrantedTo(uid),
            ]);
            res.json({ ok: true, data: { granted, received } });
        } catch (err) {
            fail(res, err, "DELEGATION_LIST_FAILED");
        }
    });

    app.post("/api/network/v1/me/delegations", consumerGuard, async (req, res) => {
        try {
            const body = req.body || {};
            const delegation = await createNetworkDelegation(req.consumerAuth.uid, {
                targetSnId: body.targetSnId,
                granteeUid: body.granteeUid,
                roles: body.roles,
                note: body.note,
            });
            res.status(201).json({ ok: true, data: { delegation } });
        } catch (err) {
            fail(res, err, "DELEGATION_CREATE_FAILED");
        }
    });

    app.delete("/api/network/v1/me/delegations/:delegationId", consumerGuard, async (req, res) => {
        try {
            const delegation = await revokeNetworkDelegation(req.consumerAuth.uid, req.params.delegationId);
            res.json({ ok: true, data: { delegation } });
        } catch (err) {
            fail(res, err, "DELEGATION_REVOKE_FAILED");
        }
    });

    app.get("/api/network/v1/people/:handle", async (req, res) => {
        try {
            const viewerUid = await optionalConsumerUid(req);
            const person = await getPublicPersonByHandle(req.params.handle, { viewerUid });
            res.json({ ok: true, data: { person } });
        } catch (err) {
            fail(res, err, "PERSON_PUBLIC_FAILED");
        }
    });
}