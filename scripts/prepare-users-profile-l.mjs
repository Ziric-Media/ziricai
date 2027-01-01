#!/usr/bin/env node
/**
 * Profile L — embed staging Firebase + local API base (default :3010).
 * Usage: node scripts/prepare-users-profile-l.mjs
 */
import { execSync } from 'child_process';
import { bootstrapEnv } from '../services/env/startupEnv.js';

bootstrapEnv();
if (!process.env.API_BASE_URL) {
  process.env.API_BASE_URL = 'http://127.0.0.1:3010';
}
execSync('node scripts/prepare-sites.js users', {
  stdio: 'inherit',
  env: process.env,
});