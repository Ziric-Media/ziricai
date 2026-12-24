/**
 * Shared usage / evidence options for open web search and page read.
 */

/** @typedef {'prefetch'|'tool'|'internal'} OpenWebUsageOrigin */

/**
 * @param {object} opts
 * @param {OpenWebUsageOrigin} [defaultOrigin]
 */
export function openWebUsageOpts(opts = {}, defaultOrigin = "internal") {
    const origin = String(opts.usageOrigin || defaultOrigin).toLowerCase();
    const usageOrigin =
        origin === "prefetch" || origin === "tool" || origin === "internal" ? origin : "internal";
    return {
        usageOrigin,
        prefetchKind: opts.prefetchKind ? String(opts.prefetchKind).slice(0, 48) : null,
    };
}

/**
 * @param {OpenWebUsageOrigin} usageOrigin
 * @param {string} [prefetchKind]
 */
export function prefetchOpenWebOpts(prefetchKind) {
    return {
        usageOrigin: "prefetch",
        prefetchKind: prefetchKind || null,
    };
}