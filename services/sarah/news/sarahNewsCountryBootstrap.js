/**
 * Align Sarah News regions with consumer country (when user has not customised regions).
 */
import { getConsumerProfile } from "../../users/consumerProfileService.js";
import { inferConsumerCountry, sarahNewsRegionsForCountryCode } from "../../users/consumerGeoService.js";
import { DEFAULT_SARAH_NEWS_PROFILE, getSarahNewsProfile, setSarahNewsProfile } from "./sarahNewsProfileService.js";

/**
 * @param {string} uid
 * @param {{ timezone?: string, locale?: string }} [hints]
 */
export async function ensureSarahNewsRegionsForConsumer(uid, hints = {}) {
    if (!uid) return null;
    const [consumer, newsProfile] = await Promise.all([getConsumerProfile(uid), getSarahNewsProfile(uid)]);
    const inferred = inferConsumerCountry({
        country: consumer?.country,
        countryCode: consumer?.countryCode,
        timezone: hints.timezone,
        locale: hints.locale || consumer?.locale,
    });
    const autoRegions = sarahNewsRegionsForCountryCode(inferred.code);
    const existing = newsProfile?.regions?.length ? newsProfile.regions : null;
    const isDefaultOnly =
        !existing ||
        (existing.length === DEFAULT_SARAH_NEWS_PROFILE.regions.length &&
            DEFAULT_SARAH_NEWS_PROFILE.regions.every((r) => existing.includes(r)));

    if (existing && !isDefaultOnly) {
        return newsProfile;
    }

    const base = { ...DEFAULT_SARAH_NEWS_PROFILE, ...(newsProfile || {}) };
    return setSarahNewsProfile(uid, { ...base, regions: autoRegions });
}