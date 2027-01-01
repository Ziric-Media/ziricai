/**
 * Government / public services directory by consumer market (Tasks → Government service).
 */
import { normalizeCountryCode, countryNameForCode } from "./consumerMarketContext.js";

/** @type {Record<string, { id: string, name: string, services: string[] }[]>} */
const MARKET_GOV = {
    ZA: [
        { id: "dha", name: "Home Affairs", services: ["Smart ID", "Passport", "Birth certificate"] },
        { id: "dot", name: "Transport", services: ["Driving licence", "Vehicle licensing"] },
        { id: "sars", name: "SARS", services: ["Tax return", "Tax clearance"] },
        { id: "dsd", name: "Social Development", services: ["Social grants", "SASSA"] },
        { id: "nsfas", name: "NSFAS", services: ["Student financial aid"] },
        { id: "municipal", name: "Municipality", services: ["Rates", "Permits", "Housing"] },
    ],
    NG: [
        { id: "nimc", name: "NIMC", services: ["National ID", "NIN enrolment"] },
        { id: "frsc", name: "FRSC", services: ["Driver's licence", "Vehicle papers"] },
        { id: "firs", name: "FIRS", services: ["Tax registration", "TIN"] },
        { id: "nigeria-immigration", name: "Immigration", services: ["Passport", "Visa"] },
        { id: "waec-ng", name: "WAEC / NECO", services: ["Exam registration", "Results"] },
        { id: "nysc", name: "NYSC", services: ["Youth service registration"] },
    ],
    KE: [
        { id: "ecitizen", name: "eCitizen", services: ["ID", "Passport", "Business reg"] },
        { id: "ntsa", name: "NTSA", services: ["Driving licence", "Logbook"] },
        { id: "kra", name: "KRA", services: ["PIN", "Tax filing"] },
        { id: "helb", name: "HELB", services: ["Student loans"] },
    ],
    GB: [
        { id: "govuk", name: "GOV.UK", services: ["Passport", "NHS", "Benefits"] },
        { id: "dvla", name: "DVLA", services: ["Driving licence", "Vehicle tax"] },
        { id: "hmrc", name: "HMRC", services: ["Self assessment", "Tax account"] },
        { id: "ucas", name: "UCAS / Student Finance", services: ["University applications"] },
    ],
    US: [
        { id: "ssa", name: "Social Security", services: ["SSN", "Medicare"] },
        { id: "dmv", name: "DMV (state)", services: ["Driver licence", "Vehicle reg"] },
        { id: "irs", name: "IRS", services: ["Federal tax return"] },
        { id: "uscis", name: "USCIS", services: ["Immigration status"] },
    ],
    AE: [
        { id: "icp", name: "ICP / UAE PASS", services: ["Emirates ID", "Residence"] },
        { id: "rta", name: "RTA (Dubai)", services: ["Driving licence", "Salik"] },
        { id: "fta", name: "Federal Tax Authority", services: ["VAT registration"] },
    ],
    IN: [
        { id: "uidai", name: "UIDAI / Aadhaar", services: ["Aadhaar update", "e-KYC"] },
        { id: "passport-india", name: "Passport Seva", services: ["Passport application"] },
        { id: "income-tax", name: "Income Tax India", services: ["ITR filing", "PAN"] },
        { id: "cbse", name: "CBSE / state boards", services: ["Exam forms", "Results"] },
    ],
    CN: [
        { id: "psb", name: "Public Security Bureau", services: ["Residence permit", "ID"] },
        { id: "tax-cn", name: "State Taxation", services: ["Individual income tax"] },
    ],
    SG: [
        { id: "ica", name: "ICA", services: ["NRIC", "Passport", "Work pass"] },
        { id: "ltp", name: "LTA", services: ["Driving licence", "COE"] },
        { id: "iras", name: "IRAS", services: ["Tax filing"] },
    ],
    MY: [
        { id: "jpn", name: "JPN", services: ["MyKad", "Birth cert"] },
        { id: "jpj", name: "JPJ", services: ["Driving licence"] },
        { id: "lhdn", name: "LHDN", services: ["Income tax"] },
    ],
    AU: [
        { id: "services-au", name: "myGov", services: ["Medicare", "Centrelink", "ATO"] },
        { id: "ato", name: "ATO", services: ["Tax return"] },
    ],
};

/**
 * @param {string|null|undefined} countryCode
 * @returns {{ market: string, marketName: string, departments: { id: string, name: string, services: string[] }[] }}
 */
export function governmentDirectoryForMarket(countryCode) {
    const market = normalizeCountryCode(countryCode) || "ZA";
    const departments = MARKET_GOV[market] || MARKET_GOV.ZA;
    return {
        market,
        marketName: countryNameForCode(market) || market,
        departments,
    };
}

/** @param {string|null|undefined} countryCode @param {number} [max] */
export function governmentHomeBulletsForMarket(countryCode, max = 4) {
    const { departments, marketName } = governmentDirectoryForMarket(countryCode);
    const lines = [];
    for (const d of departments) {
        const svc = (d.services || [])[0];
        lines.push(svc ? `${d.name}: ${svc}` : d.name);
        if (lines.length >= max) break;
    }
    while (lines.length < max) {
        lines.push(
            lines.length === max - 1
                ? `More ${marketName} services in Sarah Tasks`
                : "Government service tasks open in Sarah Tasks"
        );
    }
    return lines.slice(0, max);
}