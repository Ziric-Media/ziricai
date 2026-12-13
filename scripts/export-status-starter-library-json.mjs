#!/usr/bin/env node
/** Write docs/content/STATUS_STARTER_V1_SEED_LIBRARY.json from scripts/data module. */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import STATUS_STARTER_V1_LIBRARY from "./data/status-starter-v1-library.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "docs/content/STATUS_STARTER_V1_SEED_LIBRARY.json");
writeFileSync(out, `${JSON.stringify(STATUS_STARTER_V1_LIBRARY, null, 2)}\n`, "utf8");
console.log(`Wrote ${out}`);