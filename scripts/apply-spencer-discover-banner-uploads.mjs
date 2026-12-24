#!/usr/bin/env node
/**
 * One-off: convert Spencer's uploaded banners to Discover brand cover JPGs.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import sharp from "sharp";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = process.env.DISCOVER_BANNER_UPLOAD_DIR
  ? path.resolve(process.env.DISCOVER_BANNER_UPLOAD_DIR)
  : path.join(ROOT, "assets");
const DISCOVER = path.join(ROOT, "users", "assets", "discover");
const PROTO_DISCOVER = path.join(ROOT, "prototype", "sarah-app-ux", "assets", "discover");

/** @type {{ file: string; companyId: string; subdir: string }[]} */
const MAP = [
  { file: "431c0f2b-cd26-4b34-a137-069a0fb3e6bd.jpg", companyId: "chicken-inn-zw", subdir: "zw-brands" },
  { file: "e6116afe-5fea-48ff-9baa-9e65fe09982b.jpg", companyId: "fairprice-sg", subdir: "sg-brands" },
  { file: "26e07f89-5c48-487d-bd48-35b2115f9dc9.jpg", companyId: "icbc-cn", subdir: "cn-brands" },
  { file: "bb37269e-db6c-494e-ba2e-79cc151da851.jpg", companyId: "java-house-ke", subdir: "ke-brands" },
  { file: "fe99e5c4-d280-4e74-b4f9-b4a8e91389f5.jpg", companyId: "barclays-gb", subdir: "gb-brands" },
  { file: "63671bb0-f0cc-445a-a0ac-e8b586397332.jpg", companyId: "airtel-in", subdir: "in-brands" },
  { file: "41249d02-1666-4bb8-9408-cf413cce2529.jpg", companyId: "commbank-au", subdir: "au-brands" },
  { file: "d395704d-29a2-4b59-bb83-ea0823637977.png", companyId: "dbs-sg", subdir: "sg-brands" },
  { file: "0e8aa9e8-9a74-49a6-b4d6-0f1c95e30895.webp", companyId: "bunnings-au", subdir: "au-brands" },
  { file: "eee86242-4802-4a2b-8255-7e035d64b12b.webp", companyId: "gtbank-ng", subdir: "ng-brands" },
  { file: "094dce4f-b6ed-4439-aa3d-c98061e4c9a8.jpg", companyId: "equity-ke", subdir: "ke-brands" },
  { file: "47b98e04-0cf5-45a1-b3bc-7b157e3a3501.png", companyId: "access-bank-ng", subdir: "ng-brands" },
  { file: "b955cfe6-19b7-4057-99a8-08f88d83c246.jpg", companyId: "coles-au", subdir: "au-brands" },
  { file: "f7a0e55a-338e-4b61-bb1c-8168f91622b1.webp", companyId: "changi-sg", subdir: "sg-brands" },
  { file: "cbf311ea-3387-49b7-ab2f-5a0273a3c9fa.jpg", companyId: "cbz-zw", subdir: "zw-brands" },
  { file: "113c897e-171e-4052-844c-a1dfbdf4f406.jpg", companyId: "econet-zw", subdir: "zw-brands" },
  { file: "211585cd-1913-4475-a0ac-80cfe4fb5842.jpg", companyId: "grab-sg", subdir: "sg-brands" },
];

async function toJpeg(srcPath, destPath) {
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const ext = path.extname(srcPath).toLowerCase();
  if (ext === ".jpg" || ext === ".jpeg") {
    await sharp(srcPath).rotate().jpeg({ quality: 90, mozjpeg: true }).toFile(destPath);
    return;
  }
  await sharp(srcPath).rotate().jpeg({ quality: 90, mozjpeg: true }).toFile(destPath);
}

function mirrorToPrototype(subdir, filename, destPath) {
  const protoPath = path.join(PROTO_DISCOVER, subdir, filename);
  fs.mkdirSync(path.dirname(protoPath), { recursive: true });
  fs.copyFileSync(destPath, protoPath);
}

async function main() {
  for (const row of MAP) {
    const src = path.join(ASSETS, row.file);
    if (!fs.existsSync(src)) {
      console.error("Missing upload:", src);
      process.exitCode = 1;
      continue;
    }
    const dest = path.join(DISCOVER, row.subdir, `${row.companyId}-cover.jpg`);
    await toJpeg(src, dest);
    mirrorToPrototype(row.subdir, `${row.companyId}-cover.jpg`, dest);
    console.log(`${row.companyId} -> ${path.relative(ROOT, dest)}`);
  }
  console.log("Done:", MAP.length, "covers");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});