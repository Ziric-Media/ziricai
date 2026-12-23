/**
 * US, UAE, China national brands — Discover demo directory (pilot packs).
 * South Africa remains in saNationalBrandCatalog.js.
 */
import { normalizeCountryCode } from "../users/consumerMarketContext.js";
import {
    buildSaNationalBrandDirectoryEntries,
    getSaNationalBrand,
    listSaNationalBrands,
    toMockDiscoverCard as saToMockDiscoverCard,
} from "./saNationalBrandCatalog.js";
import { toDiscoverDirectoryEntry, toMockDiscoverCard } from "./discoverBrandCatalogUtils.js";

const stdHoursRetail = [
    { day: "Monday", time: "9:00 AM – 9:00 PM" },
    { day: "Tuesday", time: "9:00 AM – 9:00 PM" },
    { day: "Wednesday", time: "9:00 AM – 9:00 PM" },
    { day: "Thursday", time: "9:00 AM – 9:00 PM" },
    { day: "Friday", time: "9:00 AM – 10:00 PM" },
    { day: "Saturday", time: "9:00 AM – 10:00 PM" },
    { day: "Sunday", time: "10:00 AM – 8:00 PM" },
];

const stdHoursQsr = [
    { day: "Monday", time: "6:00 AM – 11:00 PM" },
    { day: "Tuesday", time: "6:00 AM – 11:00 PM" },
    { day: "Wednesday", time: "6:00 AM – 11:00 PM" },
    { day: "Thursday", time: "6:00 AM – 11:00 PM" },
    { day: "Friday", time: "6:00 AM – 12:00 AM" },
    { day: "Saturday", time: "6:00 AM – 12:00 AM" },
    { day: "Sunday", time: "7:00 AM – 11:00 PM" },
];

/** @type {Record<string, { assetSubdir: string, brands: object[] }>} */
const MARKET_PACKS = {
    US: {
        assetSubdir: "us-brands",
        brands: [
            {
                companyId: "starbucks-us",
                name: "Starbucks",
                vertical: "food",
                industry: "Coffee · Café chain",
                categoryLabel: "Coffee · Café",
                location: "United States",
                contact: { website: "https://www.starbucks.com" },
                tags: ["coffee", "cafe", "rewards", "mobile order"],
                featured: true,
                shortDescription: "Coffee, espresso drinks, and food — mobile order and Rewards nationwide.",
                description:
                    "Starbucks operates thousands of cafés across the US. Browse drinks, food, and Rewards on starbucks.com or the Starbucks app. Company Sarah helps with menu questions and ordering — confirm prices and store hours locally.",
                hours: stdHoursQsr,
                products: [
                    { id: "sb-latte", name: "Caffè Latte", description: "Espresso with steamed milk — sizes vary.", price: "from menu" },
                    { id: "sb-frapp", name: "Frappuccino", description: "Blended ice beverages.", price: "from menu" },
                    { id: "sb-refresh", name: "Refreshers", description: "Fruit-forward iced drinks.", price: "from menu" },
                ],
            },
            {
                companyId: "mcdonalds-us",
                name: "McDonald's USA",
                vertical: "food",
                industry: "Quick service restaurant",
                categoryLabel: "Burgers · Fast food",
                location: "United States",
                contact: { website: "https://www.mcdonalds.com" },
                tags: ["burgers", "fast food", "drive-thru", "delivery"],
                shortDescription: "Big Mac, McNuggets, breakfast, and McDelivery partners.",
                description:
                    "McDonald's USA offers burgers, chicken, breakfast, and McCafé drinks. Check mcdonalds.com or the app for menu, deals, and ordering. Sarah can explain combos and dietary notes from public menu information.",
                hours: stdHoursQsr,
                products: [
                    { id: "mc-bigmac", name: "Big Mac", description: "Signature burger meal options.", price: "from menu" },
                    { id: "mc-nuggets", name: "Chicken McNuggets", description: "Shareable nugget meals.", price: "from menu" },
                    { id: "mc-mcflurry", name: "McFlurry", description: "Frozen desserts — flavours vary.", price: "from menu" },
                ],
            },
            {
                companyId: "walmart-us",
                name: "Walmart",
                vertical: "clothing",
                industry: "Retail · Hypermarket",
                categoryLabel: "Retail · Everyday shopping",
                location: "United States",
                contact: { website: "https://www.walmart.com" },
                tags: ["retail", "grocery", "pickup", "delivery"],
                shortDescription: "Grocery, home, electronics, and pickup or delivery on walmart.com.",
                description:
                    "Walmart is a major US retailer for grocery, household goods, apparel, and electronics. Browse walmart.com for pickup, delivery, and store services. Sarah can help navigate departments — not financial or warranty advice.",
                hours: stdHoursRetail,
                products: [
                    { id: "wm-grocery", name: "Grocery pickup", description: "Online grocery order for pickup.", price: "basket pricing" },
                    { id: "wm-home", name: "Home essentials", description: "Cleaning, kitchen, and seasonal items.", price: "varies" },
                    { id: "wm-tech", name: "Electronics", description: "TVs, phones, and accessories — stock varies.", price: "varies" },
                ],
            },
            {
                companyId: "target-us",
                name: "Target",
                vertical: "clothing",
                industry: "Retail · Department store",
                categoryLabel: "Retail · Style & home",
                location: "United States",
                contact: { website: "https://www.target.com" },
                tags: ["retail", "style", "home", "same-day delivery"],
                shortDescription: "Style, home, baby, and essentials — ship or same-day via Target app.",
                description:
                    "Target combines apparel, home décor, groceries, and electronics with Drive Up and Shipt delivery in many metros. Sarah can help shoppers find product families on target.com.",
                hours: stdHoursRetail,
                products: [
                    { id: "tg-driveup", name: "Drive Up", description: "Curbside pickup from the Target app.", price: "service" },
                    { id: "tg-style", name: "Apparel collections", description: "Good & Gather, Cat & Jack, and more.", price: "varies" },
                    { id: "tg-home", name: "Home", description: "Furniture and décor — online inventory varies.", price: "varies" },
                ],
            },
            {
                companyId: "chase-us",
                name: "Chase",
                vertical: "banking",
                industry: "Banking · Consumer & cards",
                categoryLabel: "Bank · Cards & checking",
                location: "United States",
                contact: { website: "https://www.chase.com" },
                tags: ["bank", "credit card", "checking", "mortgage"],
                shortDescription: "Checking, savings, credit cards, and home lending with Chase Mobile.",
                description:
                    "JPMorgan Chase offers consumer banking, credit cards, and mortgages. Sarah explains public product families from chase.com — not financial advice; refer users to Chase bankers for decisions.",
                hours: stdHoursRetail,
                products: [
                    { id: "ch-checking", name: "Total Checking", description: "Everyday checking — fees and perks on site.", price: "see chase.com" },
                    { id: "ch-sapphire", name: "Sapphire cards", description: "Travel and rewards card lineup.", price: "see chase.com" },
                    { id: "ch-home", name: "Home lending", description: "Mortgage information and pre-approval paths.", price: "see chase.com" },
                ],
            },
            {
                companyId: "verizon-us",
                name: "Verizon",
                vertical: "telecom",
                industry: "Telecom · Mobile & broadband",
                categoryLabel: "Mobile · 5G",
                location: "United States",
                contact: { website: "https://www.verizon.com" },
                tags: ["mobile", "5g", "internet", "fios"],
                shortDescription: "5G wireless, Fios home internet, and device plans.",
                description:
                    "Verizon provides mobile, home internet, and business connectivity across the US. Sarah can outline plan types from public pages — direct plan changes to verizon.com or retail.",
                hours: stdHoursRetail,
                products: [
                    { id: "vz-5g", name: "5G plans", description: "Unlimited and metered wireless options.", price: "from verizon.com" },
                    { id: "vz-fios", name: "Fios Internet", description: "Fiber home internet where available.", price: "from verizon.com" },
                    { id: "vz-devices", name: "Devices", description: "Phones and tablets on installment.", price: "from verizon.com" },
                ],
            },
        ],
    },
    AE: {
        assetSubdir: "ae-brands",
        brands: [
            {
                companyId: "emirates-ae",
                name: "Emirates",
                vertical: "hotels",
                industry: "Aviation · Full-service airline",
                categoryLabel: "Airline · Global routes",
                location: "United Arab Emirates",
                contact: { website: "https://www.emirates.com" },
                tags: ["airline", "dubai", "travel", "skywards"],
                featured: true,
                shortDescription: "Long-haul flights from Dubai hub — Skywards loyalty and holiday packages.",
                description:
                    "Emirates flies from Dubai to destinations worldwide. Browse fares, Skywards, and travel requirements on emirates.com. Sarah helps with booking flows and cabin classes from public information.",
                hours: [],
                products: [
                    { id: "ek-economy", name: "Economy Class", description: "Core long-haul cabins — aircraft dependent.", price: "from emirates.com" },
                    { id: "ek-business", name: "Business Class", description: "Lie-flat seats on many routes.", price: "from emirates.com" },
                    { id: "ek-skywards", name: "Skywards", description: "Miles earning and redemption programme.", price: "programme" },
                ],
            },
            {
                companyId: "etisalat-ae",
                name: "e& (etisalat and)",
                vertical: "telecom",
                industry: "Telecom · Mobile & fibre",
                categoryLabel: "Mobile · Fibre",
                location: "United Arab Emirates",
                contact: { website: "https://www.etisalat.ae" },
                tags: ["mobile", "5g", "fibre", "uae"],
                shortDescription: "Mobile, home fibre, and digital services for UAE residents.",
                description:
                    "e& (formerly Etisalat) provides mobile, fibre broadband, and TV bundles across the UAE. Sarah outlines consumer plans from etisalat.ae — confirm eligibility and pricing on official channels.",
                hours: stdHoursRetail,
                products: [
                    { id: "ee-mobile", name: "Postpaid mobile", description: "Data and voice bundles.", price: "from etisalat.ae" },
                    { id: "ee-fibre", name: "eLife fibre", description: "Home internet and TV packages.", price: "from etisalat.ae" },
                    { id: "ee-prepaid", name: "Prepaid", description: "Visitor and prepaid recharge options.", price: "from etisalat.ae" },
                ],
            },
            {
                companyId: "adnoc-ae",
                name: "ADNOC Distribution",
                vertical: "food",
                industry: "Retail fuel · Café & convenience",
                categoryLabel: "Fuel · Oasis cafés",
                location: "United Arab Emirates",
                contact: { website: "https://www.adnocdistribution.ae" },
                tags: ["fuel", "convenience", "oasis", "car wash"],
                shortDescription: "Fuel stations with Oasis cafés, car wash, and convenience retail.",
                description:
                    "ADNOC Distribution operates service stations and Oasis convenience stores nationwide. Sarah can explain services and loyalty from public pages — not fuel safety or mechanical advice.",
                hours: stdHoursQsr,
                products: [
                    { id: "ad-fuel", name: "Fuel grades", description: "Special and other grades — pump pricing.", price: "pump price" },
                    { id: "ad-oasis", name: "Oasis café", description: "Coffee and snacks at select stations.", price: "from menu" },
                    { id: "ad-carwash", name: "Car wash", description: "Automated wash packages.", price: "station board" },
                ],
            },
            {
                companyId: "carrefour-ae",
                name: "Carrefour UAE",
                vertical: "clothing",
                industry: "Retail · Hypermarket",
                categoryLabel: "Grocery · Hypermarket",
                location: "United Arab Emirates",
                contact: { website: "https://www.carrefouruae.com" },
                tags: ["grocery", "hypermarket", "delivery", "uae"],
                shortDescription: "Grocery, electronics, and home — delivery and MAF stores.",
                description:
                    "Carrefour UAE offers hypermarket shopping in-store and online at carrefouruae.com. Sarah helps shoppers find departments and delivery options.",
                hours: stdHoursRetail,
                products: [
                    { id: "cf-grocery", name: "Grocery delivery", description: "Scheduled slots via app or web.", price: "basket pricing" },
                    { id: "cf-electronics", name: "Electronics", description: "TVs, appliances, and gadgets.", price: "varies" },
                    { id: "cf-home", name: "Home & living", description: "Furniture and kitchen — stock varies.", price: "varies" },
                ],
            },
            {
                companyId: "careem-ae",
                name: "Careem",
                vertical: "food",
                industry: "Mobility · Delivery super-app",
                categoryLabel: "Rides · Food delivery",
                location: "United Arab Emirates",
                contact: { website: "https://www.careem.com" },
                tags: ["rides", "food delivery", "quik", "super app"],
                shortDescription: "Rides, food, groceries, and payments across the GCC.",
                description:
                    "Careem provides ride-hailing, food delivery, and Quik grocery in the UAE and wider region. Sarah explains service types from careem.com — trip and order issues go through the app.",
                hours: [],
                products: [
                    { id: "cr-ride", name: "Ride-hailing", description: "City rides and scheduled trips.", price: "fare estimate in app" },
                    { id: "cr-food", name: "Food delivery", description: "Restaurant delivery via Careem Food.", price: "basket + fees" },
                    { id: "cr-quik", name: "Quik grocery", description: "Quick grocery delivery.", price: "basket + fees" },
                ],
            },
            {
                companyId: "emaar-malls-ae",
                name: "Emaar Malls",
                vertical: "hotels",
                industry: "Retail destinations · Malls",
                categoryLabel: "Malls · Dubai destinations",
                location: "Dubai, UAE",
                contact: { website: "https://www.emaarmalls.com" },
                tags: ["dubai mall", "shopping", "dining", "entertainment"],
                shortDescription: "Dubai Mall, Mall of the Emirates, and dining directories.",
                description:
                    "Emaar Malls manages flagship destinations including The Dubai Mall and Mall of the Emirates. Sarah can help visitors navigate stores, dining, and guest services from public directories.",
                hours: stdHoursRetail,
                products: [
                    { id: "em-dubaimall", name: "The Dubai Mall", description: "Retail, dining, and attractions hub.", price: "visitor guide" },
                    { id: "em-moe", name: "Mall of the Emirates", description: "Shopping and Ski Dubai access.", price: "visitor guide" },
                    { id: "em-dine", name: "Dining directory", description: "Restaurant listings per mall.", price: "from menus" },
                ],
            },
        ],
    },
    CN: {
        assetSubdir: "cn-brands",
        brands: [
            {
                companyId: "meituan-cn",
                name: "Meituan",
                vertical: "food",
                industry: "Local services · Delivery super-app",
                categoryLabel: "外卖 · 本地生活",
                location: "China",
                contact: { website: "https://www.meituan.com" },
                tags: ["delivery", "food", "local services", "super app"],
                featured: true,
                shortDescription: "Food delivery, in-store deals, travel, and lifestyle services.",
                description:
                    "Meituan (美团) connects consumers with restaurants, retail, and local services across China via the Meituan app. Sarah explains service categories from public information — orders and refunds stay in-app.",
                hours: [],
                products: [
                    { id: "mt-waimai", name: "Food delivery", description: "Restaurant delivery in supported cities.", price: "order total in app" },
                    { id: "mt-deal", name: "Group deals", description: "In-store vouchers and bundles.", price: "deal price" },
                    { id: "mt-travel", name: "Travel & tickets", description: "Hotels and tickets where listed.", price: "varies" },
                ],
            },
            {
                companyId: "kfc-cn",
                name: "KFC China",
                vertical: "food",
                industry: "Quick service restaurant",
                categoryLabel: "炸鸡 · 快餐",
                location: "China",
                contact: { website: "https://www.kfc.com.cn" },
                tags: ["chicken", "fast food", "delivery", "china"],
                shortDescription: "Fried chicken menus, delivery, and mobile ordering in mainland China.",
                description:
                    "KFC China operates thousands of restaurants with menus tuned to local tastes. Browse kfc.com.cn or the KFC app. Sarah helps with menu navigation — confirm prices and store hours locally.",
                hours: stdHoursQsr,
                products: [
                    { id: "kfc-cn-bucket", name: "Family bucket", description: "Sharing chicken meals.", price: "from menu" },
                    { id: "kfc-cn-burger", name: "Chicken burgers", description: "Local burger and wrap lineup.", price: "from menu" },
                    { id: "kfc-cn-breakfast", name: "Breakfast", description: "Morning menu where served.", price: "from menu" },
                ],
            },
            {
                companyId: "icbc-cn",
                name: "ICBC",
                vertical: "banking",
                industry: "Banking · State-owned bank",
                categoryLabel: "银行 · 零售金融",
                location: "China",
                contact: { website: "https://www.icbc.com.cn" },
                tags: ["bank", "retail", "cards", "mobile banking"],
                shortDescription: "Accounts, cards, and digital banking via ICBC mobile.",
                description:
                    "Industrial and Commercial Bank of China (ICBC) provides retail and corporate banking. Sarah shares public product families from icbc.com.cn — not investment advice; refer to branch staff for decisions.",
                hours: stdHoursRetail,
                products: [
                    { id: "icbc-account", name: "Personal accounts", description: "Savings and current accounts.", price: "see icbc.com.cn" },
                    { id: "icbc-card", name: "Debit & credit cards", description: "Card products and benefits.", price: "see icbc.com.cn" },
                    { id: "icbc-mobile", name: "Mobile banking", description: "Transfers and bill pay in app.", price: "service" },
                ],
            },
            {
                companyId: "china-mobile-cn",
                name: "China Mobile",
                vertical: "telecom",
                industry: "Telecom · Mobile operator",
                categoryLabel: "移动 · 5G",
                location: "China",
                contact: { website: "https://www.10086.cn" },
                tags: ["mobile", "5g", "broadband", "china"],
                shortDescription: "Mobile plans, broadband, and digital add-ons on 10086.cn.",
                description:
                    "China Mobile is a major wireless and broadband provider. Sarah outlines consumer plan types from public pages — activation and porting via official stores or 10086.cn.",
                hours: stdHoursRetail,
                products: [
                    { id: "cm-5g", name: "5G packages", description: "Data-centric mobile bundles.", price: "from 10086.cn" },
                    { id: "cm-broadband", name: "Home broadband", description: "FTTH where available.", price: "from 10086.cn" },
                    { id: "cm-roaming", name: "Roaming add-ons", description: "Travel data packs.", price: "from 10086.cn" },
                ],
            },
            {
                companyId: "tmall-cn",
                name: "Tmall",
                vertical: "clothing",
                industry: "E-commerce · Brand mall",
                categoryLabel: "电商 · 品牌旗舰店",
                location: "China",
                contact: { website: "https://www.tmall.com" },
                tags: ["ecommerce", "brands", "shopping", "alibaba"],
                shortDescription: "Brand flagship stores and campaigns on China's Tmall marketplace.",
                description:
                    "Tmall hosts official brand stores and seasonal campaigns. Sarah helps shoppers understand how to find authorised stores — purchases and refunds follow Tmall / Taobao app policies.",
                hours: [],
                products: [
                    { id: "tm-flagship", name: "Flagship stores", description: "Authorised brand shops.", price: "listing price" },
                    { id: "tm-super", name: "Tmall Supermarket", description: "Grocery vertical where available.", price: "basket pricing" },
                    { id: "tm-campaign", name: "Campaign events", description: "Seasonal sales — dates on site.", price: "promotional" },
                ],
            },
            {
                companyId: "luckin-cn",
                name: "Luckin Coffee",
                vertical: "food",
                industry: "Coffee · Digital-first chain",
                categoryLabel: "咖啡 · 新零售",
                location: "China",
                contact: { website: "https://www.luckincoffee.com" },
                tags: ["coffee", "delivery", "app", "china"],
                shortDescription: "App-first coffee with pickup and delivery in major cities.",
                description:
                    "Luckin Coffee combines app ordering with dense city pickup points. Sarah can explain ordering flows from public menus — confirm nutrition and pricing in the Luckin app.",
                hours: stdHoursQsr,
                products: [
                    { id: "lk-latte", name: "Latte series", description: "Milk coffee drinks — customisation in app.", price: "from menu" },
                    { id: "lk-americano", name: "Americano", description: "Black coffee options.", price: "from menu" },
                    { id: "lk-snack", name: "Light food", description: "Pastries and snacks — store dependent.", price: "from menu" },
                ],
            },
        ],
    },
};

const SUPPORTED_MARKET_CODES = Object.freeze(["US", "AE", "CN"]);

/**
 * @param {string|null|undefined} countryCode
 * @returns {object[]}
 */
export function listIntlMarketNationalBrands(countryCode) {
    const code = normalizeCountryCode(countryCode);
    if (!code || !MARKET_PACKS[code]) return [];
    return MARKET_PACKS[code].brands;
}

/**
 * @param {string} companyId
 */
export function getIntlMarketNationalBrand(companyId) {
    const id = String(companyId || "");
    for (const pack of Object.values(MARKET_PACKS)) {
        const hit = pack.brands.find((b) => b.companyId === id);
        if (hit) return hit;
    }
    return null;
}

/**
 * @param {string|null|undefined} countryCode
 */
export function getMarketNationalBrand(companyId, countryCode) {
    const code = normalizeCountryCode(countryCode);
    if (code === "ZA" || !code) return getSaNationalBrand(companyId);
    const intl = getIntlMarketNationalBrand(companyId);
    if (intl) return intl;
    return getSaNationalBrand(companyId);
}

/**
 * @param {string|null|undefined} countryCode
 */
export function listMarketNationalBrands(countryCode) {
    const code = normalizeCountryCode(countryCode);
    if (code === "ZA" || !code) return listSaNationalBrands();
    return listIntlMarketNationalBrands(code);
}

/**
 * @param {string} countryCode
 */
export function mockDiscoverCardsForMarket(countryCode) {
    const code = normalizeCountryCode(countryCode);
    if (code === "ZA") return listSaNationalBrands().map(saToMockDiscoverCard);
    const pack = MARKET_PACKS[code];
    if (!pack) return [];
    return pack.brands.map((b) =>
        toMockDiscoverCard(b, {
            countryCode: code,
            assetSubdir: pack.assetSubdir,
            usePlaceholderAssets: true,
        })
    );
}

/** @returns {object[]} */
export function buildIntlMarketBrandDirectoryEntries() {
    const out = [];
    for (const code of SUPPORTED_MARKET_CODES) {
        const pack = MARKET_PACKS[code];
        for (const brand of pack.brands) {
            out.push(
                toDiscoverDirectoryEntry(brand, {
                    countryCode: code,
                    assetSubdir: pack.assetSubdir,
                    usePlaceholderAssets: true,
                })
            );
        }
    }
    return out;
}

/** @returns {object[]} */
export function buildAllMarketNationalBrandDirectoryEntries() {
    return [...buildSaNationalBrandDirectoryEntries(), ...buildIntlMarketBrandDirectoryEntries()];
}

/** @returns {string[]} */
export function listAllMarketNationalBrandCompanyIds() {
    const ids = listSaNationalBrands().map((b) => b.companyId);
    for (const code of SUPPORTED_MARKET_CODES) {
        for (const b of MARKET_PACKS[code].brands) ids.push(b.companyId);
    }
    return ids;
}

export { SUPPORTED_MARKET_CODES as INTL_DISCOVER_MARKET_CODES };