import test from "node:test";
import assert from "node:assert/strict";
import {
    signStatusFeedMediaToken,
    verifyStatusFeedMediaToken,
    appendStatusFeedTokenToChatMediaUrl,
} from "../services/users/chatMediaService.js";

test("status feed media token signs and verifies chat content paths", () => {
    const uploadId = "cmed_test_upload";
    const token = signStatusFeedMediaToken(uploadId);
    assert.ok(verifyStatusFeedMediaToken(uploadId, token));
    assert.equal(verifyStatusFeedMediaToken(uploadId, "bad.token"), false);
    const path = "/api/chat/media/cmed_test_upload/content";
    const signed = appendStatusFeedTokenToChatMediaUrl(path);
    assert.match(signed, /^\/api\/chat\/media\/cmed_test_upload\/content\?token=/);
    const urlToken = new URL(signed, "https://sarah.test").searchParams.get("token");
    assert.ok(verifyStatusFeedMediaToken(uploadId, urlToken));
});