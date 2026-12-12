import test from "node:test";
import assert from "node:assert/strict";
import { getGlobalUserVisualFields } from "../services/users/consumerAvatarService.js";

test("getGlobalUserVisualFields returns nulls without uid", async () => {
    const out = await getGlobalUserVisualFields("");
    assert.equal(out.photoURL, null);
    assert.equal(out.coverURL, null);
});