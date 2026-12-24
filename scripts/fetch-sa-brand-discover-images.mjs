#!/usr/bin/env node
/**
 * Download logo (favicon) + placeholder cover/product images for SA Discover brands.
 * Logo source: site favicon via Google s2 (public web icon resolver).
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { listSaNationalBrands } from "../services/discover/saNationalBrandCatalog.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const assetRoot = path.join(ROOT, "users", "assets", "discover", "sa-brands");

function picsumCover(seed) {
    return `https://picsum.photos/seed/${encodeURIComponent(seed)}/1200/675`;
}
function picsumProduct(seed) {
    return `https://picsum.photos/seed/${encodeURIComponent(seed)}/800/600`;
}

async function download(url, dest) {
    const res = await fetch(url, { redirect: "follow" });
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    const buf = Buffer.from(await res.arrayBuffer());
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buf);
}

async function main() {
    for (const brand of listSaNationalBrands()) {
        const id = brand.companyId;
        const dir = assetRoot;
        const logoCandidates = [
            `https://www.google.com/s2/favicons?domain=${encodeURIComponent(brand.websiteDomain)}&sz=128`,
            `https://${brand.websiteDomain}/favicon.ico`,
        ];
        let logoOk = false;
        for (const logoUrl of logoCandidates) {
            try {
                await download(logoUrl, path.join(dir, `${id}-logo.png`));
                console.log("logo", id);
                logoOk = true;
                break;
            } catch {
                /* try next */
            }
        }
        if (!logoOk) console.warn("logo fail", id);

        try {
            await download(picsumCover(`${id}-cover-${brand.vertical}`), path.join(dir, `${id}-cover.jpg`));
            console.log("cover", id);
        } catch (e) {
            console.warn("cover fail", id, e.message);
        }
        for (let i = 1; i <= 4; i += 1) {
            const name = `${id}-product-${i}.jpg`;
            try {
                await download(picsumProduct(`${id}-product-${i}`), path.join(dir, name));
            } catch (e) {
                console.warn("product fail", id, i, e.message);
            }
        }
    }
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});