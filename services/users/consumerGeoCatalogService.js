/**
 * Country / state / city catalog for strict consumer registration (country-state-city).
 */
import { Country, State, City } from "country-state-city";

export function listCountriesForPicker() {
    return Country.getAllCountries()
        .map((c) => ({ code: c.isoCode, name: c.name }))
        .sort((a, b) => a.name.localeCompare(b.name));
}

export function listStatesForCountry(countryCode) {
    const code = String(countryCode || "").trim().toUpperCase();
    if (!code) return [];
    return State.getStatesOfCountry(code)
        .map((s) => ({ code: s.isoCode, name: s.name, countryCode: code }))
        .sort((a, b) => a.name.localeCompare(b.name));
}

export function listCitiesForCountry(countryCode, stateCode) {
    const cc = String(countryCode || "").trim().toUpperCase();
    const sc = String(stateCode || "").trim().toUpperCase();
    if (!cc) return [];
    const rows = sc ? City.getCitiesOfState(cc, sc) : City.getCitiesOfCountry(cc);
    return rows
        .map((c) => ({ name: c.name, countryCode: cc, stateCode: sc || c.stateCode || null }))
        .sort((a, b) => a.name.localeCompare(b.name));
}

export function registrationRegionRequired(countryCode) {
    return listStatesForCountry(countryCode).length > 0;
}

export function resolveCountryByCode(countryCode) {
    const code = String(countryCode || "").trim().toUpperCase();
    if (!code) return null;
    const row = Country.getCountryByCode(code);
    if (!row) return null;
    return { code: row.isoCode, name: row.name };
}

export function resolveStateByCode(countryCode, stateCode) {
    const cc = String(countryCode || "").trim().toUpperCase();
    const sc = String(stateCode || "").trim().toUpperCase();
    if (!cc || !sc) return null;
    const row = State.getStatesOfCountry(cc).find((s) => s.isoCode === sc);
    if (!row) return null;
    return { code: row.isoCode, name: row.name, countryCode: cc };
}