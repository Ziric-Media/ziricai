/**
 * On-disk Discover brand assets under users/assets/discover/{assetSubdir}/.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const REPO_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

/**
 * @param {string} companyId
 * @param {string} assetSubdir
 */
export function discoverBrandAssetsDir(companyId, assetSubdir) {
    return path.join(REPO_ROOT, "users", "assets", "discover", assetSubdir);
}

/**
 * @param {string} companyId
 * @param {string} assetSubdir
 */
export function discoverBrandAssetsReady(companyId, assetSubdir) {
    const dir = discoverBrandAssetsDir(companyId, assetSubdir);
    const cover = path.join(dir, `${companyId}-cover.jpg`);
    return fs.existsSync(cover);
}

/**
 * @param {string} companyId
 * @param {string} assetSubdir
 */
export function discoverBrandLogoReady(companyId, assetSubdir) {
    const dir = discoverBrandAssetsDir(companyId, assetSubdir);
    return fs.existsSync(path.join(dir, `${companyId}-logo.png`));
}

/**
 * @param {object} brand
 * @returns {string|null}
 */
export function websiteDomainFromBrand(brand) {
    if (brand?.faviconDomain) {
        return String(brand.faviconDomain).replace(/^https?:\/\//, "").replace(/^www\./, "");
    }
    if (brand?.websiteDomain) return String(brand.websiteDomain).replace(/^https?:\/\//, "").replace(/^www\./, "");
    const url = brand?.contact?.website;
    if (!url) return null;
    try {
        return new URL(url).hostname.replace(/^www\./, "");
    } catch {
        return null;
    }
}