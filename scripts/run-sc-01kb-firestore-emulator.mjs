#!/usr/bin/env node
/**
 * Run SC-01K-B Firestore idempotency test against local Firebase emulators only (demo-* project).
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function ensureFirebaseToolsTemplates() {
    const libTpl = path.join(ROOT, "node_modules", "firebase-tools", "lib", "templates");
    const pkgTpl = path.join(ROOT, "node_modules", "firebase-tools", "templates");
    if (!fs.existsSync(libTpl) && fs.existsSync(pkgTpl)) {
        fs.cpSync(pkgTpl, libTpl, { recursive: true });
    }
}

ensureFirebaseToolsTemplates();
const env = {
    ...process.env,
    SC01KB_FIRESTORE: "1",
    ZIRICAI_FIREBASE_EMULATOR: "1",
    FIREBASE_PROJECT_ID: "demo-sc01kb",
    STORAGE_BACKEND: "firestore",
    FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
    FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
    FIREBASE_PRIVATE_KEY: "",
    FIREBASE_CLIENT_EMAIL: "",
    GOOGLE_APPLICATION_CREDENTIALS_JSON: "",
    GOOGLE_APPLICATION_CREDENTIALS: "",
};

const firebaseBin = path.join(ROOT, "node_modules", ".bin", "firebase.cmd");
const child = spawn(
    firebaseBin,
    [
        "emulators:exec",
        "--only",
        "firestore,auth",
        "--project",
        "demo-sc01kb",
        "node",
        "test/sc-01kb-tool-idempotency-firestore.test.mjs",
    ],
    { cwd: ROOT, env, stdio: "inherit", shell: false }
);

child.on("exit", (code) => process.exit(code ?? 1));