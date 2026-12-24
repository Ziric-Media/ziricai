/**
 * Strict Sarah App consumer registration field validation.
 */
import {
    listCitiesForCountry,
    registrationRegionRequired,
    resolveCountryByCode,
    resolveStateByCode,
} from "./consumerGeoCatalogService.js";

const PHONE_RE = /^[+]?[\d\s().-]{8,20}$/;

export function normalizePhone(raw) {
    const digits = String(raw || "").replace(/\D/g, "");
    return digits.length >= 8 ? String(raw || "").trim() : "";
}

export function validatePersonNames(firstName, lastName) {
    const first = String(firstName || "").trim();
    const last = String(lastName || "").trim();
    if (first.length < 2) return { ok: false, error: "Enter your name (at least 2 characters)." };
    if (last.length < 2) return { ok: false, error: "Enter your surname (at least 2 characters)." };
    if (/\d/.test(first) || /\d/.test(last)) {
        return { ok: false, error: "Name and surname cannot contain numbers." };
    }
    return { ok: true, firstName: first, lastName: last };
}

export function validatePhone(phone) {
    const raw = String(phone || "").trim();
    if (!raw) return { ok: false, error: "Enter your phone number." };
    if (!PHONE_RE.test(raw)) return { ok: false, error: "Enter a valid phone number (digits, optional +)." };
    const digits = raw.replace(/\D/g, "");
    if (digits.length < 8) return { ok: false, error: "Phone number looks too short." };
    return { ok: true, phone: raw };
}

/**
 * @param {{ countryCode?: string, regionCode?: string, city?: string }} loc
 */
export function validateRegistrationLocation(loc = {}) {
    const countryCode = String(loc.countryCode || "").trim().toUpperCase();
    const regionCode = String(loc.regionCode || "").trim().toUpperCase();
    const cityName = String(loc.city || "").trim();
    const country = resolveCountryByCode(countryCode);
    if (!country) return { ok: false, error: "Select your country from the list." };

    const needsRegion = registrationRegionRequired(countryCode);
    let region = null;
    if (needsRegion) {
        if (!regionCode) return { ok: false, error: "Select your province, state, or region." };
        region = resolveStateByCode(countryCode, regionCode);
        if (!region) return { ok: false, error: "Select a valid province or state." };
    }

    if (!cityName) return { ok: false, error: "Select your city from the list." };
    const cities = listCitiesForCountry(countryCode, needsRegion ? regionCode : "");
    const cityMatch = cities.find((c) => c.name === cityName);
    if (!cityMatch) return { ok: false, error: "Select a city from the dropdown for your area." };

    return {
        ok: true,
        countryCode: country.code,
        country: country.name,
        regionCode: region?.code || null,
        region: region?.name || null,
        city: cityName,
    };
}

/**
 * @param {object} profile
 */
export function consumerRegistrationStrictComplete(profile) {
    if (!profile) return false;
    const names = validatePersonNames(profile.firstName, profile.lastName);
    if (!names.ok) return false;
    const phone = validatePhone(profile.phone);
    if (!phone.ok) return false;
    const loc = validateRegistrationLocation({
        countryCode: profile.countryCode,
        regionCode: profile.regionCode,
        city: profile.city,
    });
    return loc.ok;
}

/**
 * Full patch validation for onboarding submit.
 * @param {object} input
 */
export function validateConsumerRegistrationPatch(input = {}) {
    const names = validatePersonNames(input.firstName, input.lastName);
    if (!names.ok) return names;
    const phone = validatePhone(input.phone);
    if (!phone.ok) return phone;
    const loc = validateRegistrationLocation({
        countryCode: input.countryCode,
        regionCode: input.regionCode,
        city: input.city,
    });
    if (!loc.ok) return loc;
    return {
        ok: true,
        firstName: names.firstName,
        lastName: names.lastName,
        preferredName: names.firstName,
        fullName: `${names.firstName} ${names.lastName}`.trim(),
        phone: phone.phone,
        ...loc,
    };
}