#!/usr/bin/env node
/**
 * SEED-03 — Provision 10 starter Status accounts + staged posts (idempotent).
 *
 * Requires:
 *   PLATFORM_API_KEY          — Mission Control platform key
 *   STATUS_SEED_DEFAULT_PASSWORD — Railway/production (new @seed.ziricai.com Auth users)
 *
 * Optional:
 *   SEED_API_BASE             — default https://ziricai-production.up.railway.app
 *   SEED_LIBRARY_PATH         — JSON path (default docs/content/STATUS_STARTER_V1_SEED_LIBRARY.json)
 *   SEED_DRY_RUN=1            — print actions only
 *
 * Usage:
 *   node scripts/export-status-starter-library-json.mjs   # refresh JSON from module
 *   node scripts/provision-status-starter-v1.mjs
 *   node scripts/provision-status-starter-v1.mjs --accounts businessspotlight,techafrica
 */
import { config as loadDotenv } from "dotenv";
import { readFileSync, existsSync } from "node:fs";

loadDotenv();
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import STATUS_STARTER_V1_LIBRARY from "./data/status-starter-v1-library.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function parseArgs(argv) {
    const out = { accounts: null };
    for (let i = 2; i < argv.length; i++) {
        if (argv[i] === "--accounts" && argv[i + 1]) {
            out.accounts = new Set(
                argv[++i]
                    .split(",")
                    .map((s) => s.trim().toLowerCase())
                    .filter(Boolean)
            );
        }
        if (argv[i] === "--dry-run") process.env.SEED_DRY_RUN = "1";
    }
    return out;
}

function loadLibrary() {
    const custom = process.env.SEED_LIBRARY_PATH;
    const jsonPath = custom ? resolve(custom) : join(root, "docs/content/STATUS_STARTER_V1_SEED_LIBRARY.json");
    if (existsSync(jsonPath)) {
        return JSON.parse(readFileSync(jsonPath, "utf8"));
    }
    return STATUS_STARTER_V1_LIBRARY;
}

function apiBase() {
    return String(process.env.SEED_API_BASE || "https://ziricai-production.up.railway.app").replace(/\/$/, "");
}

function platformKey() {
    const key = String(process.env.PLATFORM_API_KEY || "").trim();
    if (!key) {
        throw new Error("PLATFORM_API_KEY is required (Mission Control platform API key).");
    }
    return key;
}

async function api(method, path, body) {
    const url = `${apiBase()}${path}`;
    if (process.env.SEED_DRY_RUN === "1") {
        console.log(`[dry-run] ${method} ${url}`, body ? JSON.stringify(body).slice(0, 120) : "");
        if (path.endsWith("/provision")) {
            return {
                ok: true,
                data: {
                    created: true,
                    account: { uid: `dry-run-${body?.slug || "seed"}`, slug: body?.slug },
                },
            };
        }
        if (path.includes("/posts")) {
            return { ok: true, data: { post: { status: body?.publish || "now", postId: "csp_dry" } } };
        }
        return { ok: true, data: {} };
    }
    const res = await fetch(url, {
        method,
        headers: {
            "Content-Type": "application/json",
            "x-platform-api-key": platformKey(),
        },
        body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json;
    try {
        json = text ? JSON.parse(text) : {};
    } catch {
        throw new Error(`${method} ${path} → ${res.status}: ${text.slice(0, 200)}`);
    }
    if (!res.ok) {
        throw new Error(`${method} ${path} → ${res.status} ${json.code || ""}: ${json.error || text}`);
    }
    return json;
}

function parseChatToken(uploadUrl) {
    const raw = String(uploadUrl || "");
    const m = raw.match(/[?&]token=([^&]+)/);
    return m ? decodeURIComponent(m[1]) : "";
}

function scheduledAtIso(library, post) {
    if (post.publish === "now") return null;
    if (post.scheduledAt) return post.scheduledAt;
    const anchor = new Date(library.rolloutAnchor || "2026-12-14T07:00:00.000Z");
    const hours = Number(post.offsetHours) || 0;
    return new Date(anchor.getTime() + hours * 3600000).toISOString();
}

async function uploadImageIfPresent(uid, imageAsset) {
    const rel = String(imageAsset || "").trim();
    if (!rel) return null;
    const abs = resolve(root, rel);
    if (!existsSync(abs)) {
        console.log(`  ↷ skip image (missing file): ${rel}`);
        return null;
    }
    const buf = readFileSync(abs);
    const init = await api("POST", `/api/platform/governance/status-seeds/${encodeURIComponent(uid)}/status-media/init`, {
        mimeType: "image/jpeg",
        byteLength: buf.length,
        fileName: rel.split("/").pop(),
    });
    const payload = init.data || init;
    const uploadId = payload.uploadId;
    const token = payload.token || parseChatToken(payload.uploadUrl);
    if (!uploadId || !token) return null;
    const complete = await api(
        "POST",
        `/api/platform/governance/status-seeds/${encodeURIComponent(uid)}/status-media/${encodeURIComponent(uploadId)}/complete`,
        { token, base64: buf.toString("base64") }
    );
    return complete.data?.attachment?.url || complete.attachment?.url || null;
}

async function provisionAccount(account, programmeId) {
    const body = {
        programmeId,
        slug: account.slug,
        displayName: account.displayName,
        category: account.category,
        handle: account.handle,
        email: account.email || `${account.slug}@seed.ziricai.com`,
        personaSummary: account.personaSummary,
        profile: account.profile,
        networkPerson: account.networkPerson,
        editorialDisclosure: account.editorialDisclosure,
    };
    const res = await api("POST", "/api/platform/governance/status-seeds/provision", body);
    const uid = res.data?.account?.uid;
    const created = Boolean(res.data?.created);
    console.log(`${created ? "✓ provisioned" : "↷ exists"} @${account.slug} (${uid})`);
    return uid;
}

async function createPost(uid, library, post) {
    const mode = post.publish === "now" ? "now" : post.publish === "draft" ? "draft" : "schedule";
    const scheduledAt = scheduledAtIso(library, post);
    let imageUrl = post.imageUrl || null;
    if (!imageUrl && post.imageAsset) {
        imageUrl = await uploadImageIfPresent(uid, post.imageAsset);
    }
    const payload = {
        body: post.body,
        contentKind: post.contentKind || "post",
        publish: mode,
        seedLibraryKey: post.postKey,
        ...(scheduledAt ? { scheduledAt } : {}),
        ...(imageUrl ? { imageUrl } : {}),
    };
    const res = await api("POST", `/api/platform/governance/status-seeds/${encodeURIComponent(uid)}/posts`, payload);
    const p = res.data?.post || res.post;
    const label = p?.status || mode;
    console.log(`  ✓ post ${post.postKey} → ${label}`);
}

async function main() {
    const args = parseArgs(process.argv);
    const library = loadLibrary();
    const programmeId = library.programmeId || "status_starter_v1";
    let accounts = library.accounts || [];
    if (args.accounts) {
        accounts = accounts.filter((a) => args.accounts.has(String(a.slug).toLowerCase()));
    }
    console.log(`SEED-03 provision — ${accounts.length} account(s) → ${apiBase()}`);
    if (process.env.SEED_DRY_RUN === "1") console.log("(dry run)");

    const summary = { provisioned: 0, posts: 0, errors: 0 };

    for (const account of accounts) {
        try {
            const uid = await provisionAccount(account, programmeId);
            if (!uid) throw new Error("No uid from provision");
            summary.provisioned += 1;
            for (const post of account.posts || []) {
                try {
                    await createPost(uid, library, post);
                    summary.posts += 1;
                } catch (err) {
                    summary.errors += 1;
                    console.error(`  ✗ post ${post.postKey}: ${err.message}`);
                }
            }
        } catch (err) {
            summary.errors += 1;
            console.error(`✗ ${account.slug}: ${err.message}`);
        }
    }

    console.log("\nDone:", summary);
    if (summary.errors) process.exitCode = 1;
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});