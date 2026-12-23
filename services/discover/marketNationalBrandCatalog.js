/**
 * International national brands — Discover demo directory (pilot packs).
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
import { discoverBrandAssetsReady, discoverBrandLogoReady } from "./discoverBrandAssetPaths.js";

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
                faviconDomain: "emaar.com",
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
                faviconDomain: "kfc.com",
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
    IN: {
        assetSubdir: "in-brands",
        brands: [
            {
                companyId: "jio-in",
                name: "Jio",
                vertical: "telecom",
                industry: "Telecom · Digital services",
                categoryLabel: "Mobile · Fibre",
                location: "India",
                contact: { website: "https://www.jio.com" },
                tags: ["mobile", "5g", "fibre", "jio apps"],
                featured: true,
                shortDescription: "4G/5G plans, JioFiber, and Jio apps across India.",
                description:
                    "Reliance Jio provides mobile, home broadband, and digital services nationwide. Sarah outlines plan families from jio.com — recharge and porting via MyJio.",
                hours: stdHoursRetail,
                products: [
                    { id: "ji-prepaid", name: "Prepaid plans", description: "Data and voice recharges.", price: "from jio.com" },
                    { id: "ji-fiber", name: "JioFiber", description: "Home broadband where available.", price: "from jio.com" },
                    { id: "ji-postpaid", name: "Postpaid", description: "Family and individual postpaid.", price: "from jio.com" },
                ],
            },
            {
                companyId: "hdfc-in",
                name: "HDFC Bank",
                vertical: "banking",
                industry: "Banking · Retail",
                categoryLabel: "Bank · Cards & loans",
                location: "India",
                contact: { website: "https://www.hdfcbank.com" },
                tags: ["bank", "credit card", "home loan", "netbanking"],
                shortDescription: "Accounts, cards, loans, and NetBanking with HDFC.",
                description:
                    "HDFC Bank offers retail banking, cards, and loans. Sarah explains public product categories from hdfcbank.com — not financial advice; branch and app for applications.",
                hours: stdHoursRetail,
                products: [
                    { id: "hd-savings", name: "Savings accounts", description: "Everyday banking accounts.", price: "see hdfcbank.com" },
                    { id: "hd-cards", name: "Credit cards", description: "Rewards and travel cards.", price: "see hdfcbank.com" },
                    { id: "hd-loan", name: "Home loans", description: "Mortgage information and EMI tools.", price: "see hdfcbank.com" },
                ],
            },
            {
                companyId: "swiggy-in",
                name: "Swiggy",
                vertical: "food",
                industry: "Food delivery · Quick commerce",
                categoryLabel: "Food delivery · Instamart",
                location: "India",
                contact: { website: "https://www.swiggy.com" },
                tags: ["food delivery", "instamart", "dineout"],
                shortDescription: "Restaurant delivery, Instamart groceries, and Dineout.",
                description:
                    "Swiggy connects diners with restaurants and grocery via Instamart in supported cities. Orders and refunds stay in the Swiggy app.",
                hours: [],
                products: [
                    { id: "sw-food", name: "Food delivery", description: "Restaurant orders to doorstep.", price: "basket + fees" },
                    { id: "sw-instamart", name: "Instamart", description: "Quick grocery delivery.", price: "basket + fees" },
                    { id: "sw-dineout", name: "Dineout", description: "Table bookings and offers.", price: "offer dependent" },
                ],
            },
            {
                companyId: "dmart-in",
                name: "DMart",
                vertical: "clothing",
                industry: "Retail · Value hypermarket",
                categoryLabel: "Hypermarket · Essentials",
                location: "India",
                contact: { website: "https://www.dmartindia.com" },
                tags: ["retail", "grocery", "value", "hypermarket"],
                shortDescription: "Value-focused grocery and household shopping at DMart stores.",
                description:
                    "DMart (Avenue Supermarts) offers everyday groceries and home essentials at competitive prices. Sarah helps shoppers understand store formats — check local store hours.",
                hours: stdHoursRetail,
                products: [
                    { id: "dm-grocery", name: "Groceries", description: "Staples and fresh categories in-store.", price: "store pricing" },
                    { id: "dm-home", name: "Home & kitchen", description: "Cookware and cleaning.", price: "varies" },
                    { id: "dm-apparel", name: "Apparel", description: "Basic clothing lines where stocked.", price: "varies" },
                ],
            },
            {
                companyId: "airtel-in",
                name: "Airtel",
                vertical: "telecom",
                industry: "Telecom · Mobile & broadband",
                categoryLabel: "Mobile · Xstream",
                location: "India",
                contact: { website: "https://www.airtel.in" },
                tags: ["mobile", "postpaid", "fiber", "dth"],
                shortDescription: "Postpaid, prepaid, Airtel Fiber, and entertainment bundles.",
                description:
                    "Bharti Airtel provides wireless and home broadband across India. Plan details on airtel.in and the Thanks app.",
                hours: stdHoursRetail,
                products: [
                    { id: "at-prepaid", name: "Prepaid recharge", description: "Data and validity packs.", price: "from airtel.in" },
                    { id: "at-fiber", name: "Airtel Fiber", description: "Home broadband plans.", price: "from airtel.in" },
                    { id: "at-postpaid", name: "Postpaid family", description: "Shared data postpaid options.", price: "from airtel.in" },
                ],
            },
            {
                companyId: "dominos-in",
                name: "Domino's India",
                vertical: "food",
                industry: "Quick service pizza",
                categoryLabel: "Pizza · Delivery",
                location: "India",
                contact: { website: "https://www.dominos.co.in" },
                tags: ["pizza", "delivery", "fast food"],
                shortDescription: "Pizza delivery and takeaway — order on dominos.co.in or app.",
                description:
                    "Domino's India offers pizzas, sides, and combos with delivery tracking. Sarah helps with menu navigation — confirm deals on the official app.",
                hours: stdHoursQsr,
                products: [
                    { id: "do-farmhouse", name: "Farmhouse pizza", description: "Vegetable loaded pizzas.", price: "from menu" },
                    { id: "do-combo", name: "Meal combos", description: "Pizza, sides, and beverage combos.", price: "from menu" },
                    { id: "do-side", name: "Sides", description: "Garlic bread, pasta, and dips.", price: "from menu" },
                ],
            },
        ],
    },
    NG: {
        assetSubdir: "ng-brands",
        brands: [
            {
                companyId: "gtbank-ng",
                name: "GTBank",
                vertical: "banking",
                industry: "Banking · Retail",
                categoryLabel: "Bank · Digital",
                location: "Nigeria",
                contact: { website: "https://www.gtbank.com" },
                tags: ["bank", "internet banking", "cards", "nigeria"],
                featured: true,
                shortDescription: "Retail banking, cards, and GTWorld mobile.",
                description:
                    "Guaranty Trust Bank serves retail and SME customers across Nigeria. Sarah shares public product information from gtbank.com — not financial advice.",
                hours: stdHoursRetail,
                products: [
                    { id: "gt-savings", name: "Savings accounts", description: "Individual and domiciliary options.", price: "see gtbank.com" },
                    { id: "gt-cards", name: "Debit & credit cards", description: "Naira and forex cards where offered.", price: "see gtbank.com" },
                    { id: "gt-loans", name: "QuickCredit", description: "Salary advance style products — terms on site.", price: "see gtbank.com" },
                ],
            },
            {
                companyId: "mtn-ng",
                name: "MTN Nigeria",
                vertical: "telecom",
                industry: "Telecom · Mobile",
                categoryLabel: "Mobile · MoMo",
                location: "Nigeria",
                contact: { website: "https://www.mtn.ng" },
                tags: ["mobile", "data", "momo", "nigeria"],
                shortDescription: "Data bundles, voice, and MoMo mobile money.",
                description:
                    "MTN Nigeria provides prepaid and postpaid services plus MoMo. Recharge via app, USSD, or retail partners.",
                hours: stdHoursRetail,
                products: [
                    { id: "mn-data", name: "Data bundles", description: "Daily, weekly, and monthly data.", price: "from mtn.ng" },
                    { id: "mn-momo", name: "MoMo", description: "Transfers, bills, and agents.", price: "fee schedule" },
                    { id: "mn-fibre", name: "Home fibre", description: "Broadband in select cities.", price: "from mtn.ng" },
                ],
            },
            {
                companyId: "shoprite-ng",
                name: "Shoprite Nigeria",
                vertical: "clothing",
                industry: "Retail · Supermarket",
                categoryLabel: "Supermarket · Groceries",
                location: "Nigeria",
                contact: { website: "https://www.shoprite.com.ng" },
                tags: ["grocery", "supermarket", "retail"],
                shortDescription: "Supermarket groceries and household essentials.",
                description:
                    "Shoprite operates supermarkets across Nigeria with promotions on shoprite.com.ng. Sarah helps with store services and product aisles.",
                hours: stdHoursRetail,
                products: [
                    { id: "sr-grocery", name: "Groceries", description: "Fresh, frozen, and pantry.", price: "shelf pricing" },
                    { id: "sr-promo", name: "Weekly specials", description: "Promotional flyers online.", price: "promotional" },
                    { id: "sr-household", name: "Household", description: "Cleaning and personal care.", price: "varies" },
                ],
            },
            {
                companyId: "jumia-ng",
                name: "Jumia Nigeria",
                vertical: "clothing",
                industry: "E-commerce · Marketplace",
                categoryLabel: "Online shopping",
                location: "Nigeria",
                contact: { website: "https://www.jumia.com.ng" },
                tags: ["ecommerce", "marketplace", "delivery"],
                shortDescription: "Marketplace for electronics, fashion, and home — JumiaPay.",
                description:
                    "Jumia is a major Nigerian e-commerce marketplace. Purchases and returns follow Jumia policies in-app or on web.",
                hours: [],
                products: [
                    { id: "ju-phones", name: "Phones & tablets", description: "Official seller listings.", price: "listing price" },
                    { id: "ju-fashion", name: "Fashion", description: "Apparel and footwear.", price: "listing price" },
                    { id: "ju-appliances", name: "Appliances", description: "Home appliances — delivery zones vary.", price: "listing price" },
                ],
            },
            {
                companyId: "chicken-republic-ng",
                faviconDomain: "shoprite.co.za",
                name: "Chicken Republic",
                vertical: "food",
                industry: "Quick service restaurant",
                categoryLabel: "Chicken · Fast food",
                location: "Nigeria",
                contact: { website: "https://www.chickenrepublic.com" },
                tags: ["chicken", "fast food", "nigeria"],
                shortDescription: "Fried chicken, rice dishes, and combo meals.",
                description:
                    "Chicken Republic serves QSR meals across Nigeria. Menu and ordering on official channels — Sarah helps with meal choices.",
                hours: stdHoursQsr,
                products: [
                    { id: "cr-meal", name: "Chicken & rice meals", description: "Combo plates and sides.", price: "from menu" },
                    { id: "cr-burger", name: "Burgers & wraps", description: "Chicken sandwiches.", price: "from menu" },
                    { id: "cr-drinks", name: "Drinks", description: "Soft drinks and juices.", price: "from menu" },
                ],
            },
            {
                companyId: "access-bank-ng",
                name: "Access Bank",
                vertical: "banking",
                industry: "Banking · Retail",
                categoryLabel: "Bank · AccessMore",
                location: "Nigeria",
                contact: { website: "https://www.accessbankplc.com" },
                tags: ["bank", "access more", "cards", "loans"],
                shortDescription: "Retail banking with AccessMore app and branch network.",
                description:
                    "Access Bank provides accounts, cards, and digital banking for Nigerian customers. Sarah outlines public products — refer to bankers for advice.",
                hours: stdHoursRetail,
                products: [
                    { id: "ac-current", name: "Current accounts", description: "Individual and salary accounts.", price: "see accessbankplc.com" },
                    { id: "ac-diamond", name: "Diamond Xtreme", description: "Premium banking tier info.", price: "see accessbankplc.com" },
                    { id: "ac-loans", name: "Personal loans", description: "Eligibility on official site.", price: "see accessbankplc.com" },
                ],
            },
        ],
    },
    KE: {
        assetSubdir: "ke-brands",
        brands: [
            {
                companyId: "safaricom-ke",
                name: "Safaricom",
                vertical: "telecom",
                industry: "Telecom · M-PESA",
                categoryLabel: "Mobile · M-PESA",
                location: "Kenya",
                contact: { website: "https://www.safaricom.co.ke" },
                tags: ["mpesa", "mobile", "fibre", "kenya"],
                featured: true,
                shortDescription: "M-PESA, data bundles, and Safaricom Home Fibre.",
                description:
                    "Safaricom is Kenya's leading mobile operator with M-PESA mobile money. Sarah explains services from safaricom.co.ke — transactions via M-PESA menu or app.",
                hours: stdHoursRetail,
                products: [
                    { id: "sf-mpesa", name: "M-PESA", description: "Send money, pay bills, and lipa na M-PESA.", price: "tariff schedule" },
                    { id: "sf-data", name: "Data bundles", description: "Daily and monthly data plans.", price: "from safaricom.co.ke" },
                    { id: "sf-fibre", name: "Home Fibre", description: "FTTH where coverage allows.", price: "from safaricom.co.ke" },
                ],
            },
            {
                companyId: "equity-ke",
                faviconDomain: "equitygroupholdings.com",
                name: "Equity Bank",
                vertical: "banking",
                industry: "Banking · Retail",
                categoryLabel: "Bank · Eazzy banking",
                location: "Kenya",
                contact: { website: "https://equitybank.co.ke" },
                tags: ["bank", "eazzy", "loans", "kenya"],
                shortDescription: "Accounts, Eazzy mobile banking, and loans.",
                description:
                    "Equity Bank Kenya offers retail banking and digital channels via Equity mobile. Not financial advice — complex needs to branch staff.",
                hours: stdHoursRetail,
                products: [
                    { id: "eq-account", name: "Bank accounts", description: "Savings and current accounts.", price: "see equitybank.co.ke" },
                    { id: "eq-eazzy", name: "Eazzy app", description: "Transfers and bill pay.", price: "service" },
                    { id: "eq-loan", name: "Loans", description: "Personal and SME loan info.", price: "see equitybank.co.ke" },
                ],
            },
            {
                companyId: "naivas-ke",
                faviconDomain: "naivas.online",
                name: "Naivas",
                vertical: "clothing",
                industry: "Retail · Supermarket",
                categoryLabel: "Supermarket · Groceries",
                location: "Kenya",
                contact: { website: "https://www.naivas.co.ke" },
                tags: ["supermarket", "grocery", "delivery", "kenya"],
                shortDescription: "Supermarket chain with in-store and online grocery.",
                description:
                    "Naivas operates supermarkets across Kenya with delivery options in select areas. Sarah helps with departments and promotions from public info.",
                hours: stdHoursRetail,
                products: [
                    { id: "nv-grocery", name: "Groceries", description: "Fresh produce and pantry.", price: "shelf pricing" },
                    { id: "nv-delivery", name: "Online shopping", description: "Scheduled delivery where available.", price: "basket pricing" },
                    { id: "nv-promo", name: "Promotions", description: "Weekly deals in flyers.", price: "promotional" },
                ],
            },
            {
                companyId: "java-house-ke",
                name: "Java House",
                vertical: "food",
                industry: "Coffee · Restaurant",
                categoryLabel: "Coffee · Casual dining",
                location: "Kenya",
                contact: { website: "https://javahouseafrica.com" },
                tags: ["coffee", "restaurant", "breakfast", "kenya"],
                shortDescription: "Coffee, breakfast, and all-day dining across East Africa.",
                description:
                    "Java House serves coffee and meals with a strong Kenya presence. Menus on javahouseafrica.com — Sarah helps with dietary questions from published menus.",
                hours: stdHoursQsr,
                products: [
                    { id: "jh-latte", name: "Coffee", description: "Espresso-based drinks.", price: "from menu" },
                    { id: "jh-breakfast", name: "Breakfast", description: "Eggs, pancakes, and plates.", price: "from menu" },
                    { id: "jh-burger", name: "Burgers & grills", description: "Lunch and dinner favourites.", price: "from menu" },
                ],
            },
            {
                companyId: "kenya-airways-ke",
                name: "Kenya Airways",
                vertical: "hotels",
                industry: "Aviation · Flag carrier",
                categoryLabel: "Airline · SkyTeam",
                location: "Kenya",
                contact: { website: "https://www.kenya-airways.com" },
                tags: ["airline", "nairobi", "travel", "asante rewards"],
                shortDescription: "Regional and long-haul flights from Nairobi hub.",
                description:
                    "Kenya Airways connects Kenya to Africa and global destinations. Booking and Asante Rewards on kenya-airways.com.",
                hours: [],
                products: [
                    { id: "kq-economy", name: "Economy", description: "Standard cabin fares.", price: "from kenya-airways.com" },
                    { id: "kq-business", name: "Business", description: "Business class on supported routes.", price: "from kenya-airways.com" },
                    { id: "kq-asante", name: "Asante Rewards", description: "Loyalty programme.", price: "programme" },
                ],
            },
            {
                companyId: "kcb-ke",
                name: "KCB Bank",
                vertical: "banking",
                industry: "Banking · Retail",
                categoryLabel: "Bank · KCB mobile",
                location: "Kenya",
                contact: { website: "https://ke.kcbgroup.com" },
                tags: ["bank", "kcb mobi", "loans", "kenya"],
                shortDescription: "Retail banking and KCB mobile app services.",
                description:
                    "Kenya Commercial Bank provides accounts, cards, and mobile banking. Sarah shares public product summaries from ke.kcbgroup.com.",
                hours: stdHoursRetail,
                products: [
                    { id: "kc-account", name: "Accounts", description: "Savings and current accounts.", price: "see kcbgroup.com" },
                    { id: "kc-mobi", name: "KCB Mobi", description: "Mobile banking transactions.", price: "service" },
                    { id: "kc-loan", name: "Loans", description: "Personal and asset finance info.", price: "see kcbgroup.com" },
                ],
            },
        ],
    },
    GB: {
        assetSubdir: "gb-brands",
        brands: [
            {
                companyId: "tesco-gb",
                name: "Tesco",
                vertical: "clothing",
                industry: "Retail · Supermarket",
                categoryLabel: "Grocery · Clubcard",
                location: "United Kingdom",
                contact: { website: "https://www.tesco.com" },
                tags: ["grocery", "clubcard", "delivery", "uk"],
                featured: true,
                shortDescription: "Groceries, Clubcard prices, and home delivery slots.",
                description:
                    "Tesco is a leading UK supermarket with stores and online delivery. Sarah helps with Clubcard and delivery options from tesco.com.",
                hours: stdHoursRetail,
                products: [
                    { id: "te-grocery", name: "Grocery delivery", description: "Bookable delivery slots.", price: "basket pricing" },
                    { id: "te-clubcard", name: "Clubcard Prices", description: "Member promotional pricing.", price: "promotional" },
                    { id: "te-f-f", name: "F&F clothing", description: "Apparel range in larger stores.", price: "varies" },
                ],
            },
            {
                companyId: "barclays-gb",
                name: "Barclays",
                vertical: "banking",
                industry: "Banking · UK retail",
                categoryLabel: "Bank · Everyday banking",
                location: "United Kingdom",
                contact: { website: "https://www.barclays.co.uk" },
                tags: ["bank", "mortgage", "credit card", "uk"],
                shortDescription: "Current accounts, cards, mortgages, and Barclays app.",
                description:
                    "Barclays provides UK retail banking and wealth services. Sarah explains public product families — not regulated advice; refer to Barclays for decisions.",
                hours: stdHoursRetail,
                products: [
                    { id: "ba-current", name: "Bank accounts", description: "Current and savings accounts.", price: "see barclays.co.uk" },
                    { id: "ba-card", name: "Credit cards", description: "Rewards and balance transfer cards.", price: "see barclays.co.uk" },
                    { id: "ba-mortgage", name: "Mortgages", description: "Home purchase and remortgage info.", price: "see barclays.co.uk" },
                ],
            },
            {
                companyId: "ee-gb",
                name: "EE",
                vertical: "telecom",
                industry: "Telecom · Mobile & broadband",
                categoryLabel: "Mobile · 5G UK",
                location: "United Kingdom",
                contact: { website: "https://ee.co.uk" },
                tags: ["mobile", "5g", "broadband", "uk"],
                shortDescription: "Mobile plans, EE Broadband, and Smart Benefits.",
                description:
                    "EE offers mobile and home broadband in the UK. Plan details on ee.co.uk and the My EE app.",
                hours: stdHoursRetail,
                products: [
                    { id: "ee-sim", name: "Pay monthly", description: "Phone and SIM plans.", price: "from ee.co.uk" },
                    { id: "ee-bb", name: "EE Broadband", description: "Home fibre and ADSL options.", price: "from ee.co.uk" },
                    { id: "ee-payg", name: "Pay as you go", description: "Top-ups and packs.", price: "from ee.co.uk" },
                ],
            },
            {
                companyId: "greggs-gb",
                name: "Greggs",
                vertical: "food",
                industry: "Bakery · On-the-go food",
                categoryLabel: "Bakery · Meal deals",
                location: "United Kingdom",
                contact: { website: "https://www.greggs.co.uk" },
                tags: ["bakery", "pasties", "breakfast", "uk"],
                shortDescription: "Sausage rolls, bakes, coffee, and meal deals nationwide.",
                description:
                    "Greggs is a UK bakery chain for savoury bakes, sandwiches, and coffee. Menus on greggs.co.uk — Sarah helps with allergens from published info.",
                hours: stdHoursQsr,
                products: [
                    { id: "gr-sausage", name: "Sausage roll", description: "Signature savoury bake.", price: "from menu" },
                    { id: "gr-steak", name: "Steak bake", description: "Popular filled pastry.", price: "from menu" },
                    { id: "gr-deal", name: "Meal deals", description: "Drink + snack combos.", price: "from menu" },
                ],
            },
            {
                companyId: "costa-gb",
                name: "Costa Coffee",
                vertical: "food",
                industry: "Coffee · Café chain",
                categoryLabel: "Coffee · UK",
                location: "United Kingdom",
                contact: { website: "https://www.costa.co.uk" },
                tags: ["coffee", "cafe", "club", "uk"],
                shortDescription: "Coffee shops and Costa Express — Costa Club rewards.",
                description:
                    "Costa Coffee operates UK cafés and Express machines. Order ahead and Club rewards in the Costa app.",
                hours: stdHoursQsr,
                products: [
                    { id: "co-flat", name: "Flat white", description: "Espresso with microfoam.", price: "from menu" },
                    { id: "co-food", name: "Food", description: "Pastries and lunch options.", price: "from menu" },
                    { id: "co-club", name: "Costa Club", description: "Points on purchases.", price: "programme" },
                ],
            },
            {
                companyId: "boots-gb",
                name: "Boots",
                vertical: "clothing",
                industry: "Health & beauty · Pharmacy",
                categoryLabel: "Pharmacy · Beauty",
                location: "United Kingdom",
                contact: { website: "https://www.boots.com" },
                tags: ["pharmacy", "beauty", "health", "advantage card"],
                shortDescription: "Pharmacy services, beauty, and Advantage Card offers.",
                description:
                    "Boots provides pharmacy, health, and beauty retail across the UK. Sarah can explain service types — medical questions to qualified pharmacists.",
                hours: stdHoursRetail,
                products: [
                    { id: "bt-pharmacy", name: "Pharmacy services", description: "Prescriptions and health checks where offered.", price: "NHS/service fees" },
                    { id: "bt-beauty", name: "Beauty", description: "Cosmetics and skincare.", price: "varies" },
                    { id: "bt-advantage", name: "Advantage Card", description: "Member pricing and points.", price: "programme" },
                ],
            },
        ],
    },
    SG: {
        assetSubdir: "sg-brands",
        brands: [
            {
                companyId: "dbs-sg",
                name: "DBS Bank",
                vertical: "banking",
                industry: "Banking · Southeast Asia",
                categoryLabel: "Bank · digibank",
                location: "Singapore",
                contact: { website: "https://www.dbs.com.sg" },
                tags: ["bank", "digibank", "cards", "singapore"],
                featured: true,
                shortDescription: "Accounts, cards, and digibank mobile banking.",
                description:
                    "DBS serves retail and SME customers in Singapore with digibank digital services. Sarah shares public product info — not financial advice.",
                hours: stdHoursRetail,
                products: [
                    { id: "db-multi", name: "Multi-currency accounts", description: "SGD and foreign currency options.", price: "see dbs.com.sg" },
                    { id: "db-cards", name: "Credit cards", description: "Rewards and cashback cards.", price: "see dbs.com.sg" },
                    { id: "db-loan", name: "Home loans", description: "Property financing information.", price: "see dbs.com.sg" },
                ],
            },
            {
                companyId: "singtel-sg",
                name: "Singtel",
                vertical: "telecom",
                industry: "Telecom · Mobile & broadband",
                categoryLabel: "Mobile · Fibre",
                location: "Singapore",
                contact: { website: "https://www.singtel.com" },
                tags: ["mobile", "fibre", "5g", "singapore"],
                shortDescription: "Mobile plans, Singtel Fibre, and add-on entertainment.",
                description:
                    "Singtel provides postpaid, prepaid, and home fibre in Singapore. Plan details on singtel.com and the My Singtel app.",
                hours: stdHoursRetail,
                products: [
                    { id: "st-sim", name: "SIM-only plans", description: "Data and talk bundles.", price: "from singtel.com" },
                    { id: "st-fibre", name: "Singtel Fibre", description: "Home broadband speeds.", price: "from singtel.com" },
                    { id: "st-roaming", name: "Roam packages", description: "Travel data add-ons.", price: "from singtel.com" },
                ],
            },
            {
                companyId: "fairprice-sg",
                name: "FairPrice",
                vertical: "clothing",
                industry: "Retail · Supermarket",
                categoryLabel: "Grocery · NTUC FairPrice",
                location: "Singapore",
                contact: { website: "https://www.fairprice.com.sg" },
                tags: ["grocery", "supermarket", "delivery", "linkpoints"],
                shortDescription: "Supermarkets, online grocery, and Link rewards.",
                description:
                    "NTUC FairPrice operates supermarkets and fairprice.com.sg delivery. Sarah helps with departments and Link rewards from public info.",
                hours: stdHoursRetail,
                products: [
                    { id: "fp-grocery", name: "Groceries", description: "Fresh and pantry online or in-store.", price: "basket pricing" },
                    { id: "fp-link", name: "Link rewards", description: "Points on qualifying spends.", price: "programme" },
                    { id: "fp-same", name: "Same-day delivery", description: "Slots where service available.", price: "fees + basket" },
                ],
            },
            {
                companyId: "grab-sg",
                name: "Grab Singapore",
                vertical: "food",
                industry: "Super-app · Mobility & delivery",
                categoryLabel: "Rides · Food · Pay",
                location: "Singapore",
                contact: { website: "https://www.grab.com/sg" },
                tags: ["grab", "food delivery", "rides", "grabpay"],
                shortDescription: "Rides, GrabFood, Mart, and GrabPay in Singapore.",
                description:
                    "Grab's Singapore app covers transport, food delivery, and payments. Orders and support stay in-app.",
                hours: [],
                products: [
                    { id: "gr-ride", name: "Grab rides", description: "Cars and other ride options.", price: "fare in app" },
                    { id: "gr-food", name: "GrabFood", description: "Restaurant delivery.", price: "basket + fees" },
                    { id: "gr-pay", name: "GrabPay", description: "Wallet and PayLater where offered.", price: "fee schedule" },
                ],
            },
            {
                companyId: "changi-sg",
                name: "Changi Airport Group",
                vertical: "hotels",
                industry: "Aviation · Airport retail",
                categoryLabel: "Changi · Travel retail",
                location: "Singapore",
                contact: { website: "https://www.changiairport.com" },
                tags: ["airport", "travel", "jewel", "duty free"],
                shortDescription: "Changi Airport services, Jewel attractions, and shopping.",
                description:
                    "Changi Airport Group operates Singapore Changi with retail, dining, and Jewel experiences. Sarah helps travellers with public guides — not immigration advice.",
                hours: [],
                products: [
                    { id: "ca-jewel", name: "Jewel Changi", description: "Attractions, dining, and shopping.", price: "attraction fees vary" },
                    { id: "ca-shop", name: "Shopping", description: "Terminal retail directory.", price: "varies" },
                    { id: "ca-lounge", name: "Lounge access", description: "Paid and membership lounges.", price: "from changiairport.com" },
                ],
            },
            {
                companyId: "kfc-sg",
                faviconDomain: "kfc.com",
                name: "KFC Singapore",
                vertical: "food",
                industry: "Quick service restaurant",
                categoryLabel: "Chicken · Fast food",
                location: "Singapore",
                contact: { website: "https://www.kfc.com.sg" },
                tags: ["chicken", "fast food", "delivery"],
                shortDescription: "Fried chicken meals — dine-in, takeaway, and delivery.",
                description:
                    "KFC Singapore menus and promotions on kfc.com.sg. Sarah helps with meal choices — confirm prices locally.",
                hours: stdHoursQsr,
                products: [
                    { id: "kf-bucket", name: "Chicken buckets", description: "Sharing meals.", price: "from menu" },
                    { id: "kf-zinger", name: "Zinger", description: "Spicy chicken burgers.", price: "from menu" },
                    { id: "kf-sides", name: "Sides", description: "Whips, fries, and coleslaw.", price: "from menu" },
                ],
            },
        ],
    },
    MY: {
        assetSubdir: "my-brands",
        brands: [
            {
                companyId: "maybank-my",
                name: "Maybank",
                vertical: "banking",
                industry: "Banking · Retail",
                categoryLabel: "Bank · MAE app",
                location: "Malaysia",
                contact: { website: "https://www.maybank2u.com.my" },
                tags: ["bank", "mae", "cards", "malaysia"],
                featured: true,
                shortDescription: "Accounts, cards, and Maybank2u / MAE digital banking.",
                description:
                    "Malayan Banking Berhad (Maybank) is a major retail bank in Malaysia. Sarah outlines products from maybank2u.com.my — refer to bankers for advice.",
                hours: stdHoursRetail,
                products: [
                    { id: "mb-account", name: "Savings accounts", description: "Individual and joint accounts.", price: "see maybank2u.com.my" },
                    { id: "mb-cards", name: "Credit cards", description: "Rewards and Islamic card options.", price: "see maybank2u.com.my" },
                    { id: "mb-loan", name: "Home financing", description: "Property loan information.", price: "see maybank2u.com.my" },
                ],
            },
            {
                companyId: "maxis-my",
                name: "Maxis",
                vertical: "telecom",
                industry: "Telecom · Mobile & fibre",
                categoryLabel: "Mobile · Home Fibre",
                location: "Malaysia",
                contact: { website: "https://www.maxis.com.my" },
                tags: ["mobile", "fibre", "5g", "malaysia"],
                shortDescription: "Postpaid, prepaid, and Maxis Home Fibre.",
                description:
                    "Maxis provides wireless and home internet across Malaysia. Plans on maxis.com.my and the Maxis app.",
                hours: stdHoursRetail,
                products: [
                    { id: "mx-post", name: "Postpaid", description: "Phone and SIM plans.", price: "from maxis.com.my" },
                    { id: "mx-fibre", name: "Home Fibre", description: "Broadband packages.", price: "from maxis.com.my" },
                    { id: "mx-prepaid", name: "Hotlink prepaid", description: "Reload and internet passes.", price: "from maxis.com.my" },
                ],
            },
            {
                companyId: "grab-my",
                name: "Grab Malaysia",
                vertical: "food",
                industry: "Super-app · Mobility & delivery",
                categoryLabel: "Rides · Food",
                location: "Malaysia",
                contact: { website: "https://www.grab.com/my" },
                tags: ["grab", "food", "rides", "malaysia"],
                shortDescription: "GrabCar, GrabFood, and GrabPay services.",
                description:
                    "Grab Malaysia connects riders, food delivery, and payments. Trip and order support via the Grab app.",
                hours: [],
                products: [
                    { id: "gm-ride", name: "Grab rides", description: "City mobility options.", price: "fare in app" },
                    { id: "gm-food", name: "GrabFood", description: "Restaurant delivery.", price: "basket + fees" },
                    { id: "gm-mart", name: "GrabMart", description: "Quick commerce groceries.", price: "basket + fees" },
                ],
            },
            {
                companyId: "aeon-my",
                name: "AEON Malaysia",
                vertical: "clothing",
                industry: "Retail · Department store",
                categoryLabel: "Retail · AEON stores",
                location: "Malaysia",
                contact: { website: "https://www.aeonretail.com.my" },
                tags: ["retail", "grocery", "department store", "malaysia"],
                shortDescription: "Department stores, groceries, and AEON member perks.",
                description:
                    "AEON operates malls and supermarkets in Malaysia. Promotions on aeonretail.com.my — Sarah helps with store services.",
                hours: stdHoursRetail,
                products: [
                    { id: "ae-shop", name: "In-store shopping", description: "Fashion, home, and grocery under one roof.", price: "varies" },
                    { id: "ae-member", name: "AEON Member", description: "Member pricing and points.", price: "programme" },
                    { id: "ae-promo", name: "Weekly deals", description: "Featured discounts in flyers.", price: "promotional" },
                ],
            },
            {
                companyId: "mr-diy-my",
                name: "MR D.I.Y.",
                vertical: "clothing",
                industry: "Retail · Home improvement",
                categoryLabel: "Hardware · Value retail",
                location: "Malaysia",
                contact: { website: "https://www.mrdiy.com" },
                tags: ["hardware", "home", "value", "malaysia"],
                shortDescription: "Affordable home improvement, household, and stationery.",
                description:
                    "MR D.I.Y. is a value retailer for tools, home, and lifestyle goods across Malaysia. Sarah helps shoppers navigate categories from public store info.",
                hours: stdHoursRetail,
                products: [
                    { id: "md-tools", name: "Tools & hardware", description: "DIY tools and fasteners.", price: "shelf pricing" },
                    { id: "md-home", name: "Household", description: "Cleaning and organisation.", price: "shelf pricing" },
                    { id: "md-gifts", name: "Seasonal & gifts", description: "Rotating seasonal aisles.", price: "varies" },
                ],
            },
            {
                companyId: "tealive-my",
                name: "Tealive",
                vertical: "food",
                industry: "Beverage · Bubble tea",
                categoryLabel: "Bubble tea · Malaysia",
                location: "Malaysia",
                contact: { website: "https://www.tealive.com.my" },
                tags: ["bubble tea", "beverages", "malaysia"],
                shortDescription: "Bubble tea and beverages — order in-store or via apps.",
                description:
                    "Tealive is a Malaysia-born bubble tea brand with many outlets. Menus on tealive.com.my — Sarah helps with drink customisation from published options.",
                hours: stdHoursQsr,
                products: [
                    { id: "tl-milk", name: "Milk tea", description: "Signature milk teas and toppings.", price: "from menu" },
                    { id: "tl-fruit", name: "Fruit tea", description: "Fruity and refreshing options.", price: "from menu" },
                    { id: "tl-special", name: "Seasonal specials", description: "Limited-time flavours.", price: "from menu" },
                ],
            },
        ],
    },
    AU: {
        assetSubdir: "au-brands",
        brands: [
            {
                companyId: "woolworths-au",
                name: "Woolworths",
                vertical: "clothing",
                industry: "Retail · Supermarket",
                categoryLabel: "Grocery · Everyday Needs",
                location: "Australia",
                contact: { website: "https://www.woolworths.com.au" },
                tags: ["grocery", "delivery", "rewards", "australia"],
                featured: true,
                shortDescription: "Groceries, Woolworths Rewards, and delivery slots.",
                description:
                    "Woolworths is a major Australian supermarket with in-store and online shopping. Sarah helps with Rewards and delivery on woolworths.com.au.",
                hours: stdHoursRetail,
                products: [
                    { id: "ww-delivery", name: "Delivery & Pick up", description: "Scheduled grocery fulfilment.", price: "basket + fees" },
                    { id: "ww-rewards", name: "Everyday Rewards", description: "Points and fuel discounts.", price: "programme" },
                    { id: "ww-macro", name: "Own brands", description: "Woolworths and Macro ranges.", price: "shelf pricing" },
                ],
            },
            {
                companyId: "coles-au",
                name: "Coles",
                vertical: "clothing",
                industry: "Retail · Supermarket",
                categoryLabel: "Grocery · flybuys",
                location: "Australia",
                contact: { website: "https://www.coles.com.au" },
                tags: ["grocery", "flybuys", "delivery", "australia"],
                shortDescription: "Supermarkets, Coles Online, and flybuys points.",
                description:
                    "Coles operates supermarkets across Australia with Coles Online delivery. Sarah explains flybuys and services from coles.com.au.",
                hours: stdHoursRetail,
                products: [
                    { id: "co-online", name: "Coles Online", description: "Delivery and Click&Collect.", price: "basket + fees" },
                    { id: "co-flybuys", name: "flybuys", description: "Loyalty programme.", price: "programme" },
                    { id: "co-specials", name: "Weekly specials", description: "Catalogue promotions.", price: "promotional" },
                ],
            },
            {
                companyId: "telstra-au",
                name: "Telstra",
                vertical: "telecom",
                industry: "Telecom · Mobile & NBN",
                categoryLabel: "Mobile · NBN",
                location: "Australia",
                contact: { website: "https://www.telstra.com.au" },
                tags: ["mobile", "nbn", "broadband", "australia"],
                shortDescription: "Mobile plans, NBN internet, and entertainment bundles.",
                description:
                    "Telstra provides mobile and National Broadband Network services in Australia. Plans on telstra.com.au and the My Telstra app.",
                hours: stdHoursRetail,
                products: [
                    { id: "te-plan", name: "Mobile plans", description: "Prepaid and postpaid.", price: "from telstra.com.au" },
                    { id: "te-nbn", name: "NBN plans", description: "Home internet speeds.", price: "from telstra.com.au" },
                    { id: "te-ent", name: "Entertainment add-ons", description: "Streaming bundles where offered.", price: "from telstra.com.au" },
                ],
            },
            {
                companyId: "commbank-au",
                name: "CommBank",
                vertical: "banking",
                industry: "Banking · Retail",
                categoryLabel: "Bank · CommBank app",
                location: "Australia",
                contact: { website: "https://www.commbank.com.au" },
                tags: ["bank", "commbank app", "home loan", "australia"],
                shortDescription: "Accounts, cards, home loans, and CommBank app.",
                description:
                    "Commonwealth Bank of Australia offers retail banking and digital services. Sarah shares public summaries — not personal financial advice.",
                hours: stdHoursRetail,
                products: [
                    { id: "cb-account", name: "Bank accounts", description: "Transaction and savings accounts.", price: "see commbank.com.au" },
                    { id: "cb-home", name: "Home loans", description: "Mortgage products and calculators.", price: "see commbank.com.au" },
                    { id: "cb-card", name: "Credit cards", description: "Rewards and low-rate cards.", price: "see commbank.com.au" },
                ],
            },
            {
                companyId: "qantas-au",
                name: "Qantas",
                vertical: "hotels",
                industry: "Aviation · Flag carrier",
                categoryLabel: "Airline · Frequent Flyer",
                location: "Australia",
                contact: { website: "https://www.qantas.com" },
                tags: ["airline", "frequent flyer", "travel", "australia"],
                shortDescription: "Domestic and international flights — Qantas Frequent Flyer.",
                description:
                    "Qantas operates Australia's flag carrier network with Frequent Flyer loyalty. Bookings and status on qantas.com.",
                hours: [],
                products: [
                    { id: "qf-economy", name: "Economy", description: "Domestic and international economy.", price: "from qantas.com" },
                    { id: "qf-points", name: "Frequent Flyer", description: "Points earn and redemption.", price: "programme" },
                    { id: "qf-business", name: "Business", description: "Business cabin on supported routes.", price: "from qantas.com" },
                ],
            },
            {
                companyId: "bunnings-au",
                name: "Bunnings Warehouse",
                vertical: "clothing",
                industry: "Retail · Home improvement",
                categoryLabel: "Hardware · DIY",
                location: "Australia",
                contact: { website: "https://www.bunnings.com.au" },
                tags: ["hardware", "diy", "garden", "australia"],
                shortDescription: "Hardware, timber, garden, and weekend DIY projects.",
                description:
                    "Bunnings Warehouse supplies home improvement and garden products across Australia. Sarah helps with service types — trade pricing to eligible accounts.",
                hours: stdHoursRetail,
                products: [
                    { id: "bu-timber", name: "Timber & building", description: "Materials for renovations.", price: "shelf pricing" },
                    { id: "bu-garden", name: "Garden", description: "Plants, soil, and outdoor.", price: "shelf pricing" },
                    { id: "bu-hire", name: "Tool hire", description: "Equipment hire at select stores.", price: "hire rates" },
                ],
            },
        ],
    },
    CA: {
        assetSubdir: "ca-brands",
        brands: [
            {
                companyId: "tim-hortons-ca",
                name: "Tim Hortons",
                vertical: "food",
                industry: "Coffee · Quick service",
                categoryLabel: "Coffee · Tims",
                location: "Canada",
                contact: { website: "https://www.timhortons.ca" },
                tags: ["coffee", "donuts", "breakfast", "canada"],
                featured: true,
                shortDescription: "Coffee, Timbits, and breakfast — order in app or drive-thru.",
                description:
                    "Tim Hortons is a Canadian coffee and QSR chain. Menus and Rewards on timhortons.ca. Sarah helps with menu questions — confirm prices locally.",
                hours: stdHoursQsr,
                products: [
                    { id: "th-double", name: "Double-Double", description: "Popular coffee order.", price: "from menu" },
                    { id: "th-timbits", name: "Timbits", description: "Bite-sized donuts.", price: "from menu" },
                    { id: "th-breakfast", name: "Breakfast wraps", description: "Morning sandwiches and wraps.", price: "from menu" },
                ],
            },
            {
                companyId: "rbc-ca",
                name: "RBC Royal Bank",
                vertical: "banking",
                industry: "Banking · Retail",
                categoryLabel: "Bank · RBC Mobile",
                location: "Canada",
                contact: { website: "https://www.rbcroyalbank.com" },
                tags: ["bank", "mortgage", "credit card", "canada"],
                shortDescription: "Chequing, savings, mortgages, and RBC Mobile.",
                description:
                    "Royal Bank of Canada offers personal and business banking. Sarah shares public product families — not financial advice.",
                hours: stdHoursRetail,
                products: [
                    { id: "rb-chequing", name: "Chequing accounts", description: "Everyday banking packages.", price: "see rbcroyalbank.com" },
                    { id: "rb-mortgage", name: "Mortgages", description: "Home financing information.", price: "see rbcroyalbank.com" },
                    { id: "rb-avion", name: "Avion Rewards cards", description: "Travel rewards credit cards.", price: "see rbcroyalbank.com" },
                ],
            },
            {
                companyId: "rogers-ca",
                name: "Rogers",
                vertical: "telecom",
                industry: "Telecom · Mobile & internet",
                categoryLabel: "Mobile · Ignite",
                location: "Canada",
                contact: { website: "https://www.rogers.com" },
                tags: ["mobile", "ignite", "5g", "canada"],
                shortDescription: "Wireless, Rogers Ignite home internet, and TV bundles.",
                description:
                    "Rogers provides mobile and home connectivity across Canada. Plans on rogers.com and the MyRogers app.",
                hours: stdHoursRetail,
                products: [
                    { id: "rg-wireless", name: "Wireless plans", description: "Phone and data plans.", price: "from rogers.com" },
                    { id: "rg-ignite", name: "Ignite Internet", description: "Home broadband.", price: "from rogers.com" },
                    { id: "rg-roam", name: "Roaming add-ons", description: "US and international travel packs.", price: "from rogers.com" },
                ],
            },
            {
                companyId: "loblaws-ca",
                name: "Loblaws",
                vertical: "clothing",
                industry: "Retail · Supermarket",
                categoryLabel: "Grocery · PC Express",
                location: "Canada",
                contact: { website: "https://www.loblaws.ca" },
                tags: ["grocery", "pc express", "delivery", "canada"],
                shortDescription: "Groceries with PC Optimum and PC Express pickup/delivery.",
                description:
                    "Loblaws banner stores offer grocery in-store and online via PC Express. Sarah helps with services from public info.",
                hours: stdHoursRetail,
                products: [
                    { id: "lb-pc", name: "PC Optimum", description: "Loyalty points programme.", price: "programme" },
                    { id: "lb-express", name: "PC Express", description: "Grocery pickup and delivery.", price: "basket + fees" },
                    { id: "lb-private", name: "PC brands", description: "President's Choice product lines.", price: "shelf pricing" },
                ],
            },
            {
                companyId: "air-canada-ca",
                name: "Air Canada",
                vertical: "hotels",
                industry: "Aviation · Flag carrier",
                categoryLabel: "Airline · Aeroplan",
                location: "Canada",
                contact: { website: "https://www.aircanada.com" },
                tags: ["airline", "aeroplan", "travel", "canada"],
                shortDescription: "Domestic and global flights — Aeroplan loyalty.",
                description:
                    "Air Canada is Canada's largest airline with Aeroplan rewards. Booking on aircanada.com.",
                hours: [],
                products: [
                    { id: "ac-economy", name: "Economy", description: "Standard cabin fares.", price: "from aircanada.com" },
                    { id: "ac-aeroplan", name: "Aeroplan", description: "Points earn and redemption.", price: "programme" },
                    { id: "ac-upgrade", name: "Upgrades", description: "Upgrade offers when available.", price: "offer dependent" },
                ],
            },
            {
                companyId: "canadian-tire-ca",
                name: "Canadian Tire",
                vertical: "clothing",
                industry: "Retail · Automotive & home",
                categoryLabel: "Retail · Triangle Rewards",
                location: "Canada",
                contact: { website: "https://www.canadiantire.ca" },
                tags: ["retail", "automotive", "triangle", "canada"],
                shortDescription: "Automotive, sports, and home — Triangle Rewards.",
                description:
                    "Canadian Tire sells automotive, hardware, and sporting goods with Triangle Rewards. Sarah navigates departments from canadiantire.ca.",
                hours: stdHoursRetail,
                products: [
                    { id: "ct-auto", name: "Automotive", description: "Tires, parts, and service booking.", price: "varies" },
                    { id: "ct-triangle", name: "Triangle Rewards", description: "Loyalty at Canadian Tire group stores.", price: "programme" },
                    { id: "ct-sport", name: "SportChek", description: "Sporting goods via group banners.", price: "varies" },
                ],
            },
        ],
    },
    ZW: {
        assetSubdir: "zw-brands",
        brands: [
            {
                companyId: "econet-zw",
                faviconDomain: "econet.com",
                name: "Econet Wireless",
                vertical: "telecom",
                industry: "Telecom · Mobile money",
                categoryLabel: "Mobile · EcoCash",
                location: "Zimbabwe",
                contact: { website: "https://www.econet.co.zw" },
                tags: ["mobile", "ecocash", "data", "zimbabwe"],
                featured: true,
                shortDescription: "Voice, data, and EcoCash mobile money.",
                description:
                    "Econet provides mobile connectivity and EcoCash payments in Zimbabwe. Sarah explains services from econet.co.zw — transactions via EcoCash channels.",
                hours: stdHoursRetail,
                products: [
                    { id: "ec-data", name: "Data bundles", description: "Daily and monthly data.", price: "from econet.co.zw" },
                    { id: "ec-ecocash", name: "EcoCash", description: "Send money and pay bills.", price: "tariff schedule" },
                    { id: "ec-roam", name: "Roaming", description: "Travel bundles where offered.", price: "from econet.co.zw" },
                ],
            },
            {
                companyId: "cbz-zw",
                name: "CBZ Bank",
                vertical: "banking",
                industry: "Banking · Retail",
                categoryLabel: "Bank · Digital",
                location: "Zimbabwe",
                contact: { website: "https://www.cbzbank.co.zw" },
                tags: ["bank", "nrt", "cards", "zimbabwe"],
                shortDescription: "Accounts, cards, and digital banking.",
                description:
                    "CBZ Bank offers retail banking in Zimbabwe. Sarah shares public product summaries — refer to branch for financial advice.",
                hours: stdHoursRetail,
                products: [
                    { id: "cb-account", name: "Bank accounts", description: "Individual and business accounts.", price: "see cbzbank.co.zw" },
                    { id: "cb-loans", name: "Loans", description: "Personal and SME loan info.", price: "see cbzbank.co.zw" },
                    { id: "cb-digital", name: "Digital banking", description: "Online and mobile transfers.", price: "service" },
                ],
            },
            {
                companyId: "picknpay-zw",
                faviconDomain: "pnp.co.za",
                name: "Pick n Pay Zimbabwe",
                vertical: "clothing",
                industry: "Retail · Supermarket",
                categoryLabel: "Supermarket · Groceries",
                location: "Zimbabwe",
                contact: { website: "https://www.picknpay.co.zw" },
                tags: ["grocery", "supermarket", "zimbabwe"],
                shortDescription: "Supermarket groceries and household essentials.",
                description:
                    "Pick n Pay Zimbabwe operates retail stores nationwide. Sarah helps with store services and promotions from public information.",
                hours: stdHoursRetail,
                products: [
                    { id: "pn-grocery", name: "Groceries", description: "Fresh and packaged foods.", price: "shelf pricing" },
                    { id: "pn-household", name: "Household", description: "Cleaning and personal care.", price: "varies" },
                    { id: "pn-promo", name: "Promotions", description: "Weekly special offers.", price: "promotional" },
                ],
            },
            {
                companyId: "chicken-inn-zw",
                faviconDomain: "chickeninn.com",
                name: "Chicken Inn Zimbabwe",
                vertical: "food",
                industry: "Quick service restaurant",
                categoryLabel: "Chicken · Fast food",
                location: "Zimbabwe",
                contact: { website: "https://www.chickeninn.co.zw" },
                tags: ["chicken", "fast food", "zimbabwe"],
                shortDescription: "Fried chicken meals and combos.",
                description:
                    "Chicken Inn serves QSR chicken meals across Zimbabwe. Sarah helps with menu navigation — confirm local prices.",
                hours: stdHoursQsr,
                products: [
                    { id: "ci-meal", name: "Chicken meals", description: "Combo plates and sides.", price: "from menu" },
                    { id: "ci-burger", name: "Burgers", description: "Chicken burgers and wraps.", price: "from menu" },
                    { id: "ci-chips", name: "Chips & sides", description: "Sides and beverages.", price: "from menu" },
                ],
            },
            {
                companyId: "telone-zw",
                name: "TelOne",
                vertical: "telecom",
                industry: "Telecom · Fixed & data",
                categoryLabel: "Broadband · Fibre",
                location: "Zimbabwe",
                contact: { website: "https://www.telone.co.zw" },
                tags: ["broadband", "fibre", "adsl", "zimbabwe"],
                shortDescription: "Home fibre, ADSL, and managed connectivity.",
                description:
                    "TelOne provides fixed-line and internet services in Zimbabwe. Sarah outlines product families from telone.co.zw.",
                hours: stdHoursRetail,
                products: [
                    { id: "to-fibre", name: "Fibre packages", description: "Home fibre speeds.", price: "from telone.co.zw" },
                    { id: "to-adsl", name: "ADSL", description: "Copper broadband where available.", price: "from telone.co.zw" },
                    { id: "to-voice", name: "Voice", description: "Fixed-line voice services.", price: "from telone.co.zw" },
                ],
            },
            {
                companyId: "ok-zw",
                faviconDomain: "okzimbabwe.com",
                name: "OK Zimbabwe",
                vertical: "clothing",
                industry: "Retail · Grocery & general",
                categoryLabel: "Retail · OK stores",
                location: "Zimbabwe",
                contact: { website: "https://www.okzimbabwe.co.zw" },
                tags: ["retail", "grocery", "zimbabwe"],
                shortDescription: "Grocery and general merchandise retail chain.",
                description:
                    "OK Zimbabwe operates OK stores with grocery and general merchandise. Sarah helps shoppers understand departments from public store info.",
                hours: stdHoursRetail,
                products: [
                    { id: "ok-grocery", name: "Groceries", description: "Staples and household.", price: "shelf pricing" },
                    { id: "ok-general", name: "General merchandise", description: "Home and seasonal goods.", price: "varies" },
                    { id: "ok-bakery", name: "Bakery", description: "In-store bakery where offered.", price: "from menu board" },
                ],
            },
        ],
    },
};

const SUPPORTED_MARKET_CODES = Object.freeze(["US", "AE", "CN", "IN", "NG", "KE", "GB", "SG", "MY", "AU", "CA", "ZW"]);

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
 * @param {string} companyId
 * @returns {string|null} e.g. `sa-brands`, `us-brands`
 */
export function nationalBrandAssetSubdir(companyId) {
    const id = String(companyId || "");
    if (!id) return null;
    for (const pack of Object.values(MARKET_PACKS)) {
        if (pack.brands.some((b) => b.companyId === id)) return pack.assetSubdir;
    }
    if (getSaNationalBrand(id)) return "sa-brands";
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
    return pack.brands.map((b) => {
        const usePlaceholderAssets = !discoverBrandAssetsReady(b.companyId, pack.assetSubdir);
        const usePlaceholderLogo = usePlaceholderAssets || !discoverBrandLogoReady(b.companyId, pack.assetSubdir);
        return toMockDiscoverCard(b, {
            countryCode: code,
            assetSubdir: pack.assetSubdir,
            usePlaceholderAssets,
            usePlaceholderLogo,
        });
    });
}

/** @returns {object[]} */
export function buildIntlMarketBrandDirectoryEntries() {
    const out = [];
    for (const code of SUPPORTED_MARKET_CODES) {
        const pack = MARKET_PACKS[code];
        for (const brand of pack.brands) {
            const usePlaceholderAssets = !discoverBrandAssetsReady(brand.companyId, pack.assetSubdir);
            out.push(
                toDiscoverDirectoryEntry(brand, {
                    countryCode: code,
                    assetSubdir: pack.assetSubdir,
                    usePlaceholderAssets,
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

/** @param {string|null|undefined} countryCode */
export function marketPackForCountry(countryCode) {
    const code = normalizeCountryCode(countryCode);
    return code && MARKET_PACKS[code] ? { countryCode: code, ...MARKET_PACKS[code] } : null;
}

export { SUPPORTED_MARKET_CODES as INTL_DISCOVER_MARKET_CODES };