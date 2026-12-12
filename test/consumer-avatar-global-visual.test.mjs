import test from "node:test";
import assert from "node:assert/strict";
import { getGlobalUserVisualFields, publicConsumerAvatarPath } from "../services/users/consumerAvatarService.js";

test("getGlobalUserVisualFields returns nulls without uid", async () => {
    const out = await getGlobalUserVisualFields("");
    assert.equal(out.photoURL, null);
    assert.equal(out.coverURL, null);
});

test("publicConsumerAvatarPath builds same-origin API path", () => {
    assert.equal(publicConsumerAvatarPath("abc123"), "/api/users/public/abc123/avatar");
    assert.equal(publicConsumerAvatarPath(""), null);
});