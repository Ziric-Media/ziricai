/**
 * SC-03 — Sarah Call consumer API.
 */
import { requireConsumerScope } from "../auth/consumerAuth.js";
import { authRateLimit } from "../auth/authRateLimiter.js";
import {
    getSarahCallPublicConfig,
    startSarahCall,
    heartbeatSarahCall,
    endSarahCall,
    getSarahCallHistory,
    getSarahCallDetail,
} from "../sarah/call/sarahCallService.js";
import { invokeSarahCallTool } from "../sarah/call/sarahCallToolGateway.js";

const callRateLimit = authRateLimit("auth");

export function handleSarahCallConfig(_req, res) {
    res.json({ config: getSarahCallPublicConfig() });
}

export async function handleSarahCallStart(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const profile = req.consumerAuth.profile || {};
        const result = await startSarahCall(uid, profile, req.body || {});
        res.json(result);
    } catch (err) {
        res.status(err.status || 500).json({
            error: err.message || "Call start failed",
            code: err.code || "SARAH_CALL_START_FAILED",
        });
    }
}

export async function handleSarahCallHeartbeat(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const result = await heartbeatSarahCall(uid, req.params.callId);
        res.json(result);
    } catch (err) {
        res.status(err.status || 500).json({
            error: err.message || "Heartbeat failed",
            code: err.code || "SARAH_CALL_HEARTBEAT_FAILED",
        });
    }
}

export async function handleSarahCallEnd(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const result = await endSarahCall(uid, req.params.callId, req.body || {});
        res.json({ call: result });
    } catch (err) {
        res.status(err.status || 500).json({
            error: err.message || "Call end failed",
            code: err.code || "SARAH_CALL_END_FAILED",
        });
    }
}

export async function handleSarahCallHistory(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const calls = await getSarahCallHistory(uid);
        res.json({ calls });
    } catch (err) {
        res.status(err.status || 500).json({
            error: err.message || "History failed",
            code: err.code || "SARAH_CALL_HISTORY_FAILED",
        });
    }
}

export async function handleSarahCallToolInvoke(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const profile = req.consumerAuth.profile || {};
        const payload = await invokeSarahCallTool(uid, req.params.callId, req.body || {}, profile);
        res.json(payload);
    } catch (err) {
        res.status(err.status || 500).json({
            error: err.message || "Tool invoke failed",
            code: err.code || "SARAH_CALL_TOOL_FAILED",
        });
    }
}

export async function handleSarahCallGet(req, res) {
    try {
        const uid = req.consumerAuth.uid;
        const call = await getSarahCallDetail(uid, req.params.callId);
        res.json({ call });
    } catch (err) {
        res.status(err.status || 500).json({
            error: err.message || "Call load failed",
            code: err.code || "SARAH_CALL_LOAD_FAILED",
        });
    }
}

/**
 * @param {import('express').Express} app
 */
export function mountSarahCallRoutes(app) {
    const guard = requireConsumerScope();
    app.get("/api/sarah-call/config", guard, handleSarahCallConfig);
    app.get("/api/sarah-call/history", guard, handleSarahCallHistory);
    app.get("/api/sarah-call/sessions/:callId", guard, handleSarahCallGet);
    app.post("/api/sarah-call/sessions", callRateLimit, guard, handleSarahCallStart);
    app.post("/api/sarah-call/sessions/:callId/heartbeat", callRateLimit, guard, handleSarahCallHeartbeat);
    app.post("/api/sarah-call/sessions/:callId/end", callRateLimit, guard, handleSarahCallEnd);
    app.post("/api/sarah-call/sessions/:callId/tools/invoke", callRateLimit, guard, handleSarahCallToolInvoke);
}