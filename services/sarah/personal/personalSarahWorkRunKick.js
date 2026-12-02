/**
 * Resume Sarah Work runs that stalled after submit (server restart, uncaught error, etc.).
 */
import { persistPersonalSarahSession } from "./personalSarahSessionStore.js";
import { executePersonalSarahWorkRun } from "./personalSarahWorkRunner.js";
import { hasBlockingLevel3Approval } from "./personalSarahWorkApprovals.js";

const WORK_RUN_STALE_MS = 55_000;
const KICK_COOLDOWN_MS = 20_000;

/** @type {Map<string, number>} */
const lastKickBySession = new Map();

/**
 * @param {object} session
 * @returns {Promise<object>}
 */
export async function maybeKickPersonalSarahWorkRun(session) {
    if (!session || session.mode !== "work") return session;
    if (!session.workSubmittedAt) return session;
    if (session.workCompletedAt || session.workPausedAt || session.workCancelledAt) return session;
    if (hasBlockingLevel3Approval(session)) return session;

    const heartbeat = session.workRunHeartbeatAt || session.workSubmittedAt;
    const staleMs = Date.now() - new Date(heartbeat).getTime();
    if (staleMs < WORK_RUN_STALE_MS) return session;

    const sid = String(session.id || "");
    const lastKick = lastKickBySession.get(sid) || 0;
    if (Date.now() - lastKick < KICK_COOLDOWN_MS) return session;
    lastKickBySession.set(sid, Date.now());

    session.workRunHeartbeatAt = new Date().toISOString();
    await persistPersonalSarahSession(session);

    void executePersonalSarahWorkRun(session)
        .then(async (out) => {
            lastKickBySession.delete(sid);
            const steps = Array.isArray(out?.meteringSteps) ? out.meteringSteps : out?.metering ? [out.metering] : [];
            if (steps.length) {
                session.workRunHeartbeatAt = new Date().toISOString();
                await persistPersonalSarahSession(session);
            }
        })
        .catch((err) => {
            console.warn("[personalSarahWorkRunKick]", sid, err?.message || err);
            lastKickBySession.delete(sid);
        });

    return session;
}