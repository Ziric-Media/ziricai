/**
 * SN-02 — person network profile, handle, delegation model.
 */
process.env.STORAGE_BACKEND = "memory";

import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { bootstrapConsumerProfile, clearConsumerProfilesForPlatformTests } from "../services/users/consumerProfileService.js";
import { clearNetworkEntitiesForTests } from "../services/network/networkIdentityService.js";
import { clearPersonProfilesForTests } from "../services/network/networkPersonProfileService.js";
import { clearNetworkDelegationsForTests } from "../services/network/networkDelegationService.js";
import { clearNetworkCollectionsForTests } from "../services/network/networkCollectionStore.js";
import { mountNetworkPersonRoutes } from "../services/api/networkPersonRoutes.js";
import { ensureOrgEntity } from "../services/network/networkIdentityService.js";
import { upsertTenantUser } from "../services/tenants/userService.js";

function reset() {
    clearConsumerProfilesForPlatformTests();
    clearNetworkEntitiesForTests();
    clearPersonProfilesForTests();
    clearNetworkDelegationsForTests();
    clearNetworkCollectionsForTests();
}

function mockGuard(uid) {
    return (req, _res, next) => {
        req.consumerAuth = { uid };
        next();
    };
}

async function call(app, path, { method = "GET", uid, body } = {}) {
    const server = app.listen(0);
    const port = server.address().port;
    const headers = { "content-type": "application/json" };
    const res = await fetch(`http://127.0.0.1:${port}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = await res.json();
    await new Promise((r) => server.close(r));
    return { status: res.status, json };
}

test("person profile: provision, patch visibility, claim handle, public by handle", async () => {
    reset();
    await bootstrapConsumerProfile("u-sn02-a", {
        firstName: "Alex",
        preferredName: "alex_network",
        country: "ZA",
        city: "Johannesburg",
    });

    const app = express();
    app.use(express.json());
    mountNetworkPersonRoutes(app, { consumerGuard: mockGuard("u-sn02-a") });

    let r = await call(app, "/api/network/v1/me/person-profile", { uid: "u-sn02-a" });
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, true);
    assert.match(r.json.data.profile.snId, /^sn_per_/);
    assert.equal(r.json.data.profile.handle, null);

    r = await call(app, "/api/network/v1/me/person-profile", {
        method: "PATCH",
        uid: "u-sn02-a",
        body: { bio: "Builder on Sarah Network.", visibilityDefaults: { bio: "public", location: "followers" } },
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.profile.bio, "Builder on Sarah Network.");

    r = await call(app, "/api/network/v1/me/handle", {
        method: "PUT",
        uid: "u-sn02-a",
        body: { handle: "Alex_Official" },
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.handle, "alex_official");
    assert.equal(r.json.data.profile.status, "listed");

    r = await call(app, "/api/network/v1/people/alex_official");
    assert.equal(r.status, 200);
    assert.equal(r.json.data.person.displayName, "alex_network");
    assert.equal(r.json.data.person.bio, "Builder on Sarah Network.");
    assert.equal(r.json.data.person.location, undefined);

    r = await call(app, "/api/network/v1/me/profiles", { uid: "u-sn02-a" });
    assert.equal(r.json.data.profiles.length, 1);
    assert.equal(r.json.data.profiles[0].relationship, "owner");
});

test("handle uniqueness and delegation grant/revoke on person profile", async () => {
    reset();
    await bootstrapConsumerProfile("u-owner", { firstName: "Owner", preferredName: "Owner" });
    await bootstrapConsumerProfile("u-mgr", { firstName: "Manager", preferredName: "Manager" });

    const app = express();
    app.use(express.json());
    const guard = (req, res, next) => {
        const uid = req.headers["x-test-uid"] || "u-owner";
        req.consumerAuth = { uid };
        next();
    };
    mountNetworkPersonRoutes(app, { consumerGuard: guard });

  const put = async (uid, path, body) =>
        fetch(`http://127.0.0.1:${port}${path}`, {
            method: body ? "PUT" : "GET",
            headers: { "content-type": "application/json", "x-test-uid": uid },
            body: body ? JSON.stringify(body) : undefined,
        });

    const server = app.listen(0);
    const port = server.address().port;

    let res = await put("u-owner", "/api/network/v1/me/handle", { handle: "owner_handle" });
    assert.equal(res.status, 200);

    res = await put("u-mgr", "/api/network/v1/me/handle", { handle: "owner_handle" });
    let json = await res.json();
    assert.equal(res.status, 409);
    assert.equal(json.error.code, "HANDLE_TAKEN");

    const ownerProf = await (await put("u-owner", "/api/network/v1/me/person-profile")).json();
    const snId = ownerProf.data.profile.snId;

    res = await fetch(`http://127.0.0.1:${port}/api/network/v1/me/delegations`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-test-uid": "u-owner" },
        body: JSON.stringify({ targetSnId: snId, granteeUid: "u-mgr", roles: ["profile_delegate"] }),
    });
    json = await res.json();
    assert.equal(res.status, 201);
    const delegationId = json.data.delegation.delegationId;

    res = await fetch(`http://127.0.0.1:${port}/api/network/v1/me/profiles`, {
        headers: { "x-test-uid": "u-mgr" },
    });
    json = await res.json();
    assert.equal(res.status, 200);
    assert.equal(json.data.profiles.length, 2);
    assert.ok(json.data.profiles.some((p) => p.relationship === "delegate" && p.snId === snId));

    res = await fetch(`http://127.0.0.1:${port}/api/network/v1/me/delegations/${delegationId}`, {
        method: "DELETE",
        headers: { "x-test-uid": "u-owner" },
    });
    json = await res.json();
    assert.equal(res.status, 200);
    assert.equal(json.data.delegation.status, "revoked");

    await new Promise((r) => server.close(r));
});

test("org delegation requires canManageNetwork", async () => {
    reset();
    await bootstrapConsumerProfile("u-org-owner", { preferredName: "OrgOwner" });
    await bootstrapConsumerProfile("u-agent", { preferredName: "Agent" });
    const org = await ensureOrgEntity("co-sn02", { displayName: "SN02 Co" });
    await upsertTenantUser("co-sn02", "u-org-owner", { role: "owner", status: "active" });
    await upsertTenantUser("co-sn02", "u-agent", { role: "agent", status: "active" });

    const app = express();
    app.use(express.json());
    mountNetworkPersonRoutes(app, {
        consumerGuard: (req, _res, next) => {
            req.consumerAuth = { uid: req.headers["x-test-uid"] };
            next();
        },
    });
    const server = app.listen(0);
    const port = server.address().port;

    let res = await fetch(`http://127.0.0.1:${port}/api/network/v1/me/delegations`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-test-uid": "u-agent" },
        body: JSON.stringify({ targetSnId: org.snId, granteeUid: "u-org-owner", roles: ["inbox_delegate"] }),
    });
    assert.equal(res.status, 403);

    res = await fetch(`http://127.0.0.1:${port}/api/network/v1/me/delegations`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-test-uid": "u-org-owner" },
        body: JSON.stringify({ targetSnId: org.snId, granteeUid: "u-agent", roles: ["inbox_delegate"] }),
    });
    const json = await res.json();
    assert.equal(res.status, 201);
    assert.equal(json.data.delegation.targetSnId, org.snId);

    await new Promise((r) => server.close(r));
});