#!/usr/bin/env node
/**
 * SL-03 — Reload curriculum seed into API memory (v0).
 * Usage: node scripts/ingest-education-curriculum.mjs [path-to-json]
 */
import { bootstrapCurriculumFromSeed, persistCurriculumSeedToFirestore } from '../services/education/curriculumStore.js';

const rel = process.argv[2] || 'data/education/caps-za-g10-life-sciences-v0.json';
const boot = bootstrapCurriculumFromSeed(rel);
const persist = await persistCurriculumSeedToFirestore(rel);
console.log(JSON.stringify({ boot, persist }, null, 2));
process.exit(boot.ok ? 0 : 1);