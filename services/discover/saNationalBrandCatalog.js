/**
 * South Africa national brands — Discover demo directory + tenant provision catalogue.
 * Listings are illustrative (public web positioning); not official partner claims until onboarded.
 */

const SARAH_APP_PUBLIC_ORIGIN = String(
    process.env.SARAH_APP_PUBLIC_ORIGIN || "https://sarah.ziricai.com"
).replace(/\/$/, "");

/** @typedef {'food'|'banking'|'telecom'|'clothing'|'hotels'} SaBrandVertical */

/**
 * @param {string} companyId
 * @param {string} assetFile
 */
export function saBrandAssetPath(companyId, assetFile) {
    return `assets/discover/sa-brands/${companyId}-${assetFile}`;
}

/**
 * @returns {object[]}
 */
export function listSaNationalBrands() {
    return SA_NATIONAL_BRANDS;
}

/**
 * @param {string} companyId
 */
export function getSaNationalBrand(companyId) {
    return SA_NATIONAL_BRANDS.find((b) => b.companyId === companyId) || null;
}

/**
 * Directory / API listing shape (businessDirectoryService).
 * @param {object} brand
 */
export function toDiscoverDirectoryEntry(brand) {
    const logoPath = saBrandAssetPath(brand.companyId, "logo.png");
    const coverPath = saBrandAssetPath(brand.companyId, "cover.jpg");
    return {
        companyId: brand.companyId,
        discoverability: "public",
        displayName: brand.name,
        industry: brand.industry,
        location: brand.location || "South Africa",
        address: brand.address || brand.location || "South Africa",
        shortDescription: brand.shortDescription,
        tags: [...(brand.tags || []), brand.vertical],
        categories: [brand.vertical],
        country: "ZA",
        contact: brand.contact,
        hours: brand.hours || [],
        products: (brand.products || []).map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            price: p.price ?? "",
            imageUrl: p.imagePath
                ? `${SARAH_APP_PUBLIC_ORIGIN}/${saBrandAssetPath(brand.companyId, p.imagePath)}`
                : null,
        })),
        logoUrl: `${SARAH_APP_PUBLIC_ORIGIN}/${logoPath}`,
        coverUrl: `${SARAH_APP_PUBLIC_ORIGIN}/${coverPath}`,
        verified: false,
        verificationSummary: {
            state: "unverified",
            checks: [],
            source: "discover_demo_catalog",
        },
        seeded: true,
        listingAttribution:
            "Discover demo listing based on public website information. Not an official endorsement.",
    };
}

/**
 * Sarah App mock card (users/js mock merge).
 * @param {object} brand
 */
export function toMockDiscoverCard(brand) {
    const logo = saBrandAssetPath(brand.companyId, "logo.png");
    const cover = saBrandAssetPath(brand.companyId, "cover.jpg");
    return {
        id: brand.companyId,
        companyId: brand.companyId,
        name: brand.name,
        categories: [brand.vertical],
        tags: [...(brand.tags || []), brand.name.toLowerCase()],
        categoryLabel: brand.categoryLabel,
        image: cover,
        imageFallback: logo,
        gallery: [cover, logo],
        products: (brand.products || []).map((p) => ({
            id: p.id,
            name: p.name,
            price: p.price ?? "",
            image: p.imagePath ? saBrandAssetPath(brand.companyId, p.imagePath) : cover,
            description: p.description,
        })),
        rating: brand.rating ?? 4.4,
        reviewCount: brand.reviewCount ?? 0,
        followerCount: brand.followerCount ?? 0,
        distanceKm: null,
        featured: Boolean(brand.featured),
        verified: false,
        address: brand.address || brand.location || "South Africa",
        contact: brand.contact,
        description: brand.description,
        hours: brand.hours || [],
        chatId: null,
        live: true,
        demoListing: true,
    };
}

/**
 * Minimal knowledge for Company Sarah after provision.
 * @param {object} brand
 */
export function buildBrandKnowledgeDocuments(brand) {
    const productLines = (brand.products || [])
        .map((p) => `• ${p.name} — ${p.description}${p.price ? ` (${p.price})` : ""}`)
        .join("\n");
    return [
        {
            id: `${brand.companyId}-about`,
            title: `About ${brand.name}`,
            type: "manual",
            content: `${brand.description}\n\nWebsite: ${brand.contact?.website || "see official site"}\n\n${brand.listingNote || "Prices and availability on menus or official channels apply."}`,
        },
        {
            id: `${brand.companyId}-offerings`,
            title: "Products & services",
            type: "faq",
            content: `Representative offerings (from public menus and product pages — confirm in store or on the official app):\n${productLines}\n\nSarah must not invent pricing where not listed; direct customers to official ordering channels when unsure.`,
        },
        {
            id: `${brand.companyId}-sarah`,
            title: "Company Sarah — guidelines",
            type: "policy",
            content: `You are Company Sarah for ${brand.name}. Be warm, concise, and helpful. Answer from knowledge and searchCompanyKnowledge. Pitch and sell when asked, using verified facts only. You are not a licensed financial adviser (banks) or medical provider. For account, booking, or order issues, capture details and offer next steps on official channels.`,
        },
    ];
}

/** @returns {object[]} directory entries */
export function buildSaNationalBrandDirectoryEntries() {
    return SA_NATIONAL_BRANDS.map(toDiscoverDirectoryEntry);
}

const stdHoursRetail = [
    { day: "Monday", time: "9:00 AM – 6:00 PM" },
    { day: "Tuesday", time: "9:00 AM – 6:00 PM" },
    { day: "Wednesday", time: "9:00 AM – 6:00 PM" },
    { day: "Thursday", time: "9:00 AM – 6:00 PM" },
    { day: "Friday", time: "9:00 AM – 7:00 PM" },
    { day: "Saturday", time: "9:00 AM – 5:00 PM" },
    { day: "Sunday", time: "10:00 AM – 4:00 PM" },
];

const stdHoursQsr = [
    { day: "Monday", time: "10:00 AM – 10:00 PM" },
    { day: "Tuesday", time: "10:00 AM – 10:00 PM" },
    { day: "Wednesday", time: "10:00 AM – 10:00 PM" },
    { day: "Thursday", time: "10:00 AM – 10:00 PM" },
    { day: "Friday", time: "10:00 AM – 11:00 PM" },
    { day: "Saturday", time: "10:00 AM – 11:00 PM" },
    { day: "Sunday", time: "10:00 AM – 9:00 PM" },
];

const SA_NATIONAL_BRANDS = [
    // —— Food & catering ——
    {
        companyId: "kfc-za",
        name: "KFC South Africa",
        vertical: "food",
        industry: "Food & catering · Quick service restaurant",
        categoryLabel: "Chicken · Fast food",
        location: "Nationwide, South Africa",
        websiteDomain: "kfc.co.za",
        contact: { website: "https://www.kfc.co.za", phone: "0860 532 532" },
        tags: ["chicken", "fast food", "burgers", "delivery", "takeaway"],
        featured: true,
        shortDescription: "Original Recipe chicken, burgers, and family buckets — order in-store, on the app, or delivery partners.",
        description:
            "KFC South Africa serves fried chicken, burgers, wraps, and sharing meals across hundreds of restaurants. Browse buckets, Streetwise value meals, and Krusher drinks on kfc.co.za or the KFC app. Company Sarah can help with menu questions and how to order — always confirm prices and store hours locally.",
        hours: stdHoursQsr,
        products: [
            { id: "kfc-bucket", name: "Original Recipe Bucket", description: "Sharing chicken bucket — size options on menu.", price: "from menu", imagePath: "product-1.jpg" },
            { id: "kfc-zinger", name: "Zinger Burger", description: "Spicy chicken fillet burger.", price: "from menu", imagePath: "product-2.jpg" },
            { id: "kfc-streetwise", name: "Streetwise Duo", description: "Value chicken meal with chips and drink.", price: "from menu", imagePath: "product-3.jpg" },
            { id: "kfc-krusher", name: "Krusher", description: "Frozen beverage range.", price: "from menu", imagePath: "product-4.jpg" },
        ],
    },
    {
        companyId: "hungry-lion-za",
        name: "Hungry Lion",
        vertical: "food",
        industry: "Food & catering · Quick service restaurant",
        categoryLabel: "Chicken · Fast food",
        location: "Nationwide, South Africa",
        websiteDomain: "hungrylion.co.za",
        contact: { website: "https://www.hungrylion.co.za" },
        tags: ["chicken", "fast food", "wings", "meals"],
        shortDescription: "Flame-grilled chicken, wings, and combo meals across SA and neighbouring markets.",
        description:
            "Hungry Lion offers chicken meals, wings, and sides with a Southern African footprint. Check hungrylion.co.za for menus, promotions, and store finder. Sarah can explain combos and help you choose — confirm pricing at checkout.",
        hours: stdHoursQsr,
        products: [
            { id: "hl-bigbox", name: "Big Box Meal", description: "Chicken meal with chips and drink.", price: "from menu", imagePath: "product-1.jpg" },
            { id: "hl-wings", name: "Lion Wings", description: "Spiced chicken wings — portion sizes vary.", price: "from menu", imagePath: "product-2.jpg" },
            { id: "hl-burger", name: "Chicken Burger Meal", description: "Crispy chicken burger combo.", price: "from menu", imagePath: "product-3.jpg" },
        ],
    },
    {
        companyId: "chicken-licken-za",
        name: "Chicken Licken",
        vertical: "food",
        industry: "Food & catering · Quick service restaurant",
        categoryLabel: "Chicken · Local favourite",
        location: "Nationwide, South Africa",
        websiteDomain: "chickenlicken.co.za",
        contact: { website: "https://www.chickenlicken.co.za" },
        tags: ["chicken", "fast food", "soul food", "south africa"],
        shortDescription: "South African chicken brand — hot wings, SoulFood, and streetwise meals.",
        description:
            "Chicken Licken is a South African QSR chain known for hot wings, SoulFood plates, and catchy campaigns. Menus and prices are on chickenlicken.co.za. Company Sarah helps with menu navigation and store questions.",
        hours: stdHoursQsr,
        products: [
            { id: "cl-wings", name: "Hot Wings", description: "Signature wing flavours and portion sizes.", price: "from menu", imagePath: "product-1.jpg" },
            { id: "cl-soul", name: "SoulFood Meal", description: "Chicken with pap, fries, or sides per menu.", price: "from menu", imagePath: "product-2.jpg" },
            { id: "cl-sw", name: "Streetwise", description: "Value chicken and chips.", price: "from menu", imagePath: "product-3.jpg" },
        ],
    },
    {
        companyId: "pedros-za",
        name: "Pedros",
        vertical: "food",
        industry: "Food & catering · Flame-grilled chicken",
        categoryLabel: "Chicken · Grill",
        location: "South Africa",
        websiteDomain: "pedroschicken.co.za",
        contact: { website: "https://www.pedroschicken.co.za" },
        tags: ["chicken", "flame grilled", "halal", "meals"],
        shortDescription: "Flame-grilled chicken, burgers, and sharing meals — order online or in-store.",
        description:
            "Pedros serves flame-grilled chicken and combo meals. See pedroschicken.co.za for menus, delivery, and promotions. Sarah can recommend meals and explain ordering options.",
        hours: stdHoursQsr,
        products: [
            { id: "pd-quarter", name: "Quarter Chicken Meal", description: "Flame-grilled quarter with sides.", price: "from menu", imagePath: "product-1.jpg" },
            { id: "pd-family", name: "Family Feast", description: "Sharing chicken platters.", price: "from menu", imagePath: "product-2.jpg" },
            { id: "pd-burger", name: "Chicken Burger", description: "Grilled or crispy burger options.", price: "from menu", imagePath: "product-3.jpg" },
        ],
    },
    // —— Banking ——
    {
        companyId: "fnb-za",
        name: "FNB",
        vertical: "banking",
        industry: "Banking · Retail & business",
        categoryLabel: "Bank · Everyday banking",
        location: "South Africa",
        websiteDomain: "fnb.co.za",
        contact: { website: "https://www.fnb.co.za", phone: "087 575 9400" },
        tags: ["bank", "home loans", "credit card", "business banking", "app"],
        shortDescription: "Accounts, credit, home finance, insurance, and FNB App banking.",
        description:
            "First National Bank (FNB) offers personal and business banking, loans, cards, and digital banking via the FNB App. Sarah can explain product families from public information — not financial advice; refer complex needs to FNB consultants.",
        hours: [{ day: "Branches & contact centre", time: "See fnb.co.za for hours" }],
        products: [
            { id: "fnb-gold", name: "FNB Gold Cheque Account", description: "Everyday banking with digital channels.", price: "fees schedule", imagePath: "product-1.jpg" },
            { id: "fnb-app", name: "FNB Banking App", description: "Transfers, payments, limits, and card controls.", price: "Free download", imagePath: "product-2.jpg" },
            { id: "fnb-hl", name: "Home loans", description: "Bond origination and existing home loan service.", price: "on application", imagePath: "product-3.jpg" },
        ],
    },
    {
        companyId: "capitec-za",
        name: "Capitec",
        vertical: "banking",
        industry: "Banking · Retail",
        categoryLabel: "Bank · Simplified banking",
        location: "South Africa",
        websiteDomain: "capitec.co.za",
        contact: { website: "https://www.capitec.co.za", phone: "0860 10 20 43" },
        tags: ["bank", "savings", "credit", "global one"],
        shortDescription: "Global One account, credit, insurance, and live better banking.",
        description:
            "Capitec Bank provides simplified retail banking with branch and app channels. Public product detail is on capitec.co.za. Sarah explains offerings; no personalized financial advice.",
        hours: [{ day: "Branches", time: "Mon–Fri 8:00–17:00; Sat 8:00–13:00 (typical — confirm branch)" }],
        products: [
            { id: "cap-global", name: "Global One", description: "Transactional account with savings pocket.", price: "fee guide", imagePath: "product-1.jpg" },
            { id: "cap-credit", name: "Credit", description: "Personal credit products — eligibility applies.", price: "on application", imagePath: "product-2.jpg" },
            { id: "cap-app", name: "Capitec App", description: "Banking, beneficiaries, and card management.", price: "Free", imagePath: "product-3.jpg" },
        ],
    },
    {
        companyId: "absa-za",
        name: "Absa",
        vertical: "banking",
        industry: "Banking · Retail & corporate",
        categoryLabel: "Bank · Full-service",
        location: "South Africa",
        websiteDomain: "absa.co.za",
        contact: { website: "https://www.absa.co.za", phone: "0860 008 600" },
        tags: ["bank", "cheque account", "vehicle finance", "business"],
        shortDescription: "Personal, business, and corporate banking plus Absa Banking App.",
        description:
            "Absa offers accounts, loans, cards, and wealth solutions across Africa. Use absa.co.za for current rates and fees. Company Sarah provides general product orientation only.",
        hours: [{ day: "Branches", time: "See absa.co.za branch locator" }],
        products: [
            { id: "absa-cheque", name: "Cheque accounts", description: "Day-to-day banking options.", price: "fee schedule", imagePath: "product-1.jpg" },
            { id: "absa-vaf", name: "Vehicle finance", description: "Asset finance for cars and assets.", price: "on application", imagePath: "product-2.jpg" },
            { id: "absa-app", name: "Absa Banking App", description: "Mobile banking and approvals.", price: "Free", imagePath: "product-3.jpg" },
        ],
    },
    {
        companyId: "tymebank-za",
        name: "TymeBank",
        vertical: "banking",
        industry: "Banking · Digital-first",
        categoryLabel: "Bank · Digital",
        location: "South Africa",
        websiteDomain: "tymebank.co.za",
        contact: { website: "https://www.tymebank.co.za" },
        tags: ["bank", "digital", "kiosks", "everyday account"],
        shortDescription: "Everyday account, savings, and lending with app + kiosk network.",
        description:
            "TymeBank is a digital bank with app-first onboarding and retail kiosks. Product detail on tymebank.co.za. Sarah helps with how-it-works questions; refer regulated advice to TymeBank.",
        hours: [{ day: "Digital", time: "24/7 app · kiosks per location" }],
        products: [
            { id: "tyme-everyday", name: "Everyday account", description: "Core transactional account.", price: "see site", imagePath: "product-1.jpg" },
            { id: "tyme-save", name: "Savings goals", description: "Savings pockets and goals in app.", price: "see site", imagePath: "product-2.jpg" },
            { id: "tyme-loan", name: "Personal loan", description: "Apply in app — affordability checks.", price: "on approval", imagePath: "product-3.jpg" },
        ],
    },
    // —— Telecom ——
    {
        companyId: "vodacom-za",
        name: "Vodacom",
        vertical: "telecom",
        industry: "Telecommunications · Mobile",
        categoryLabel: "Mobile · Data & voice",
        location: "South Africa",
        websiteDomain: "vodacom.co.za",
        contact: { website: "https://www.vodacom.co.za", phone: "082 19444" },
        tags: ["mobile", "data", "prepaid", "contract", "fibre"],
        featured: true,
        shortDescription: "Prepaid, contracts, devices, fibre, and Vodacom app self-service.",
        description:
            "Vodacom provides mobile voice, data, LTE/5G, devices, and home fibre in South Africa. Plans and bundles change — use vodacom.co.za. Sarah explains plan types; do not promise coverage without checking maps.",
        hours: [{ day: "Online & app", time: "24/7 · stores per mall hours" }],
        products: [
            { id: "voda-pre", name: "Prepaid bundles", description: "Airtime, data, and social bundles.", price: "bundle menu", imagePath: "product-1.jpg" },
            { id: "voda-red", name: "Contract plans", description: "Red plans with device options.", price: "from plan guide", imagePath: "product-2.jpg" },
            { id: "voda-fibre", name: "Home fibre", description: "FTTH where available.", price: "coverage dependent", imagePath: "product-3.jpg" },
        ],
    },
    {
        companyId: "mtn-za",
        name: "MTN",
        vertical: "telecom",
        industry: "Telecommunications · Mobile",
        categoryLabel: "Mobile · Y'ello",
        location: "South Africa",
        websiteDomain: "mtn.co.za",
        contact: { website: "https://www.mtn.co.za", phone: "135" },
        tags: ["mobile", "data", "prepaid", "momo", "contract"],
        shortDescription: "Prepaid, MTN MegaFlex, contracts, devices, and MoMo.",
        description:
            "MTN South Africa offers prepaid and contract mobile, data, devices, and Mobile Money (MoMo). Current deals on mtn.co.za. Sarah helps compare public plan categories.",
        hours: [{ day: "Digital", time: "24/7 · retail partners" }],
        products: [
            { id: "mtn-pre", name: "Prepaid recharge", description: "Voice and data recharges.", price: "variable", imagePath: "product-1.jpg" },
            { id: "mtn-mega", name: "MegaFlex packages", description: "Flexible data/voice combos.", price: "bundle menu", imagePath: "product-2.jpg" },
            { id: "mtn-momo", name: "MoMo", description: "Mobile money wallet services.", price: "fee schedule", imagePath: "product-3.jpg" },
        ],
    },
    {
        companyId: "cellc-za",
        name: "Cell C",
        vertical: "telecom",
        industry: "Telecommunications · Mobile",
        categoryLabel: "Mobile · Value",
        location: "South Africa",
        websiteDomain: "cellc.co.za",
        contact: { website: "https://www.cellc.co.za" },
        tags: ["mobile", "prepaid", "data", "contracts"],
        shortDescription: "Prepaid, Pinnacle, and contract offers plus self-service app.",
        description:
            "Cell C provides prepaid and contract mobile services in South Africa. Offers on cellc.co.za. Sarah explains public bundles and SIM options.",
        hours: [{ day: "Support", time: "See cellc.co.za contact" }],
        products: [
            { id: "cc-pre", name: "Prepaid combos", description: "Voice + data bundles.", price: "bundle menu", imagePath: "product-1.jpg" },
            { id: "cc-pinnacle", name: "Pinnacle packages", description: "Higher-value data plans.", price: "from guide", imagePath: "product-2.jpg" },
            { id: "cc-device", name: "Devices on contract", description: "Handset deals with plans.", price: "on contract", imagePath: "product-3.jpg" },
        ],
    },
    // —— Clothing ——
    {
        companyId: "mr-price-za",
        name: "Mr Price",
        vertical: "clothing",
        industry: "Retail · Fashion & home",
        categoryLabel: "Fashion · Value retail",
        location: "South Africa",
        websiteDomain: "mrprice.co.za",
        contact: { website: "https://www.mrprice.co.za" },
        tags: ["fashion", "clothing", "home", "kids"],
        shortDescription: "Apparel, footwear, and home essentials across Mr Price formats.",
        description:
            "Mr Price Group value fashion and home brands (Mr Price, Miladys, Sheet Street, etc.). Shop online or in-store — mrprice.co.za. Sarah helps with ranges and store policies from knowledge.",
        hours: stdHoursRetail,
        products: [
            { id: "mrp-mens", name: "Men's apparel", description: "Casual and seasonal menswear.", price: "in-store / online", imagePath: "product-1.jpg" },
            { id: "mrp-womens", name: "Women's apparel", description: "Dresses, denim, and basics.", price: "in-store / online", imagePath: "product-2.jpg" },
            { id: "mrp-kids", name: "Kids wear", description: "School and casual kids ranges.", price: "in-store / online", imagePath: "product-3.jpg" },
        ],
    },
    {
        companyId: "jet-za",
        name: "Jet",
        vertical: "clothing",
        industry: "Retail · Discount fashion",
        categoryLabel: "Fashion · Family value",
        location: "South Africa",
        websiteDomain: "jetonline.co.za",
        contact: { website: "https://www.jetonline.co.za" },
        tags: ["fashion", "family", "discount", "clothing"],
        shortDescription: "Family clothing, footwear, and homeware at sharp prices.",
        description:
            "Jet stores offer affordable fashion for the family. Browse jetonline.co.za or visit stores. Sarah answers range and delivery questions.",
        hours: stdHoursRetail,
        products: [
            { id: "jet-family", name: "Family clothing", description: "Men, women, and kids apparel.", price: "see catalogue", imagePath: "product-1.jpg" },
            { id: "jet-shoes", name: "Footwear", description: "School and casual shoes.", price: "see catalogue", imagePath: "product-2.jpg" },
            { id: "jet-home", name: "Homeware", description: "Basics for home.", price: "see catalogue", imagePath: "product-3.jpg" },
        ],
    },
    {
        companyId: "edgars-za",
        name: "Edgars",
        vertical: "clothing",
        industry: "Retail · Department store",
        categoryLabel: "Fashion · Beauty & apparel",
        location: "South Africa",
        websiteDomain: "edgars.co.za",
        contact: { website: "https://www.edgars.co.za" },
        tags: ["department store", "beauty", "fashion", "credit"],
        shortDescription: "Fashion, beauty, and homeware with store and online shopping.",
        description:
            "Edgars department stores carry fashion, beauty, and homeware with credit options where offered. edgars.co.za for current ranges. Sarah provides general service info.",
        hours: stdHoursRetail,
        products: [
            { id: "edg-fashion", name: "Fashion departments", description: "Ladies, mens, and kids fashion.", price: "varies", imagePath: "product-1.jpg" },
            { id: "edg-beauty", name: "Beauty", description: "Fragrance and cosmetics counters.", price: "varies", imagePath: "product-2.jpg" },
            { id: "edg-home", name: "Homeware", description: "Bedding and home accessories.", price: "varies", imagePath: "product-3.jpg" },
        ],
    },
    {
        companyId: "ackermans-za",
        name: "Ackermans",
        vertical: "clothing",
        industry: "Retail · Family value",
        categoryLabel: "Fashion · Kids & family",
        location: "South Africa",
        websiteDomain: "ackermans.co.za",
        contact: { website: "https://www.ackermans.co.za" },
        tags: ["kids", "baby", "family", "value fashion"],
        shortDescription: "Baby, kids, and family clothing with A+ rewards.",
        description:
            "Ackermans specialises in affordable family and babywear with stores nationwide. ackermans.co.za for online orders. Sarah helps with sizing policy and ranges.",
        hours: stdHoursRetail,
        products: [
            { id: "ack-baby", name: "Babywear", description: "Newborn and toddler essentials.", price: "catalogue", imagePath: "product-1.jpg" },
            { id: "ack-kids", name: "Kids schoolwear", description: "Uniforms and casual kids.", price: "catalogue", imagePath: "product-2.jpg" },
            { id: "ack-women", name: "Ladies basics", description: "Everyday women's apparel.", price: "catalogue", imagePath: "product-3.jpg" },
        ],
    },
    {
        companyId: "total-sports-za",
        name: "Total Sports",
        vertical: "clothing",
        industry: "Retail · Sporting goods",
        categoryLabel: "Sport · Footwear & gear",
        location: "South Africa",
        websiteDomain: "totalsports.co.za",
        contact: { website: "https://www.totalsports.co.za" },
        tags: ["sport", "sneakers", "training", "football"],
        shortDescription: "Sports footwear, apparel, and equipment from major brands.",
        description:
            "Total Sports retails sporting goods and branded footwear online and in malls. totalsports.co.za for stock indicators. Sarah helps find categories and store services.",
        hours: stdHoursRetail,
        products: [
            { id: "ts-run", name: "Running shoes", description: "Road and trail running footwear.", price: "from R…", imagePath: "product-1.jpg" },
            { id: "ts-football", name: "Football boots", description: "FG/AG boots and kits.", price: "from R…", imagePath: "product-2.jpg" },
            { id: "ts-training", name: "Training apparel", description: "Gym and team training wear.", price: "varies", imagePath: "product-3.jpg" },
        ],
    },
    {
        companyId: "studio-88-za",
        name: "Studio 88",
        vertical: "clothing",
        industry: "Retail · Sneakers & street",
        categoryLabel: "Sneakers · Street fashion",
        location: "South Africa",
        websiteDomain: "studio88.co.za",
        contact: { website: "https://www.studio88.co.za" },
        tags: ["sneakers", "streetwear", "youth", "footwear"],
        shortDescription: "Sneaker and street culture retail — online and stores.",
        description:
            "Studio 88 focuses on sneakers and street apparel with drops and mall stores. studio88.co.za for releases. Sarah explains how to shop online vs in-store.",
        hours: stdHoursRetail,
        products: [
            { id: "s88-sneakers", name: "Sneaker releases", description: "Lifestyle and performance sneakers.", price: "drop pricing", imagePath: "product-1.jpg" },
            { id: "s88-apparel", name: "Street apparel", description: "Hoodies, tees, and caps.", price: "varies", imagePath: "product-2.jpg" },
            { id: "s88-access", name: "Accessories", description: "Bags and socks.", price: "varies", imagePath: "product-3.jpg" },
        ],
    },
    // —— Hotels ——
    {
        companyId: "sun-city-za",
        name: "Sun City Resort",
        vertical: "hotels",
        industry: "Hospitality · Resort",
        categoryLabel: "Resort · Entertainment",
        location: "Sun City, North West, South Africa",
        address: "Sun City Resort, Rustenburg, North West",
        websiteDomain: "suncity.co.za",
        contact: { website: "https://www.suncity.co.za", phone: "+27 14 557 1000" },
        tags: ["resort", "casino", "golf", "family", "north west"],
        featured: true,
        shortDescription: "Resort hotels, golf, Waterworld, and entertainment complex.",
        description:
            "Sun City is a flagship resort with hotels, golf courses, water park, and events. Book at suncity.co.za. Sarah helps with accommodation categories and on-property experiences — not gambling advice.",
        hours: [{ day: "Resort", time: "24/7 · activity hours vary" }],
        products: [
            { id: "sc-stay", name: "Hotel stays", description: "Cabanas, Cascades, and Palace options.", price: "from rate card", imagePath: "product-1.jpg" },
            { id: "sc-golf", name: "Golf courses", description: "Gary Player Country Club and Lost City Golf.", price: "tee times", imagePath: "product-2.jpg" },
            { id: "sc-water", name: "Waterworld", description: "Family water park access.", price: "day tickets", imagePath: "product-3.jpg" },
        ],
    },
    {
        companyId: "legacy-hotels-za",
        name: "Legacy Hotels & Resorts",
        vertical: "hotels",
        industry: "Hospitality · Hotel group",
        categoryLabel: "Hotels · Collections",
        location: "Southern Africa",
        websiteDomain: "legacyhotels.co.za",
        contact: { website: "https://www.legacyhotels.co.za", phone: "+27 11 881 1585" },
        tags: ["hotels", "resorts", "conferences", "spa"],
        shortDescription: "Hotel collection across cities, safari, and coastal destinations.",
        description:
            "Legacy Hotels & Resorts operates multiple properties (city, safari lodge, coastal). legacyhotels.co.za for property list and bookings. Sarah orientates guests to property types.",
        hours: [{ day: "Reservations", time: "24/7 online" }],
        products: [
            { id: "leg-city", name: "City hotels", description: "Business and leisure city stays.", price: "per property", imagePath: "product-1.jpg" },
            { id: "leg-safari", name: "Safari lodges", description: "Game lodge experiences.", price: "per lodge", imagePath: "product-2.jpg" },
            { id: "leg-conf", name: "Conference venues", description: "Meetings and events packages.", price: "on quote", imagePath: "product-3.jpg" },
        ],
    },
    {
        companyId: "kingdom-hotel-za",
        name: "The Kingdom at Sun City",
        vertical: "hotels",
        industry: "Hospitality · Themed hotel",
        categoryLabel: "Hotel · Sun City",
        location: "Sun City, North West, South Africa",
        address: "Sun City Resort, Rustenburg, North West",
        websiteDomain: "suncity.co.za",
        contact: { website: "https://www.suncity.co.za/hotels/the-kingdom", phone: "+27 14 557 1000" },
        tags: ["hotel", "family", "sun city", "resort"],
        shortDescription: "Family-friendly themed hotel at Sun City with pool and resort access.",
        description:
            "The Kingdom is a family hotel at Sun City with themed architecture and resort amenities. Book via Sun City channels. Sarah explains room types and resort access.",
        hours: [{ day: "Front desk", time: "24/7" }],
        products: [
            { id: "kh-room", name: "Guest rooms", description: "Themed family rooms and suites.", price: "seasonal rates", imagePath: "product-1.jpg" },
            { id: "kh-dine", name: "On-site dining", description: "Restaurants at The Kingdom.", price: "menu pricing", imagePath: "product-2.jpg" },
            { id: "kh-resort", name: "Resort access", description: "Pools and Sun City facilities per package.", price: "package dependent", imagePath: "product-3.jpg" },
        ],
    },
];