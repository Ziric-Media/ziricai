/**
 * Try to pull a brand cover from the public website (og:image / twitter:image).
 */

const UA =
    "Mozilla/5.0 (compatible; ZiricaiDiscoverAssetBot/1.0; +https://sarah.ziricai.com)";

function extractMetaImage(html) {
    const patterns = [
        /<meta[^>]+property=["']og:image(?::\w+)?["'][^>]+content=["']([^"']+)"/gi,
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image(?::\w+)?["']/gi,
        /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)"/gi,
        /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/gi,
    ];
    for (const re of patterns) {
        let m;
        while ((m = re.exec(html))) {
            const url = String(m[1] || "").trim();
            if (url && !/^data:/i.test(url)) return url;
        }
    }
    return null;
}

function absolutizeImageUrl(imageUrl, pageUrl) {
    try {
        return new URL(imageUrl, pageUrl).href;
    } catch {
        return null;
    }
}

/**
 * @param {string} domain e.g. commbank.com.au
 * @param {string} [websiteUrl]
 * @returns {Promise<string|null>}
 */
export async function fetchWebsiteCoverImageUrl(domain, websiteUrl) {
    const home = websiteUrl || `https://www.${domain.replace(/^www\./, "")}/`;
    const tryUrls = [
        home,
        `https://${domain.replace(/^www\./, "")}/`,
        `https://www.${domain.replace(/^www\./, "")}/`,
    ];
    const seen = new Set();
    for (const pageUrl of tryUrls) {
        if (seen.has(pageUrl)) continue;
        seen.add(pageUrl);
        try {
            const res = await fetch(pageUrl, {
                redirect: "follow",
                headers: { "User-Agent": UA, Accept: "text/html" },
                signal: AbortSignal.timeout(20_000),
            });
            if (!res.ok) continue;
            const html = await res.text();
            const rel = extractMetaImage(html);
            if (!rel) continue;
            const abs = absolutizeImageUrl(rel, res.url || pageUrl);
            if (abs) return abs;
        } catch {
            /* next */
        }
    }
    return null;
}