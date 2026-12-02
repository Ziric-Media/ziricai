#!/usr/bin/env node
/**
 * Blocks deploy when users/ and prototype/sarah-app-ux/ app sources diverge
 * (prepare:users always ships prototype — not users/).
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const USERS = path.join(ROOT, 'users');
const PROTOTYPE = path.join(ROOT, 'prototype', 'sarah-app-ux');

const MUST_MATCH = [
  'js/app.js',
  'js/boot-inline.js',
  'js/sarah-tasks.mjs',
  'css/app.css',
  'css/st-tasks.css',
];

function hashFile(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

const mismatches = [];
for (const rel of MUST_MATCH) {
  const u = path.join(USERS, rel);
  const p = path.join(PROTOTYPE, rel);
  if (!fs.existsSync(u) || !fs.existsSync(p)) continue;
  if (hashFile(u) !== hashFile(p)) mismatches.push(rel);
}

if (mismatches.length) {
  console.error(
    'Sarah deploy source mismatch — prototype/sarah-app-ux must match users/ before deploy.\n' +
      `Differing: ${mismatches.join(', ')}\n` +
      'Run: node scripts/sync-sarah-app-ux-from-users.mjs'
  );
  process.exit(1);
}