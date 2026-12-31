/**
 * Firebase Admin SDK — server-side Firestore (Railway API).
 * Bypasses security rules for trusted backend writes.
 *
 * Credentials (any one of):
 *   FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY
 *   GOOGLE_APPLICATION_CREDENTIALS_JSON  (full service account JSON string)
 *   GOOGLE_APPLICATION_CREDENTIALS       (path to JSON file — local dev)
 */
import admin from "firebase-admin";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getFirebaseProjectId, getFirebaseDatabaseId } from "../../js/firebase-config.js";

let adminDb = null;
let initAttempted = false;
let initError = null;

const EMULATOR_MODE_FLAG = "ZIRICAI_FIREBASE_EMULATOR";

function isLoopbackHost(value) {
    if (!value || String(value).includes("://")) return false;
    try {
        const url = new URL(`http://${value}`);
        const port = Number(url.port);
        return (
            ["127.0.0.1", "localhost", "::1", "[::1]"].includes(url.hostname) &&
            Number.isInteger(port) &&
            port > 0 &&
            port <= 65535 &&
            url.pathname === "/" &&
            !url.username &&
            !url.password
        );
    } catch {
        return false;
    }
}

/** @returns {{ projectId: string, firestoreHost: string, authHost: string } | null} */
export function getFirebaseEmulatorConfig() {
    if (process.env[EMULATOR_MODE_FLAG] !== "1") return null;

    const projectId = String(process.env.FIREBASE_PROJECT_ID || "").trim();
    const firestoreHost = String(process.env.FIRESTORE_EMULATOR_HOST || "").trim();
    const authHost = String(process.env.FIREBASE_AUTH_EMULATOR_HOST || "").trim();

    if (!projectId.startsWith("demo-")) {
        throw new Error(`${EMULATOR_MODE_FLAG}=1 requires a non-production demo-* FIREBASE_PROJECT_ID`);
    }
    if (!isLoopbackHost(firestoreHost) || !isLoopbackHost(authHost)) {
        throw new Error(`${EMULATOR_MODE_FLAG}=1 requires loopback-only Firestore and Auth emulator hosts`);
    }

    return { projectId, firestoreHost, authHost };
}

export function assertFirebaseEmulatorConfiguration() {
    const config = getFirebaseEmulatorConfig();
    if (!config) {
        throw new Error(`${EMULATOR_MODE_FLAG}=1 is required for the Sarah emulator test runtime`);
    }
    return config;
}

function parseServiceAccountJson() {
    const raw = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
    if (!raw) return null;
    try {
        return JSON.parse(raw);
    } catch (err) {
        initError = `GOOGLE_APPLICATION_CREDENTIALS_JSON parse error: ${err.message}`;
        return null;
    }
}

function buildCertFromEnv() {
    const projectId = process.env.FIREBASE_PROJECT_ID || getFirebaseProjectId();
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

    if (!clientEmail || !privateKey) return null;

    return {
        projectId,
        clientEmail,
        privateKey,
    };
}

function initializeAdminApp() {
    if (admin.apps.length > 0) return admin.app();

    if (process.env[EMULATOR_MODE_FLAG] === "1") {
        try {
            const emulator = getFirebaseEmulatorConfig();
            if (emulator?.projectId) {
                return admin.initializeApp({ projectId: emulator.projectId });
            }
        } catch (err) {
            initError = err.message;
            return null;
        }
    }

    const jsonCreds = parseServiceAccountJson();
    const envCreds = buildCertFromEnv();

    // Prefer split env vars on Railway — multiline GOOGLE_APPLICATION_CREDENTIALS_JSON
    // can break inside containers while FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY stay intact.
    if (envCreds?.clientEmail && envCreds?.privateKey) {
        return admin.initializeApp({
            credential: admin.credential.cert(envCreds),
            projectId: envCreds.projectId,
        });
    }

    if (jsonCreds) {
        return admin.initializeApp({
            credential: admin.credential.cert(jsonCreds),
            projectId: jsonCreds.project_id || getFirebaseProjectId(),
        });
    }

    if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
        return admin.initializeApp({
            credential: admin.credential.applicationDefault(),
            projectId: process.env.FIREBASE_PROJECT_ID || getFirebaseProjectId(),
        });
    }

    return null;
}

/** True when Railway/server has credentials to use Admin SDK. */
export function hasAdminCredentials() {
    if (parseServiceAccountJson()) return true;
    if (buildCertFromEnv()?.clientEmail && buildCertFromEnv()?.privateKey) return true;
    if (process.env.GOOGLE_APPLICATION_CREDENTIALS) return true;
    return false;
}

/** Named Firestore database ID (ziricai uses "default", not "(default)"). */
export function getAdminDatabaseId() {
    return getFirebaseDatabaseId();
}

/** Initialize Admin SDK once; returns Firestore instance or null. */
export function getAdminFirestore() {
    if (adminDb) return adminDb;
    if (initAttempted) return null;
    initAttempted = true;

    try {
        const app = initializeAdminApp();
        if (!app) {
            const raw = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON || "";
            console.error("[firestoreAdmin] No Admin app — credential diagnostics:", {
                jsonLen: raw.length,
                jsonParseOk: (() => {
                    try {
                        if (!raw) return false;
                        JSON.parse(raw);
                        return true;
                    } catch {
                        return false;
                    }
                })(),
                hasClientEmail: Boolean(process.env.FIREBASE_CLIENT_EMAIL),
                hasPrivateKey: Boolean(process.env.FIREBASE_PRIVATE_KEY),
                databaseId: getAdminDatabaseId(),
                initError: initError || null,
            });
            return null;
        }

        const databaseId = getAdminDatabaseId();
        adminDb = getFirestore(app, databaseId);
        try {
            adminDb.settings({ ignoreUndefinedProperties: true });
        } catch {
            /* settings already applied on this instance */
        }
        console.error(`[firestoreAdmin] Using Firestore database "${databaseId}"`);
        return adminDb;
    } catch (err) {
        initError = err.message;
        console.error("[firestoreAdmin] Init failed:", err.message);
        return null;
    }
}

export function getAdminInitError() {
    return initError;
}

export function isServerSide() {
    return typeof window === "undefined";
}

/** Admin FieldValue.serverTimestamp() */
export function adminServerTimestamp() {
    return FieldValue.serverTimestamp();
}
