/**
 * Public geo picklists for Sarah consumer registration (no auth).
 */
import {
    listCountriesForPicker,
    listStatesForCountry,
    listCitiesForCountry,
    registrationRegionRequired,
} from "../users/consumerGeoCatalogService.js";

export function mountPublicGeoRoutes(app) {
    const base = "/api/public/geo";

    app.get(`${base}/countries`, (_req, res) => {
        res.json({ ok: true, countries: listCountriesForPicker() });
    });

    app.get(`${base}/states`, (req, res) => {
        const countryCode = String(req.query.countryCode || "").trim().toUpperCase();
        if (!countryCode) {
            return res.status(400).json({ error: "countryCode required", code: "COUNTRY_CODE_REQUIRED" });
        }
        const states = listStatesForCountry(countryCode);
        res.json({
            ok: true,
            countryCode,
            regionRequired: states.length > 0,
            states,
        });
    });

    app.get(`${base}/cities`, (req, res) => {
        const countryCode = String(req.query.countryCode || "").trim().toUpperCase();
        const stateCode = String(req.query.stateCode || "").trim().toUpperCase();
        if (!countryCode) {
            return res.status(400).json({ error: "countryCode required", code: "COUNTRY_CODE_REQUIRED" });
        }
        if (registrationRegionRequired(countryCode) && !stateCode) {
            return res.status(400).json({
                error: "stateCode required for this country",
                code: "STATE_CODE_REQUIRED",
            });
        }
        const cities = listCitiesForCountry(countryCode, stateCode);
        res.json({
            ok: true,
            countryCode,
            stateCode: stateCode || null,
            cities,
        });
    });
}