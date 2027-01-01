#!/usr/bin/env node
/**
 * One-way sync: users/ → prototype/sarah-app-ux/ (Sarah App deploy source of truth).
 * Run after editing users/ directly, before commit + npm run deploy:sarah.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const USERS = path.join(ROOT, 'users');
const PROTOTYPE = path.join(ROOT, 'prototype', 'sarah-app-ux');

const COPY_PATHS = [
  'js/app.js',
  'js/boot-inline.js',
  'js/live-bridge.mjs',
  'js/sarah-auth-refresh-coordinator.mjs',
  'js/consumer-registration-geo.mjs',
  'js/mock-data.js',
  'js/icons.js',
  'js/sarah-news.js',
  'js/sna-reminders.mjs',
  'js/sarah-tasks.mjs',
  'js/sarah-tasks-catalog.mjs',
  'js/sarah-task-workspace.mjs',
  'js/sarah-task-network.mjs',
  'js/sarah-government-directory.mjs',
  'js/thread-rich-text.js',
  'js/sarah-behavior-options.js',
  'js/push-fcm.mjs',
  'js/sarah-call.mjs',
  'js/sarah-call-realtime-usage.mjs',
  'js/sarah-call-realtime-tools.mjs',
  'js/sarah-call-realtime-tool-events.mjs',
  'js/sarah-call-tool-allowlist.mjs',
  'js/sdp-writing-card.mjs',
  'js/sarah-learning.mjs',
  'js/sarah-study.mjs',
  'js/discover-sa-national-brands.js',
  'js/discover-market-national-brands.js',
  'assets/discover/market-placeholder-cover.svg',
  'assets/discover/market-placeholder-logo.svg',
  'css/sc-call.css',
  'css/app.css',
  'css/st-tasks.css',
  'css/design-system.css',
  'css/icons.css',
  'offline.html',
  'manifest.webmanifest',
];

function copyIfExists(rel) {
  const from = path.join(USERS, rel);
  const to = path.join(PROTOTYPE, rel);
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  console.log('sync', rel);
}

function stripPrepareArtifacts(html) {
  return html
    .replace(/\?v=[^"'&\s]+/g, '')
    .replace(/\?v=5/g, '')
    .replace(/<script src="js\/site-config\.js"><\/script>\s*/gi, '')
    .replace(/\r\n/g, '\n');
}

function syncIndex() {
  const from = path.join(USERS, 'index.html');
  const to = path.join(PROTOTYPE, 'index.html');
  if (!fs.existsSync(from)) return;
  let html = stripPrepareArtifacts(fs.readFileSync(from, 'utf8'));
  html = html.replace(/<title>Sarah<\/title>/i, '<title>Sarah</title>');
  html = html.replace(/Sarah — UX Prototype/i, 'Sarah');
  fs.writeFileSync(to, html, 'utf8');
  console.log('sync index.html');
}

function syncAvatarSvg() {
  const from = path.join(USERS, 'assets', 'sarah-avatar.svg');
  const to = path.join(PROTOTYPE, 'assets', 'sarah-avatar.svg');
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  console.log('sync assets/sarah-avatar.svg');
}

function syncVerifiedBadge() {
  const from = path.join(USERS, 'assets', 'verified-business-badge.jpg');
  const to = path.join(PROTOTYPE, 'assets', 'verified-business-badge.jpg');
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  console.log('sync assets/verified-business-badge.jpg');
}

function syncDiscoverBrandAssets(subdir) {
  const fromDir = path.join(USERS, 'assets', 'discover', subdir);
  const toDir = path.join(PROTOTYPE, 'assets', 'discover', subdir);
  if (!fs.existsSync(fromDir)) return;
  fs.mkdirSync(toDir, { recursive: true });
  for (const name of fs.readdirSync(fromDir)) {
    const src = path.join(fromDir, name);
    const dest = path.join(toDir, name);
    if (fs.statSync(src).isFile()) fs.copyFileSync(src, dest);
  }
  console.log(`sync assets/discover/${subdir}/`);
}

function syncAllDiscoverBrandAssets() {
  const discoverRoot = path.join(USERS, 'assets', 'discover');
  if (!fs.existsSync(discoverRoot)) return;
  for (const name of fs.readdirSync(discoverRoot)) {
    const full = path.join(discoverRoot, name);
    if (fs.statSync(full).isDirectory() && name.endsWith('-brands')) syncDiscoverBrandAssets(name);
  }
}

if (!fs.existsSync(PROTOTYPE)) {
  console.error('prototype/sarah-app-ux missing');
  process.exit(1);
}

for (const rel of COPY_PATHS) copyIfExists(rel);
syncIndex();
syncAvatarSvg();
syncVerifiedBadge();
syncAllDiscoverBrandAssets();
console.log('Sarah UX source synced from users/ → prototype/sarah-app-ux/');