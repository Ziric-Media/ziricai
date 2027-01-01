/**
 * Firestore multi-tenant schema constants.
 * All tenant data lives under companies/{companyId}/<subcollection>.
 */

export const ROOT = {
    COMPANIES: "companies",
    USERS: "users",
    /** Sarah App consumer profile (one doc per uid). */
    USER_PROFILES: "userProfiles",
    USER_PREFERENCES: "userPreferences",
    CONSUMER_FOLLOWS: "consumerFollows",
    /** Sarah App — personal assistant data under personalSarah/{uid}/… */
    PERSONAL_SARAH: "personalSarah",
    /** My Knowledge sections under personalKnowledge/{uid}/sections/… */
    PERSONAL_KNOWLEDGE: "personalKnowledge",
    PLATFORM: "platform",
};

/** Subcollections under personalKnowledge/{uid} */
export const PERSONAL_KNOWLEDGE_COLLECTIONS = {
    SECTIONS: "sections",
    DOCUMENTS: "documents",
    MEMORIES: "memories",
    SHARES: "shares",
    PROCESSING_JOBS: "processingJobs",
};

export const PERSONAL_SARAH_COLLECTIONS = {
    SESSIONS: "sessions",
    TASKS: "tasks",
    MEMORIES: "memories",
    /** SDP-01 — generated PDF deliverables (metadata; bytes in Storage or memory). */
    DELIVERABLES: "deliverables",
    /** STE-06 — consumer activity index for Personal Sarah context. */
    ACTIVITY: "activityEvents",
    /** Daily RS02 chat usage counters (personalSarah/{uid}/usage/{dayKey}). */
    USAGE: "usage",
    /** SARAH-COST-01 — per chat turn metering (doc id: pturn_…). */
    USAGE_TURNS: "usageTurns",
    /** SC-03 — Sarah Call session metadata and consent-gated transcripts. */
    CALLS: "calls",
    /** SL-04 — learner profile (doc id: current). */
    LEARNER_PROFILE: "learnerProfile",
    /** SL-04 — tutoring sessions (doc id: ls_…). */
    LEARNING_SESSIONS: "learningSessions",
    /** SL-04 — practice attempts. */
    LEARNING_ATTEMPTS: "learningAttempts",
    /** SL-04 — per-topic mastery (doc id: topicKey hash). */
    MASTERY_TOPICS: "masteryTopics",
};

/** Subcollections under companies/{companyId} */
export const TENANT_COLLECTIONS = {
    USERS: "users",
    ROLES: "roles",
    DEPARTMENTS: "departments",
    AI_EMPLOYEES: "aiEmployees",
    KNOWLEDGE_BASES: "knowledgeBases",
    CONVERSATIONS: "conversations",
    CONTACTS: "contacts",
    LEADS: "leads",
    CUSTOMERS: "customers",
    APPOINTMENTS: "appointments",
    DENTAL_PATIENTS: "dentalPatients",
    DENTAL_CLAIMS: "dentalClaims",
    DENTAL_SALES: "dentalSales",
    TASKS: "tasks",
    /** Company Portal Finance v1 — tenant business ledger (not subscription billing). */
    FINANCE_TRANSACTIONS: "financeTransactions",
    FINANCE_INVOICES: "financeInvoices",
    FINANCE_CATEGORIES: "financeCategories",
    /** Server-only dedupe ledger for retry-safe financial writes (doc id = hash(scope,key)). */
    FINANCE_IDEMPOTENCY_KEYS: "financeIdempotencyKeys",
    /** C1 — integration envelope publish dedupe (doc id = hash of idempotencyKey). */
    INTEGRATION_IDEMPOTENCY_KEYS: "integrationIdempotencyKeys",
    /** SF-02 F3b — tenant chart of accounts + manual journal entries */
    FINANCE_GL_ACCOUNTS: "financeGlAccounts",
    FINANCE_JOURNAL_ENTRIES: "financeJournalEntries",
    AUTOMATIONS: "automations",
    ANALYTICS: "analytics",
    EVENTS: "events",
    AUTOMATION_RUNS: "automationRuns",
    BILLING: "billing",
    SUBSCRIPTIONS: "subscriptions",
    INTEGRATIONS: "integrations",
    MESSAGES: "messages",
    MEMORIES: "memories",
    NOTIFICATIONS: "notifications",
    DOCUMENTS: "documents",
    FILES: "files",
    SETTINGS: "settings",
    PROVISIONING: "provisioning",
    MARKETPLACE: "marketplace",
    /** Tenant Industry Pack installation registry (metadata + references). */
    MARKETPLACE_INSTALLS: "marketplaceInstalls",
    /** Paid / granted pack entitlements (PORTAL-4C-6). */
    MARKETPLACE_ENTITLEMENTS: "marketplaceEntitlements",
    /** MC-U-4C — tenant support cases (Portal SoT; MC reads via platform API in 4D). */
    SUPPORT_CASES: "supportCases",
    SUPPORT_CASE_ACTIVITIES: "supportCaseActivities",
    /** PI-4F-3 — Sarah remediation audit trail (tenant-scoped). */
    SUPPORT_REMEDIATION_AUDITS: "supportRemediationAudits",
    /** Portal Sarah conversation sessions (tenant + user scoped). */
    SARAH_SESSIONS: "sarahSessions",
    /** EDU — minimised learner rows (school tenant). */
    SCHOOL_LEARNERS: "schoolLearners",
    /** EDU — parent/guardian ↔ learner links with verification status. */
    GUARDIAN_LINKS: "guardianLinks",
    /** EDU — staff decisions on guardian applications (audit). */
    GUARDIAN_AUDIT: "guardianAudit",
    /** EDU — learner admission applications (Stage 3). */
    ADMISSION_APPLICATIONS: "admissionApplications",
    /** EDU — audit trail for admission application changes. */
    ADMISSION_AUDIT: "admissionAudit",
    /** Sach Accounting — client relationship profiles (keyed by consumer uid). */
    SACH_CLIENT_PROFILES: "sachClientProfiles",
    /** Sach Accounting — structured service requests. */
    SACH_SERVICE_REQUESTS: "sachServiceRequests",
    /** Sach Accounting — service request audit. */
    SACH_SERVICE_AUDIT: "sachServiceAudit",
    /** Sarah BOS — commercial cycle (quote → verified pay → mobilise) per tenant. */
    BOS_COMMERCIAL_CYCLES: "bosCommercialCycles",
    /** Sarah BOS — Admin/human → module Sarah workforce instructions. */
    SARAH_WORKFORCE_INSTRUCTIONS: "sarahWorkforceInstructions",
};

/** Subcollections under companies/{companyId}/analytics (flat names for TenantRepository) */
export const ANALYTICS_SUBCOLLECTIONS = {
    /** Maps to analytics/daily/{date} */
    DAILY: "analyticsDaily",
    /** Maps to analytics/hourly/{hour} */
    HOURLY: "analyticsHourly",
    /** Maps to analytics/metrics/{docId} */
    METRICS: "analyticsMetrics",
};

/** Subcollections under companies/{companyId}/marketplace */
export const TENANT_MARKETPLACE = {
    INSTALLED: "installed",
};

/** Platform-level marketplace collections (under platform/marketplace/…) */
export const PLATFORM_MARKETPLACE = {
    ROOT: "marketplace",
    PACKS: "packs",
    REVIEWS: "reviews",
    RATINGS: "ratings",
};

/** Revenue Management System (R0+) — under platform/revenue/… */
export const PLATFORM_REVENUE = {
    ROOT: "revenue",
    PRICING_CATALOG: "pricingCatalog",
    REVENUE_LEDGER: "revenueLedger",
    REVENUE_CONFIG: "revenueConfig",
    LEGACY_ALIASES: "legacyPlanAliases",
};

export function platformRevenueLedgerPath() {
    return `${ROOT.PLATFORM}/${PLATFORM_REVENUE.ROOT}/${PLATFORM_REVENUE.REVENUE_LEDGER}`;
}

export function platformRevenueConfigPath() {
    return `${ROOT.PLATFORM}/${PLATFORM_REVENUE.ROOT}/${PLATFORM_REVENUE.REVENUE_CONFIG}`;
}

/** Sarah Network (U4+) — server writes only until rules ship */
export const SARAH_NETWORK = {
    ROOT: "sarahNetwork",
    REQUESTS: "requests",
    AUDIT: "audit",
};

export function sarahNetworkRequestPath(requestId) {
    return `${SARAH_NETWORK.ROOT}/${SARAH_NETWORK.REQUESTS}/${requestId}`;
}

export function sarahNetworkAuditPath(eventId) {
    return `${SARAH_NETWORK.ROOT}/${SARAH_NETWORK.AUDIT}/${eventId}`;
}

/** Sarah App consumer chat index (server writes only in C1). */
export const USER_CONVERSATIONS = {
    ROOT: "userConversations",
    MESSAGES: "messages",
    /** CH1 — conversation doc schemaVersion field value. */
    SCHEMA_VERSION: 1,
};

/** CH1 — logical Chat conversation types (CHAT-01 §3.2). */
export const CHAT_CONVERSATION_TYPES = {
    PERSON_TO_PERSON: "person_to_person",
    PERSON_TO_BUSINESS: "person_to_business",
    PERSON_TO_ORGANISATION: "person_to_organisation",
    PERSON_TO_SARAH: "person_to_sarah",
    GROUP_PERSONAL: "group_personal",
    GROUP_ORGANISATION: "group_organisation",
    AI_TO_AI: "ai_to_ai",
    HUMAN_ASSISTED: "human_assisted",
};

/** CH1 — handover state enum (CH6 implements transitions; stored from CH1). */
export const CHAT_HANDOVER_STATES = {
    AI_ACTIVE: "ai_active",
    HUMAN_REQUESTED: "human_requested",
    AWAITING_ASSIGNMENT: "awaiting_assignment",
    HUMAN_ASSIGNED: "human_assigned",
    HUMAN_ACTIVE: "human_active",
    AI_RESUME_PENDING: "ai_resume_pending",
    AI_ACTIVE_AGAIN: "ai_active_again",
    RESOLVED: "resolved",
    CLOSED: "closed",
};

/** Published discover snapshot (U6; constants only in C1). */
export const BUSINESS_DIRECTORY = {
    ROOT: "businessDirectory",
    SECTIONS: "sections",
};

/** SNET-01a — opaque Sarah Network identity (server writes only). See SNET_01a_SN_ID_ADR.md. */
export const NETWORK_ENTITIES = {
    ROOT: "networkEntities",
    /** Reverse index: doc id `{kind}__{refKey}` → { snId } (create-if-absent; idempotent mint). */
    REFS_ROOT: "networkRefs",
    SCHEMA_VERSION: 1,
};

export function networkEntityPath(snId) {
    return `${NETWORK_ENTITIES.ROOT}/${snId}`;
}

export function networkRefPath(refDocId) {
    return `${NETWORK_ENTITIES.REFS_ROOT}/${refDocId}`;
}

/**
 * SNET-02+ — flat top-level network collections (server writes only; client default-deny).
 * Doc ids are opaque ids owned by each module (grantId, requestId, snId, caseId …).
 */
export const NETWORK_COLLECTIONS = {
    CONSENT_GRANTS: "networkConsentGrants",
    REQUESTS: "networkRequests",
    REQUEST_AUDIT: "networkRequestAudit",
    RATE_EVENTS: "networkRateEvents",
    VERIFICATION_CASES: "networkVerificationCases",
    /** SNET-04 — evidence metadata (https URL / external reference) per verification case; no file storage. */
    VERIFICATION_EVIDENCE: "networkVerificationEvidence",
    AGENTS: "networkAgents",
    CONNECTIONS: "networkConnections",
    MODERATION_CASES: "networkModerationCases",
    ADMIN_AUDIT: "networkAdminAudit",
    /** Gate 5 — durable daily search counters (`day_YYYY-MM-DD`); no user identifiers. */
    SEARCH_STATS: "networkSearchStats",
    /** Gate 5 — subscriber notification event log (counts only; no fan-out, no recipient records). */
    SUBSCRIBER_EVENTS: "networkSubscriberEvents",
    /** Phase 2.0 — verification evidence file bytes: metadata doc per upload + base64 chunks (Firestore 1 MiB doc cap). */
    EVIDENCE_BLOBS: "networkEvidenceBlobs",
    EVIDENCE_BLOB_CHUNKS: "networkEvidenceBlobChunks",
    /** CHAT-01 — consumer chat attachment bytes (metadata + chunks); token-gated download. */
    CHAT_MEDIA_BLOBS: "networkChatMediaBlobs",
    CHAT_MEDIA_BLOB_CHUNKS: "networkChatMediaBlobChunks",
    /** CHAT-01 — upload tokens + attachment metadata (pending through ready). */
    CHAT_MEDIA_UPLOADS: "networkChatMediaUploads",
    /** Company Portal → Sarah Status posts (listed tenants). */
    STATUS_POSTS: "networkStatusPosts",
    /** Sarah App consumers — public Status timeline posts (image/video + reactions). */
    CONSUMER_STATUS_POSTS: "networkConsumerStatusPosts",
    CONSUMER_STATUS_POST_REACTIONS: "networkConsumerStatusPostReactions",
    CONSUMER_STATUS_COMMENTS: "networkConsumerStatusComments",
    STATUS_POST_REACTIONS: "networkStatusPostReactions",
    /** Aggregated presence metrics per companyId (views, reactions, leads). */
    PRESENCE_METRICS: "networkPresenceMetrics",
    /** Public Discover listing images (logo/cover); token-gated GET. */
    LISTING_MEDIA_UPLOADS: "networkListingMediaUploads",
    /** Discover — consumer star reviews + replies (per listed companyId). */
    TENANT_REVIEWS: "networkTenantReviews",
    TENANT_REVIEW_LIKES: "networkTenantReviewLikes",
    TENANT_REVIEW_REPLIES: "networkTenantReviewReplies",
    TENANT_REVIEW_STATS: "networkTenantReviewStats",
    TENANT_GALLERY_LIKES: "networkTenantGalleryLikes",
    TENANT_GALLERY_COMMENTS: "networkTenantGalleryComments",
    /** Phase 2.0 — per-recipient in-app notifications for subscriber events (consumer polls; marks read). */
    NOTIFICATIONS: "networkNotifications",
    /** Phase 2.0 — Mission Control search administration (category / synonym overrides; single doc `config`). */
    SEARCH_CONFIG: "networkSearchConfig",
    /** Phase 2.0 — platform RBAC: `{ uid, roles[] }` for Verification Officer, Search Admin, … (server-only). */
    PLATFORM_ROLES: "networkPlatformRoles",
    /** Phase 2.1 — consumer FCM/web push tokens (`consent` required for delivery). */
    PUSH_DEVICES: "networkPushDevices",
    /** SNA-01E — per-consumer global notification prefs (push + quiet hours). */
    CONSUMER_NOTIFICATION_PREFS: "networkConsumerNotificationPrefs",
    /** SN-02 — per-consumer network identity extension (handle visibility defaults; 1:1 with uid). */
    PERSON_PROFILES: "networkPersonProfiles",
    /** SN-02 — scoped delegate grants (person or org snId). */
    DELEGATIONS: "networkDelegations",
    /** RS02 — consumer Sarah subscription (sku + billing period). */
    CONSUMER_SUBSCRIPTIONS: "networkConsumerSubscriptions",
    CONSUMER_CHECKOUT_SESSIONS: "networkConsumerCheckoutSessions",
    /** RS02 — processed payment webhook event ids (idempotency). */
    CONSUMER_CHECKOUT_WEBHOOK_EVENTS: "networkConsumerCheckoutWebhookEvents",
    /** RS02 — immutable consumer payment records. */
    CONSUMER_PAYMENT_LEDGER: "networkConsumerPaymentLedger",
};

/**
 * REC-02+ — Sarah Recommendations (RS09). Server-write only; tenant-scoped by companyId on documents.
 */
export const RECOMMENDATION_COLLECTIONS = {
    OFFERINGS: "recOfferings",
    OFFERING_VERIFICATION_CASES: "recOfferingVerificationCases",
    CAMPAIGNS: "recCampaigns",
    CAMPAIGN_USAGE_PERIODS: "recCampaignUsagePeriods",
    PRESENTATION_EVENTS: "recPresentationEvents",
    ATTRIBUTION_EVENTS: "recAttributionEvents",
    RECOMMENDATION_REQUESTS: "recRecommendationRequests",
};

/** MC-PO — platform governance collections (server-only; Mission Control APIs). */
export const PLATFORM_GOVERNANCE = {
    /** Immutable-style event log (PII-minimized payloads). */
    EVENTS: "platformEvents",
    /** Daily aggregated counters keyed by UTC day + metric. */
    EVENT_DAILY: "platformEventDaily",
    CONSUMER_SAFETY_CASES: "platformConsumerSafetyCases",
    /** Safety signals (metadata + redacted excerpt; not full chat logs). */
    SAFETY_SIGNALS: "platformSafetySignals",
    /** ZiricAI-authored announcements (not org subscriber events). */
    ANNOUNCEMENTS: "platformAnnouncements",
    /** Daily Sarah App telemetry rollups. */
    APP_TELEMETRY_DAILY: "platformSarahAppTelemetryDaily",
    /** Durable Mission Control admin actions. */
    ADMIN_AUDIT: "platformAdminAudit",
    /** Sarah App News sponsored placements (flyer + sponsored story). */
    SARAH_NEWS_ADS: "sarahNewsAds",
    /** SEED-02 — ZiricAI-managed Status starter community accounts (MC index). */
    STATUS_SEED_ACCOUNTS: "statusSeedAccounts",
};

/** Optional future platform person link index. */
export const PERSON_LINKS = {
    ROOT: "personLinks",
};

export function userConversationPath(conversationId) {
    return `${USER_CONVERSATIONS.ROOT}/${conversationId}`;
}

export function userConversationMessagesCollectionPath(conversationId) {
    return `${userConversationPath(conversationId)}/${USER_CONVERSATIONS.MESSAGES}`;
}

export function userConversationMessagePath(conversationId, messageId) {
    return `${userConversationMessagesCollectionPath(conversationId)}/${messageId}`;
}

export function businessDirectoryPath(companyId) {
    return `${BUSINESS_DIRECTORY.ROOT}/${companyId}`;
}

/** Legacy root-level collections (Phase 1 migration — superadmin / server only) */
export const LEGACY_COLLECTIONS = {
    CUSTOMERS: "customers",
    AGENTS: "agents",
    KNOWLEDGE: "knowledge",
    CONVERSATIONS: "conversations",
    /** @deprecated B-MC-4e — Mission Control reads tenant operations APIs, not root analytics/. */
    ANALYTICS: "analytics",
    BILLING: "billing",
    MEMORIES: "memories",
};

export const PLATFORM_ROLES = {
    SUPERADMIN: "superadmin",
    COMPANY_ADMIN: "company_admin",
    MANAGER: "manager",
    AGENT: "agent",
    VIEWER: "viewer",
};

export const COMPANY_STATUS = {
    ACTIVE: "active",
    TRIAL: "trial",
    SUSPENDED: "suspended",
    ARCHIVED: "archived",
};

/**
 * Field definitions for documentation and validation helpers.
 * @type {Record<string, Record<string, string>>}
 */
export const FIELD_SCHEMA = {
    company: {
        id: "string",
        name: "string",
        industry: "string",
        /** Platform Intelligence segment — see docs/architecture/PLATFORM_INTELLIGENCE.md */
        organisationType: "string",
        sector: "string",
        subSector: "string",
        /** PI-4F-6 — production | pilot | test | gate */
        environment: "string",
        /** PI-4F-6 — participate in proactive health detection when true */
        proactiveMonitoring: "boolean",
        country: "string",
        region: "string",
        city: "string",
        plan: "string",
        status: "string",
        email: "string",
        phone: "string",
        website: "string",
        ownerUid: "string",
        ownerEmail: "string",
        /** @deprecated B-MC-5c-2d — use companies/{id}/integrations/whatsapp */
        whatsappNumber: "string",
        /** @deprecated B-MC-5c-2d — derived from integration.status in API responses */
        whatsappConnected: "boolean",
        /** @deprecated B-MC-5c-2d — use integration.businessAccountId */
        whatsappBusinessId: "string",
        /** @deprecated B-MC-5c-2d — webhook is global /webhook */
        whatsappWebhookUrl: "string",
        branding: "map",
        createdAt: "timestamp",
        updatedAt: "timestamp",
        provisionedAt: "timestamp",
    },
    tenantUser: {
        uid: "string",
        email: "string",
        fullName: "string",
        role: "string",
        departmentId: "string|null",
        status: "string",
        companyId: "string",
        createdAt: "timestamp",
        lastLogin: "timestamp",
    },
    customer: {
        phone: "string",
        name: "string",
        email: "string",
        companyId: "string",
        status: "string",
        leadScore: "number",
        tags: "array",
        channel: "string",
        assignedAiEmployee: "string|null",
        lastSeen: "timestamp",
        createdAt: "timestamp",
        updatedAt: "timestamp",
    },
    aiEmployee: {
        name: "string",
        role: "string",
        roleLabel: "string",
        model: "string",
        systemPrompt: "string",
        knowledgeBaseId: "string",
        status: "string",
        isDefault: "boolean",
        companyId: "string",
    },
    installedPack: {
        packId: "string",
        packName: "string",
        category: "string",
        companyId: "string",
        version: "string",
        status: "string",
        installedAt: "timestamp",
        updatedAt: "timestamp",
        installedBy: "string",
        installAttemptId: "string",
        customizations: "map",
        enabledIntegrations: "array",
        disabledIntegrations: "array",
        agentIds: "array",
        knowledgeDocIds: "array",
        workflowIds: "array",
        reportIds: "array",
        mergedKnowledgeTitles: "array",
        mergedWorkflowNames: "array",
        links: "map",
        lastError: "string|null",
        failedAt: "timestamp|null",
        installedCompletedAt: "timestamp|null",
    },
    integration: {
        id: "string",
        companyId: "string",
        channel: "string",
        provider: "string",
        phoneNumberId: "string",
        businessAccountId: "string|null",
        displayPhoneNumber: "string|null",
        status: "string",
        credentialsSource: "string|null",
        createdAt: "timestamp",
        updatedAt: "timestamp",
    },
    packVersion: {
        packId: "string",
        version: "string",
        template: "map",
        changelog: "array",
        publishedAt: "timestamp",
    },
    packReview: {
        packId: "string",
        companyId: "string",
        author: "string",
        rating: "number",
        title: "string",
        body: "string",
        createdAt: "timestamp",
    },
    packRating: {
        packId: "string",
        average: "number",
        count: "number",
        updatedAt: "timestamp",
    },
    conversation: {
        customerId: "string",
        channel: "string",
        status: "string",
        lastMessage: "string",
        assignedAgentId: "string|null",
        companyId: "string",
        updatedAt: "timestamp",
    },
    event: {
        id: "string",
        companyId: "string",
        type: "string",
        timestamp: "timestamp",
        actorId: "string|null",
        payload: "map",
        metadata: "map",
        expiresAt: "timestamp",
    },
    analyticsDaily: {
        date: "string",
        conversations: "number",
        leads: "number",
        appointments: "number",
        revenue: "number",
        updatedAt: "timestamp",
    },
    automationWorkflow: {
        id: "string",
        companyId: "string",
        name: "string",
        status: "string",
        trigger: "map",
        actions: "array",
        runs: "number",
        successCount: "number",
        updatedAt: "timestamp",
    },
    automationRun: {
        id: "string",
        workflowId: "string",
        eventType: "string",
        success: "boolean",
        startedAt: "timestamp",
        completedAt: "timestamp",
    },
};

/** Composite indexes required for common tenant queries (see firestore.indexes.json) */
export const INDEX_DEFINITIONS = [
    {
        collectionGroup: "customers",
        fields: [
            { fieldPath: "companyId", order: "ASCENDING" },
            { fieldPath: "lastSeen", order: "DESCENDING" },
        ],
    },
    {
        collectionGroup: "customers",
        fields: [
            { fieldPath: "companyId", order: "ASCENDING" },
            { fieldPath: "status", order: "ASCENDING" },
            { fieldPath: "lastSeen", order: "DESCENDING" },
        ],
    },
    {
        collectionGroup: "conversations",
        fields: [
            { fieldPath: "companyId", order: "ASCENDING" },
            { fieldPath: "updatedAt", order: "DESCENDING" },
        ],
    },
    {
        collectionGroup: "tasks",
        fields: [
            { fieldPath: "companyId", order: "ASCENDING" },
            { fieldPath: "status", order: "ASCENDING" },
            { fieldPath: "dueAt", order: "ASCENDING" },
        ],
    },
    {
        collectionGroup: "notifications",
        fields: [
            { fieldPath: "companyId", order: "ASCENDING" },
            { fieldPath: "read", order: "ASCENDING" },
            { fieldPath: "createdAt", order: "DESCENDING" },
        ],
    },
    {
        collectionGroup: "leads",
        fields: [
            { fieldPath: "companyId", order: "ASCENDING" },
            { fieldPath: "leadScore", order: "DESCENDING" },
        ],
    },
    {
        collectionGroup: "aiEmployees",
        fields: [
            { fieldPath: "companyId", order: "ASCENDING" },
            { fieldPath: "isDefault", order: "DESCENDING" },
        ],
    },
    {
        collectionGroup: "events",
        fields: [
            { fieldPath: "companyId", order: "ASCENDING" },
            { fieldPath: "timestamp", order: "DESCENDING" },
        ],
    },
    {
        collectionGroup: "events",
        fields: [
            { fieldPath: "companyId", order: "ASCENDING" },
            { fieldPath: "type", order: "ASCENDING" },
            { fieldPath: "timestamp", order: "DESCENDING" },
        ],
    },
    {
        collectionGroup: "automationRuns",
        fields: [
            { fieldPath: "companyId", order: "ASCENDING" },
            { fieldPath: "startedAt", order: "DESCENDING" },
        ],
    },
    {
        collectionGroup: "appointments",
        fields: [
            { fieldPath: "companyId", order: "ASCENDING" },
            { fieldPath: "status", order: "ASCENDING" },
            { fieldPath: "scheduledAt", order: "ASCENDING" },
        ],
    },
    {
        collectionGroup: "documents",
        fields: [
            { fieldPath: "companyId", order: "ASCENDING" },
            { fieldPath: "knowledgeBaseId", order: "ASCENDING" },
            { fieldPath: "updatedAt", order: "DESCENDING" },
        ],
    },
    {
        collectionGroup: "userConversations",
        fields: [
            { fieldPath: "userId", order: "ASCENDING" },
            { fieldPath: "lastMessageAt", order: "DESCENDING" },
        ],
    },
    {
        collectionGroup: "userConversations",
        fields: [
            { fieldPath: "personId", order: "ASCENDING" },
            { fieldPath: "companyId", order: "ASCENDING" },
        ],
    },
    {
        collectionGroup: "messages",
        fields: [{ fieldPath: "createdAt", order: "ASCENDING" }],
    },
];

export function companyPath(companyId) {
    return `${ROOT.COMPANIES}/${companyId}`;
}

export function tenantCollectionPath(companyId, collection) {
    return `${companyPath(companyId)}/${collection}`;
}

/** @deprecated Use tenantMarketplaceInstallPath — legacy path did not match Firestore rules. */
export function tenantMarketplaceInstalledPath(companyId, packId) {
    return tenantMarketplaceInstallPath(companyId, packId);
}

export function tenantMarketplaceInstallPath(companyId, packId) {
    return `${tenantCollectionPath(companyId, TENANT_COLLECTIONS.MARKETPLACE_INSTALLS)}/${packId}`;
}

/** Document path: companies/{companyId}/marketplaceEntitlements/{packId} */
export function tenantMarketplaceEntitlementPath(companyId, packId) {
    return `${tenantCollectionPath(companyId, TENANT_COLLECTIONS.MARKETPLACE_ENTITLEMENTS)}/${packId}`;
}

/** Collection path: platform/marketplace/packs/{packId}/versions */
export function platformPackVersionCollectionPath(packId) {
    return `${ROOT.PLATFORM}/${PLATFORM_MARKETPLACE.ROOT}/${PLATFORM_MARKETPLACE.PACKS}/${packId}/versions`;
}

/** Document path: platform/marketplace/packs/{packId}/versions/{version} */
export function platformPackVersionPath(packId, version) {
    return `${platformPackVersionCollectionPath(packId)}/${version}`;
}

/** Collection path: platform/marketplace/reviews */
export function platformMarketplaceReviewsCollectionPath() {
    return `${ROOT.PLATFORM}/${PLATFORM_MARKETPLACE.ROOT}/${PLATFORM_MARKETPLACE.REVIEWS}`;
}

/** Document path: platform/marketplace/reviews/{reviewId} */
export function platformReviewPath(reviewId) {
    return `${platformMarketplaceReviewsCollectionPath()}/${reviewId}`;
}

/** Document path: platform/marketplace/ratings/{packId} */
export function platformRatingPath(packId) {
    return `${ROOT.PLATFORM}/${PLATFORM_MARKETPLACE.ROOT}/${PLATFORM_MARKETPLACE.RATINGS}/${packId}`;
}

/**
 * Mission Control Sarah operator sessions (platform-scoped, not tenant data).
 * Firestore document paths must have an even number of segments:
 * platform / missionControl / sarahSessions / {sessionId}
 */
export const PLATFORM_SARAH = {
    ROOT_DOC: "missionControl",
    SESSIONS: "sarahSessions",
};

/** Collection path (3 segments): platform/missionControl/sarahSessions */
export function platformSarahSessionsCollectionPath() {
    return `${ROOT.PLATFORM}/${PLATFORM_SARAH.ROOT_DOC}/${PLATFORM_SARAH.SESSIONS}`;
}

/** Document path (4 segments) */
export function platformSarahSessionPath(sessionId) {
    return `${platformSarahSessionsCollectionPath()}/${sessionId}`;
}

/** Platform onboarding wizard sessions (CORPORATE-P0-2c). */
export const PLATFORM_ONBOARDING = {
    SESSIONS: "onboardingSessions",
};

export function platformOnboardingSessionsCollectionPath() {
    return `${ROOT.PLATFORM}/${PLATFORM_ONBOARDING.SESSIONS}`;
}

export function platformOnboardingSessionPath(sessionId) {
    return `${platformOnboardingSessionsCollectionPath()}/${sessionId}`;
}

/** Platform WhatsApp test/production number pool (Mission Control onboarding). */
export const PLATFORM_WHATSAPP_POOL = {
    ROOT: "whatsapp",
    NUMBERS: "numbers",
};

/** Collection path: platform/whatsapp/numbers */
export function platformWhatsAppNumbersCollectionPath() {
    return `${ROOT.PLATFORM}/${PLATFORM_WHATSAPP_POOL.ROOT}/${PLATFORM_WHATSAPP_POOL.NUMBERS}`;
}

/** Document path: platform/whatsapp/numbers/{numberId} */
export function platformWhatsAppNumberPath(numberId) {
    return `${platformWhatsAppNumbersCollectionPath()}/${numberId}`;
}

/** Platform Intelligence — communication events & rollups (PI-4A+). */
export const PLATFORM_INTELLIGENCE = {
    ROOT_DOC: "intelligence",
    MESSAGE_EVENTS: "messageEvents",
    ROLLUP_DAILY: "rollupDaily",
    DAILY_IDENTITY: "dailyIdentity",
    CHANNEL_IDENTITIES: "channelIdentities",
    END_USERS: "endUsers",
    DAILY_PLATFORM_USER: "dailyPlatformUser",
    ROLLUP_USER_DAILY: "rollupUserDaily",
    ROLLUP_DIMENSIONAL: "rollupDimensional",
    PERIOD_CLAIMS: "periodClaims",
};

export function platformIntelligenceMessageEventPath(eventId) {
    return `${ROOT.PLATFORM}/${PLATFORM_INTELLIGENCE.ROOT_DOC}/${PLATFORM_INTELLIGENCE.MESSAGE_EVENTS}/${eventId}`;
}

export function platformIntelligenceRollupDailyCollectionPath() {
    return `${ROOT.PLATFORM}/${PLATFORM_INTELLIGENCE.ROOT_DOC}/${PLATFORM_INTELLIGENCE.ROLLUP_DAILY}`;
}

export function platformIntelligenceRollupDailyPath(rollupDocId) {
    return `${platformIntelligenceRollupDailyCollectionPath()}/${rollupDocId}`;
}

export function platformIntelligenceDailyIdentityPath(identityDocId) {
    return `${ROOT.PLATFORM}/${PLATFORM_INTELLIGENCE.ROOT_DOC}/${PLATFORM_INTELLIGENCE.DAILY_IDENTITY}/${identityDocId}`;
}

export function platformIntelligenceChannelIdentityPath(docId) {
    return `${ROOT.PLATFORM}/${PLATFORM_INTELLIGENCE.ROOT_DOC}/${PLATFORM_INTELLIGENCE.CHANNEL_IDENTITIES}/${docId}`;
}

export function platformIntelligenceEndUserPath(platformUserId) {
    return `${ROOT.PLATFORM}/${PLATFORM_INTELLIGENCE.ROOT_DOC}/${PLATFORM_INTELLIGENCE.END_USERS}/${platformUserId}`;
}

export function platformIntelligenceDailyPlatformUserPath(docId) {
    return `${ROOT.PLATFORM}/${PLATFORM_INTELLIGENCE.ROOT_DOC}/${PLATFORM_INTELLIGENCE.DAILY_PLATFORM_USER}/${docId}`;
}

export function platformIntelligenceRollupUserDailyPath(docId) {
    return `${ROOT.PLATFORM}/${PLATFORM_INTELLIGENCE.ROOT_DOC}/${PLATFORM_INTELLIGENCE.ROLLUP_USER_DAILY}/${docId}`;
}

export function platformIntelligenceDimensionalRollupCollectionPath() {
    return `${ROOT.PLATFORM}/${PLATFORM_INTELLIGENCE.ROOT_DOC}/${PLATFORM_INTELLIGENCE.ROLLUP_DIMENSIONAL}`;
}

export function platformIntelligencePeriodClaimPath(claimId) {
    const safe = String(claimId || "unknown").replace(/[/\\]/g, "_");
    return `${ROOT.PLATFORM}/${PLATFORM_INTELLIGENCE.ROOT_DOC}/${PLATFORM_INTELLIGENCE.PERIOD_CLAIMS}/${safe}`;
}

/** Platform-wide rollup bucket (not a tenant). */
export const PLATFORM_INTELLIGENCE_PLATFORM_COMPANY_ID = "__platform__";

/** SWI-M1 — Sarah World Intelligence Memory (platform-scoped, no PII). */
export const PLATFORM_SARAH_WORLD_MEMORY = {
    ROOT_DOC: "sarahWorldMemory",
    OBSERVATIONS: "observations",
    ENTITIES: "entities",
    TIMELINE: "timeline",
    GRAPH: "graphEdges",
    TRENDS: "trends",
};

export function platformSarahWorldMemoryObservationsCollectionPath() {
    return `${ROOT.PLATFORM}/${PLATFORM_SARAH_WORLD_MEMORY.ROOT_DOC}/${PLATFORM_SARAH_WORLD_MEMORY.OBSERVATIONS}`;
}

export function platformSarahWorldMemoryObservationPath(subjectKey) {
    const safe = String(subjectKey || "unknown").replace(/[/\\]/g, "_");
    return `${platformSarahWorldMemoryObservationsCollectionPath()}/${safe}`;
}

export function platformSarahWorldMemoryEntitiesCollectionPath() {
    return `${ROOT.PLATFORM}/${PLATFORM_SARAH_WORLD_MEMORY.ROOT_DOC}/${PLATFORM_SARAH_WORLD_MEMORY.ENTITIES}`;
}

export function platformSarahWorldMemoryEntityPath(entityId) {
    const safe = String(entityId || "unknown").replace(/[/\\]/g, "_");
    return `${platformSarahWorldMemoryEntitiesCollectionPath()}/${safe}`;
}

export function platformSarahWorldMemoryTimelineCollectionPath() {
    return `${ROOT.PLATFORM}/${PLATFORM_SARAH_WORLD_MEMORY.ROOT_DOC}/${PLATFORM_SARAH_WORLD_MEMORY.TIMELINE}`;
}

export function platformSarahWorldMemoryTimelinePath(timelineId) {
    const safe = String(timelineId || "unknown").replace(/[/\\]/g, "_");
    return `${platformSarahWorldMemoryTimelineCollectionPath()}/${safe}`;
}

export function platformSarahWorldMemoryGraphCollectionPath() {
    return `${ROOT.PLATFORM}/${PLATFORM_SARAH_WORLD_MEMORY.ROOT_DOC}/${PLATFORM_SARAH_WORLD_MEMORY.GRAPH}`;
}

export function platformSarahWorldMemoryGraphEdgePath(edgeId) {
    const safe = String(edgeId || "unknown").replace(/[/\\]/g, "_");
    return `${platformSarahWorldMemoryGraphCollectionPath()}/${safe}`;
}

export function platformSarahWorldMemoryTrendsCollectionPath() {
    return `${ROOT.PLATFORM}/${PLATFORM_SARAH_WORLD_MEMORY.ROOT_DOC}/${PLATFORM_SARAH_WORLD_MEMORY.TRENDS}`;
}

export function platformSarahWorldMemoryTrendPath(trendId) {
    const safe = String(trendId || "unknown").replace(/[/\\]/g, "_");
    return `${platformSarahWorldMemoryTrendsCollectionPath()}/${safe}`;
}
