#!/usr/bin/env node
/**
 * Download logo (favicon) + cover/product images for international Discover brands.
 * Usage: node scripts/fetch-market-brand-discover-images.mjs [--country=US] [--all]
 * Default: all INTL markets. Skips brands that already have logo+cover unless --force.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
    INTL_DISCOVER_MARKET_CODES,
    marketPackForCountry,
    listIntlMarketNationalBrands,
} from "../services/discover/marketNationalBrandCatalog.js";
import {
    discoverBrandAssetsReady,
    discoverBrandLogoReady,
    websiteDomainFromBrand,
} from "../services/discover/discoverBrandAssetPaths.js";
import { fetchWebsiteCoverImageUrl } from "./lib/discoverBrandCoverFetch.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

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

function parseArgs() {
    const force = process.argv.includes("--force");
    const logosOnly = process.argv.includes("--logos-only");
    const all = process.argv.includes("--all") || !process.argv.some((a) => a.startsWith("--country="));
    const countryArg = process.argv.find((a) => a.startsWith("--country="));
    const country = countryArg ? countryArg.split("=")[1]?.toUpperCase() : null;
    let codes = INTL_DISCOVER_MARKET_CODES;
    if (!all && country) {
        codes = codes.includes(country) ? [country] : [];
    }
    return { force, logosOnly, codes };
}

async function fetchBrandLogo(brand, assetSubdir, force) {
    const id = brand.companyId;
    const dir = path.join(ROOT, "users", "assets", "discover", assetSubdir);
    if (!force && discoverBrandLogoReady(id, assetSubdir)) {
        return true;
    }
    const domain = websiteDomainFromBrand(brand);
    if (!domain) {
        console.warn("no domain", id);
        return false;
    }
    const logoCandidates = [
        `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`,
        `https://icons.duckduckgo.com/ip3/${encodeURIComponent(domain)}.ico`,
        `https://${domain}/favicon.ico`,
    ];
    for (const logoUrl of logoCandidates) {
        try {
            await download(logoUrl, path.join(dir, `${id}-logo.png`));
            console.log("logo", id);
            return true;
        } catch {
            /* try next */
        }
    }
    console.warn("logo fail", id);
    return false;
}

async function fetchBrand(brand, assetSubdir, force, logosOnly) {
    const id = brand.companyId;
    const dir = path.join(ROOT, "users", "assets", "discover", assetSubdir);
    if (logosOnly) {
        await fetchBrandLogo(brand, assetSubdir, force);
        return;
    }
    if (!force && discoverBrandAssetsReady(id, assetSubdir) && discoverBrandLogoReady(id, assetSubdir)) {
        console.log("skip (ready)", id);
        return;
    }
    const domain = websiteDomainFromBrand(brand);
    if (domain) {
        const logoCandidates = [
            `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`,
            `https://icons.duckduckgo.com/ip3/${encodeURIComponent(domain)}.ico`,
            `https://${domain}/favicon.ico`,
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
    } else {
        console.warn("no domain", id);
    }

    const coverPath = path.join(dir, `${id}-cover.jpg`);
    let coverOk = false;
    if (domain) {
        const og = await fetchWebsiteCoverImageUrl(domain, brand.contact?.website);
        if (og) {
            try {
                await download(og, coverPath);
                const bytes = fs.statSync(coverPath).size;
                if (bytes < 12_000) {
                    console.warn("cover og too small", id, bytes);
                } else {
                    console.log("cover (og)", id);
                    coverOk = true;
                }
            } catch (e) {
                console.warn("cover og fail", id, e.message);
            }
        }
    }
    if (!coverOk) {
        try {
            await download(picsumCover(`${id}-cover-${brand.vertical}`), coverPath);
            console.log("cover (picsum)", id);
        } catch (e) {
            console.warn("cover fail", id, e.message);
        }
    }

    const productCount = Math.min(3, (brand.products || []).length || 3);
    for (let i = 1; i <= productCount; i += 1) {
        try {
            await download(picsumProduct(`${id}-product-${i}`), path.join(dir, `${id}-product-${i}.jpg`));
        } catch (e) {
            console.warn("product fail", id, i, e.message);
        }
    }
}

async function main() {
    const { force, logosOnly, codes } = parseArgs();
    if (!codes.length) {
        console.error("No markets matched. Use --country=US or --all");
        process.exit(1);
    }
    for (const code of codes) {
        const pack = marketPackForCountry(code);
        if (!pack) continue;
        console.log(`\n— ${code} (${pack.assetSubdir}) —`);
        for (const brand of listIntlMarketNationalBrands(code)) {
            await fetchBrand(brand, pack.assetSubdir, force, logosOnly);
        }
    }
    console.log("\nDone. Run: node scripts/build-discover-market-brands-browser.mjs");
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});