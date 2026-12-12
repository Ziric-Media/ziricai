import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import multer from "multer";

import {
    parseUploadedFile,
    saveKnowledgeDocument,
    updateKnowledgeDocument,
    listKnowledgeDocuments,
    deleteKnowledgeDocument,
    resolveWriteKnowledgeBaseId,
} from "../services/tenants/knowledgeService.js";
import {
    listAiEmployees,
    getAiEmployee,
    createAiEmployee,
    updateAiEmployee,
    deleteAiEmployee,
    getDefaultAiEmployee,
} from "../services/tenants/aiEmployeeService.js";
import {
    getConversation,
    listConversations,
} from "../services/conversationService.js";
import { getStorageAdapter, getConfiguredStorageBackend, getStorageFallbackReason, hasAdminCredentials } from "../services/storage/storageAdapter.js";
import { seedDemoCustomersIfEmpty } from "../services/storage/seedDemoCustomers.js";
import { seedDemoTenantsIfMissing } from "../services/storage/seedDemoTenants.js";
import { seedCentralMotorsPilotIfEnabled } from "../services/storage/seedCentralMotorsPilot.js";
import { seedCustomerOpsDemoIfEmpty } from "../services/storage/seedCustomerOpsDemo.js";
import {
    listCustomers,
    getCustomerProfile,
    updateCustomer,
    addNote,
    addTask,
    updateTask,
    deleteNote,
    getTimeline,
    normalizePhone,
} from "../services/customerService.js";
import { getQueueStats, initQueue } from "../services/queue/jobQueue.js";
import { startMessageWorker } from "../services/queue/workers/messageWorker.js";
import { isWhatsAppDevMode } from "../services/integrations/metaWhatsAppErrors.js";
import { logRailwayEnvDiagnostics } from "../services/env/startupEnv.js";
import { evaluatePlatformStorageHealth } from "../services/env/productionSecurityInvariants.js";
import { isFirebaseTokenVerificationReady } from "../services/auth/authService.js";
import {
    getPlatformMetrics,
    getPlatformActivity,
    getTenantMissionMetrics,
    getPrimaryTenantMissionMetrics,
    PRIMARY_MISSION_TENANT_ID,
} from "../services/operations/platformOperations.js";
import {
    getTenantAnalyticsTimeSeries,
    parseTimeSeriesQuery,
    TimeSeriesValidationError,
} from "../services/operations/tenantTimeSeries.js";
import {
    getPlatformDashboard,
    parsePlatformDashboardQuery,
    PlatformDashboardValidationError,
} from "../services/operations/platformDashboardService.js";
import { getPlatformIntelligence } from "../services/platformIntelligence/getPlatformIntelligence.js";
import {
    getPlatformExecutiveOverview,
    getPlatformBillingConsole,
    getPlatformIntegrationsBoard,
    getPlatformAnalyticsOverview,
    getPlatformSupportCases,
    getPlatformSupportEscalations,
    getPlatformSupportOperations,
    getPlatformSupportOperationDetail,
    getPlatformSupportAttention,
} from "../services/operations/platformMissionControlService.js";
import {
    listWorkflows,
    getWorkflow,
    createWorkflow,
    updateWorkflow,
    deleteWorkflow,
    duplicateWorkflow,
    publishWorkflow,
    rollbackWorkflow,
    listTemplates,
    installTemplate,
} from "../services/workflows/workflowService.js";
import {
    getPortalCompanyAsync,
    updatePortalBranding,
    getPortalTeamAsync,
    getPortalNotificationsAsync,
    getPortalActivityAsync,
    allowPortalDemoFallback,
    getPortalUsage,
    getPortalDashboard,
    PORTAL_DEMO_NOTIFICATIONS,
} from "../services/portal/portalDemo.js";
import { getPortalHub, getWorkspaceSnapshot } from "../services/portal/portalDataHub.js";
import {
    getCompany,
    createCompany,
    updateCompany,
    suspendCompany,
    archiveCompany,
    saveCompanyBranding,
    saveCompanyGeneralSettings,
    listAllCompaniesFromStorage,
    enrichCompanyIntegrationStatus,
    platformCompanyDirectorySource,
    updatePlatformCompanyAdmin,
    deleteCompanyRecord,
    activateCompany,
    assertAllowedCompanyStatus,
} from "../services/tenants/companyService.js";
import {
    listDepartments,
    createDepartment,
    updateDepartment,
    deleteDepartment,
} from "../services/tenants/departmentService.js";
import {
    listTeamMembers,
    inviteTeamMember,
    updateTeamMemberRole,
} from "../services/tenants/userService.js";
import { createTeamMemberProfile } from "../services/tenants/teamMemberService.js";
import { mapTeamRosterForRole } from "../services/tenants/teamRosterAccess.js";
import {
    provisionCompany,
    provisionAgent,
    getCompanyLinks,
} from "../services/platform/provisioningService.js";
import { provisionOperatorTenant } from "../services/platform/operatorTenantProvisionService.js";
import {
    listWhatsAppPoolNumbers,
    upsertWhatsAppPoolNumber,
    assignWhatsAppPoolNumberToCompany,
    releaseWhatsAppPoolNumber,
    ensureEnvSeedNumber,
} from "../services/platform/whatsappNumberPoolService.js";
import { buildWhatsAppReconciliationReport } from "../services/platform/reconcileWhatsAppPhoneAssignments.js";
import { scanWhatsAppGatewayProjectionDrift } from "../services/platform/whatsappGatewayRecovery.js";
import {
    evaluateCompanyWhatsAppReadiness,
    evaluatePlatformWhatsAppGatewayHealth,
} from "../services/platform/whatsappGatewayReadinessService.js";
import {
    simulateInboundRoutingProbe,
    simulateOutboundRegistryProbe,
    isLiveWhatsAppProbeAuthorized,
} from "../services/platform/whatsappGatewayProbeService.js";
import {
    getCustomerMarketplaceCatalog,
    getInstalledPacks,
    getCustomerPackDetail,
    checkForUpdates,
    applyUpdate,
    runInstallWizard,
} from "../services/platform/industryPackService.js";
import {
    getPublicPackRating,
    listPublicPackReviews,
    MarketplacePackNotFoundError,
} from "../services/platform/marketplaceReviewReadService.js";
import { listMarketplaceInstallLifecycle } from "../services/platform/marketplaceInstallLifecycle.js";
import {
    submitMarketplacePackReview,
    mapMarketplaceReviewSubmitHttpStatus,
} from "../services/platform/marketplaceReviewService.js";
import { MarketplaceInstallError, INSTALL_IN_PROGRESS } from "../services/platform/marketplaceInstallErrors.js";
import { seedPackVersions } from "../services/platform/marketplaceVersioning.js";
import {
    listSupervisorReviews,
    getSupervisorSummary,
} from "../services/intelligence/aiSupervisor.js";
import {
    startOnboarding,
    completeOnboardingStep,
    assertOnboardingSessionAccess,
    provisionOnboarding,
    listOnboardingIndustries,
    getOnboardingSession,
    assertOnboardingSessionOwner,
    getWhatsAppConfig,
    slugifyCompanyName,
} from "../services/platform/onboardingService.js";
import { completeOnboarding } from "../services/platform/onboardingOrchestrator.js";
import { getAllPlans, getPlan, checkPlanLimit } from "../services/platform/billingPlans.js";
import { getCommandCenterDashboard } from "../services/operations/commandCenterService.js";
import { attachTenantContext, requireTenantScope, requireAuthenticatedTenantMember } from "../services/core/tenantContext.js";
import { resolveAuthFromRequest, tryEnsureOwnerProfileForAuthenticatedUser } from "../services/auth/authService.js";
import { trackSession, invalidateSession, buildSessionResponse } from "../services/auth/sessionService.js";
import { checkPermission } from "../services/auth/permissionsService.js";
import { resolveMarketplacePaymentBypass } from "../services/platform/marketplaceAuth.js";
import { requirePlatformAccess } from "../services/auth/platformAuth.js";
import { requireFirebaseAuth } from "../services/auth/requireFirebaseAuth.js";
import { validateCompanyIdParam, requireBodyFields, isValidCompanyId } from "../services/auth/validateInput.js";
import { authRateLimit } from "../services/auth/authRateLimiter.js";
import { auditLog } from "../services/audit/auditLog.js";
import { isDemoTenant } from "../services/core/dataMode.js";
import { assertSarahChatAccess } from "../services/sarah/sarahAuth.js";
import { buildSarahContext } from "../services/sarah/sarahContext.js";
import { handleSarahChat } from "../services/sarah/sarahOrchestrator.js";
import { mountSarahSessionHttpRoutes } from "../services/sarah/sarahSessionRoutes.js";
import { getToolsForContext } from "../services/sarah/toolRegistry.js";
import { initSarahTools } from "../services/sarah/tools/index.js";
import {
    searchKnowledge,
    getKnowledgeStats,
    getPlatformKnowledgeSummary,
    getRelatedEntries,
} from "../services/knowledge/platformKnowledgeLoader.js";
import {
    getPlatformWhatsAppIntegration,
    getPlatformWhatsAppIntegrationWithReadiness,
    getWhatsAppIntegration,
} from "../services/tenants/integrationService.js";
import {
    registerPlatformWhatsAppIntegration,
    configurePlatformWhatsAppIntegration,
    activatePlatformWhatsAppIntegration,
    deactivatePlatformWhatsAppIntegration,
} from "../services/tenants/platformWhatsAppIntegrationService.js";
import {
    initIntegrationHub,
    mountIntegrationRoutes,
    handleWhatsAppWebhook,
} from "../services/integrations/integrationHub.js";
import { isMetaWebhookPath, normalizeWebhookPath } from "../services/integrations/metaWebhook.js";
import { initEventSystem } from "../services/events/index.js";
import { applyApiVersionHeader } from "../services/api/routeRegistry.js";
import { mountCustomerOpsRoutes } from "../services/api/customerOpsRoutes.js";
import { mountConsumerRoutes } from "../services/api/consumerRoutes.js";
import { mountPublicGeoRoutes } from "../services/api/publicGeoRoutes.js";
import { mountProfilePhotoRoutes } from "../services/api/profilePhotoRoutes.js";
import { mountRevenueRoutes } from "../services/api/revenueRoutes.js";
import { mountPlatformRevenueRoutes } from "../services/api/platformRevenueRoutes.js";
import { mountPlatformGovernanceRoutes } from "../services/api/platformGovernanceRoutes.js";
import { mountSarahNetworkRoutes } from "../services/api/sarahNetworkRoutes.js";
import { mountNetworkEntityRoutes } from "../services/api/networkEntityRoutes.js";
import { mountNetworkListingRoutes } from "../services/api/networkListingRoutes.js";
import { mountNetworkVerificationRoutes } from "../services/api/networkVerificationRoutes.js";
import { mountRecommendationRoutes } from "../services/api/recommendationRoutes.js";
import { mountNetworkSearchRoutes } from "../services/api/networkSearchRoutes.js";
import { mountNetworkAgentRoutes } from "../services/api/networkAgentRoutes.js";
import { mountNetworkConnectionRoutes } from "../services/api/networkConnectionRoutes.js";
import { mountNetworkPlatformRoutes } from "../services/api/networkPlatformRoutes.js";
import { mountNetworkTrustRoutes } from "../services/api/networkTrustRoutes.js";
import { mountNetworkPresenceRoutes } from "../services/api/networkPresenceRoutes.js";
import { mountNetworkPersonRoutes } from "../services/api/networkPersonRoutes.js";
import { mountEducationRoutes } from "../services/api/educationRoutes.js";
import { mountPlatformEducationRoutes } from "../services/api/platformEducationRoutes.js";
import { mountSachAccountingRoutes } from "../services/api/sachAccountingRoutes.js";
import { mountUserConversationRoutes } from "../services/api/userConversationRoutes.js";
import { mountChatPersonRoutes } from "../services/api/chatPersonRoutes.js";
import { mountChatGroupRoutes } from "../services/api/chatGroupRoutes.js";
import { mountChatIndexRoutes } from "../services/api/chatIndexRoutes.js";
import { mountChatHandoverRoutes } from "../services/api/chatHandoverRoutes.js";
import { mountChatWorkRoutes } from "../services/api/chatWorkRoutes.js";
import { mountChatUxRoutes } from "../services/api/chatUxRoutes.js";
import { mountDealerImageRoutes } from "../services/api/dealerImageRoutes.js";
import { mountPersonalSarahRoutes } from "../services/api/personalSarahRoutes.js";
import { mountSarahCallRoutes } from "../services/api/sarahCallRoutes.js";
import { mountPersonalKnowledgeRoutes } from "../services/api/personalKnowledgeRoutes.js";
import { mountAutomotiveRoutes } from "../services/api/automotiveRoutes.js";
import { mountFinanceAcceptanceRoutes } from "../services/api/financeAcceptanceRoutes.js";
import { isFinanceAcceptanceRuntimeActive } from "../services/auth/financeAcceptanceMode.js";
import { seedFinanceAcceptanceTenantIfNeeded } from "../services/finance/financeAcceptanceSeed.js";
import { mountIntegrationRoutesForStartup } from "../services/env/isolatedStartup.js";
import { getDashboardSnapshot, getPopularQuestionsSnapshot } from "../services/analytics/dashboardService.js";
import { listEvents } from "../services/events/eventStore.js";
import {
    listWorkflows as listRegistryWorkflows,
    upsertWorkflow,
    getWorkflow as getRegistryWorkflow,
} from "../services/automation/workflowRegistry.js";
import { runWorkflow, listAutomationRuns } from "../services/automation/automationEngine.js";
import { createEvent, EventTypes } from "../services/events/eventTypes.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
});

async function platformHealthHandler(req, res) {
    try {
        const adapter = await getStorageAdapter();
        const configured = process.env.STORAGE_BACKEND || getConfiguredStorageBackend();
        const storageFallback = getStorageFallbackReason() || null;
        const storageState = evaluatePlatformStorageHealth({
            nodeEnv: process.env.NODE_ENV,
            adapterName: adapter.name,
            storageConfigured: configured,
            storageFallback,
            firestoreAdmin: hasAdminCredentials(),
        });
        res.json({
            status: storageState.platformStatus,
            storageHealth: storageState.storageHealth,
            storageDegradedReasons: storageState.storageDegradedReasons.length
                ? storageState.storageDegradedReasons
                : undefined,
            whatsapp: Boolean(process.env.PHONE_NUMBER_ID && process.env.WHATSAPP_TOKEN),
            verifyTokenSet: Boolean(
                process.env.VERIFY_TOKEN ||
                    process.env.WHATSAPP_VERIFY_TOKEN ||
                    process.env.WEBHOOK_VERIFY_TOKEN
            ),
            metaAppSecretSet: Boolean(process.env.META_APP_SECRET || process.env.APP_SECRET),
            whatsappDevMode: isWhatsAppDevMode(),
            defaultCompanyIdSet: Boolean(process.env.DEFAULT_COMPANY_ID),
            phoneNumberIdSuffix: process.env.PHONE_NUMBER_ID
                ? `***${String(process.env.PHONE_NUMBER_ID).slice(-4)}`
                : null,
            openai: Boolean(process.env.OPENAI_API_KEY),
            storage: adapter.name,
            storageConfigured: configured,
            firestoreAdmin: hasAdminCredentials(),
            firebaseTokenVerify: isFirebaseTokenVerificationReady(),
            firebaseDatabaseId: process.env.FIREBASE_DATABASE_ID || "default",
            storageFallback,
            firebaseProjectId: process.env.FIREBASE_PROJECT_ID || "ziricai",
            queue: await getQueueStats(),
            tenantScopeEnforcement: (process.env.TENANT_SCOPE_ENFORCEMENT || "lax").toLowerCase(),
            timestamp: new Date().toISOString(),
        });
    } catch (err) {
        res.status(503).json({
            status: "starting",
            error: err.message,
            timestamp: new Date().toISOString(),
        });
    }
}

function publicHealthHandler(req, res) {
    res.json({
        status: "ok",
        timestamp: new Date().toISOString(),
    });
}

export function createHealthHandler() {
    return publicHealthHandler;
}

export async function setupApp(app) {

/** CORS for multi-site static frontends (marketing / app / admin). */
app.use((req, res, next) => {
    const allowed = [
        process.env.MARKETING_BASE_URL,
        process.env.APP_BASE_URL,
        process.env.ADMIN_BASE_URL,
        process.env.ZIRICAI_ROOT_URL,
        process.env.RAILWAY_PUBLIC_DOMAIN && `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`,
        'https://marketing.ziricai.com',
        'https://app.ziricai.com',
        'https://admin.ziricai.com',
        'https://ziricai.com',
        'https://www.ziricai.com',
        'https://ziricai-production.up.railway.app',
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'https://sarah.ziricai.com',
        'https://ziricai-sarah.netlify.app',
    ].filter(Boolean);
    const origin = req.get('origin');
    if (origin && (allowed.some((o) => origin.startsWith(o.replace(/\/$/, ''))) || process.env.NODE_ENV !== 'production')) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Platform-Api-Key, X-Company-Id');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
});

function isPaystackRevenueWebhookPath(path) {
    return path === "/api/revenue/webhooks/paystack";
}

function isStripeRevenueWebhookPath(path) {
    return path === "/api/revenue/webhooks/stripe";
}

/** Capture raw webhook bytes before JSON parsing (HMAC signature verification). */
app.use((req, res, next) => {
    const path = normalizeWebhookPath(req);
    const needsRaw =
        req.method === "POST" &&
        (isMetaWebhookPath(path) || isPaystackRevenueWebhookPath(path) || isStripeRevenueWebhookPath(path));
    if (!needsRaw) {
        return next();
    }

    express.raw({
        type: "application/json",
        limit: "2mb",
        verify: (_req, _res, buf) => {
            _req.rawBody = Buffer.from(buf);
        },
    })(req, res, (err) => {
        if (err) return next(err);
        const raw = req.rawBody || (Buffer.isBuffer(req.body) ? req.body : null);
        if (raw) {
            req.rawBody = Buffer.isBuffer(raw) ? raw : Buffer.from(String(raw));
            try {
                req.body = JSON.parse(req.rawBody.toString("utf8"));
            } catch {
                req.body = {};
            }
        }
        next();
    });
});

app.use((req, res, next) => {
    if (req.rawBody) return next();
    const isListingMediaPut =
        req.method === "PUT" &&
        /\/api\/network\/v1\/orgs\/[^/]+\/listing\/media-uploads\/[^/]+$/i.test(String(req.path || req.url || ""));
    const isVerificationEvidencePut =
        req.method === "PUT" &&
        /\/verification\/evidence-uploads\/[^/]+$/i.test(String(req.path || req.url || ""));
    if (isListingMediaPut || isVerificationEvidencePut) return next();
    express.json()(req, res, next);
});

/** Cache static assets in production (HTML stays fresh). */
app.use((req, res, next) => {
    if (process.env.NODE_ENV === "production" && req.method === "GET") {
        const ext = path.extname(req.path).toLowerCase();
        if ([".js", ".css", ".svg", ".png", ".jpg", ".webp", ".woff2"].includes(ext)) {
            res.setHeader("Cache-Control", "public, max-age=86400, immutable");
        }
    }
    next();
});

/** Multi-site static assets (marketing / app / admin) + legacy root fallback. */
app.use(express.static(path.join(ROOT, 'marketing')));
app.use('/app', express.static(path.join(ROOT, 'app')));
app.use('/admin', express.static(path.join(ROOT, 'admin')));
app.use('/users', express.static(path.join(ROOT, 'users')));
app.use(express.static(ROOT));
app.use(attachTenantContext());
app.use(applyApiVersionHeader());

app.use((req, res, next) => {
    const ua = req.get("user-agent") || "(no user-agent)";
    console.log("==================================");
    console.log(`${req.method} ${req.url}`);
    console.log(new Date().toLocaleString());
    console.log("[request] User-Agent:", ua);
    next();
});

/** Legacy HTML entry points → new site structure */
app.get("/ziricai.html", (req, res) => res.redirect(301, "/"));
app.get("/index.html", (req, res) => res.redirect(301, "/"));
app.get("/privacy", (req, res) => res.sendFile(path.join(ROOT, "marketing", "privacy.html")));
app.get("/privacy-policy", (req, res) => res.redirect(301, "/privacy"));
app.get("/company-portal.html", (req, res) => {
    const qs = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
    res.redirect(301, `/app/${qs}`);
});
app.get("/ziric-superadmin-console.html", (req, res) => res.redirect(301, "/admin/"));
app.get("/onboarding.html", (req, res) => res.redirect(301, "/#start"));

/** Auth — current session profile */
app.get("/api/auth/session", attachTenantContext(), async (req, res) => {
    try {
        let auth = await resolveAuthFromRequest(req);
        if (!auth.uid) {
            return res.status(401).json({ error: "Authentication required", code: "UNAUTHORIZED" });
        }
        if (!auth.profile) {
            const linkedProfile = await tryEnsureOwnerProfileForAuthenticatedUser(auth.uid, auth.email);
            if (linkedProfile) {
                auth = {
                    ...auth,
                    profile: linkedProfile,
                    role: linkedProfile.role || auth.role,
                    email: auth.email || linkedProfile.email || null,
                };
            }
        }
        const sessionCompanyId =
            req.query?.companyId ||
            req.query?.company ||
            auth.profile?.companyId ||
            auth.profile?.company ||
            null;
        if (auth.uid && sessionCompanyId && !auth.isSuperAdmin) {
            const { getTenantMembership } = await import("../services/auth/authService.js");
            const membership = await getTenantMembership(auth.uid, String(sessionCompanyId));
            if (membership?.role) {
                auth = {
                    ...auth,
                    role: membership.role,
                    profile: auth.profile
                        ? { ...auth.profile, role: membership.role, companyId: sessionCompanyId }
                        : {
                              uid: auth.uid,
                              email: membership.email || auth.email,
                              fullName: membership.fullName || membership.name,
                              role: membership.role,
                              companyId: sessionCompanyId,
                              status: membership.status || "active",
                          },
                };
            }
        }
        auditLog("session_loaded", { uid: auth.uid, email: auth.email });
        const sessionId = trackSession(auth.uid, { userAgent: req.get("user-agent") });
        const { getPlatformRoles, permissionsForRoles } = await import("../services/auth/platformRbac.js");
        const platformRoles = await getPlatformRoles(auth.uid);
        const platformPermissions = permissionsForRoles(platformRoles);
        res.json({
            ...buildSessionResponse(auth, { sessionId }),
            platformRoles,
            platformPermissions,
        });
    } catch (err) {
        console.error("[api/auth/session] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load session" });
    }
});

/** Auth — custom token for cross-site handoff (marketing → app/admin) */
app.post("/api/auth/handoff", attachTenantContext(), async (req, res) => {
    try {
        const auth = await resolveAuthFromRequest(req);
        if (!auth.uid) {
            return res.status(401).json({ error: "Authentication required", code: "UNAUTHORIZED" });
        }
        const { createAuthHandoffToken } = await import("../services/auth/handoffService.js");
        const customToken = await createAuthHandoffToken(auth.uid);
        auditLog("auth_handoff_issued", { uid: auth.uid, email: auth.email });
        res.json({ customToken });
    } catch (err) {
        const code = err?.code === "HANDOFF_UNAVAILABLE" ? "HANDOFF_UNAVAILABLE" : "HANDOFF_FAILED";
        const status = code === "HANDOFF_UNAVAILABLE" ? 503 : 500;
        console.error("[api/auth/handoff] error:", err.message);
        res.status(status).json({ error: err.message || "Handoff failed", code });
    }
});

/** Auth — invalidate server-side session hook (demo in-memory) */
app.post("/api/auth/logout", attachTenantContext(), async (req, res) => {
    try {
        const auth = await resolveAuthFromRequest(req);
        if (auth.uid) {
            invalidateSession(auth.uid);
        }
        res.json({ success: true });
    } catch (err) {
        console.error("[api/auth/logout] error:", err.message);
        res.status(500).json({ error: err.message || "Logout failed" });
    }
});

function platformIntelligenceQueryFromReq(req) {
    const period = req.query?.period ? String(req.query.period) : "day";
    const date = req.query?.date ? String(req.query.date) : undefined;
    const periodKey = req.query?.periodKey ? String(req.query.periodKey) : undefined;
    return { period, date, periodKey };
}

/** Platform Intelligence — unified read facade (PI-4C; MC Dashboard 2.0) */
app.get("/api/operations/platform-intelligence", requirePlatformAccess(), async (req, res) => {
    try {
        res.json(await getPlatformIntelligence(platformIntelligenceQueryFromReq(req)));
    } catch (err) {
        console.error("[api/operations/platform-intelligence] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load platform intelligence" });
    }
});

/** MC-U-2B — Platform dashboard read facade (platform or tenant scope) */
app.get("/api/operations/platform-dashboard", requirePlatformAccess(), async (req, res) => {
    try {
        const query = parsePlatformDashboardQuery(req.query);
        const data = await getPlatformDashboard(query);
        res.json(data);
    } catch (err) {
        if (err instanceof PlatformDashboardValidationError) {
            const status = err.statusCode === 404 ? 404 : 400;
            return res.status(status).json({ error: err.message, code: err.code });
        }
        console.error("[api/operations/platform-dashboard] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load platform dashboard" });
    }
});

/** Mission Control — executive overview (read-only) */
app.get("/api/operations/platform-executive-overview", requirePlatformAccess(), async (req, res) => {
    try {
        res.json(await getPlatformExecutiveOverview());
    } catch (err) {
        console.error("[api/operations/platform-executive-overview] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load platform overview" });
    }
});

app.get("/api/operations/platform-billing-console", requirePlatformAccess(), async (req, res) => {
    try {
        res.json(await getPlatformBillingConsole());
    } catch (err) {
        console.error("[api/operations/platform-billing-console] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load platform billing console" });
    }
});

app.get("/api/operations/platform-integrations", requirePlatformAccess(), async (req, res) => {
    try {
        res.json(await getPlatformIntegrationsBoard());
    } catch (err) {
        console.error("[api/operations/platform-integrations] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load platform integrations" });
    }
});

app.get("/api/operations/platform-analytics-overview", requirePlatformAccess(), async (req, res) => {
    try {
        res.json(await getPlatformAnalyticsOverview());
    } catch (err) {
        console.error("[api/operations/platform-analytics-overview] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load platform analytics" });
    }
});

app.get("/api/operations/platform-support-cases", requirePlatformAccess(), async (req, res) => {
    try {
        res.json(await getPlatformSupportCases());
    } catch (err) {
        console.error("[api/operations/platform-support-cases] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load support cases" });
    }
});

app.get("/api/operations/platform-support-escalations", requirePlatformAccess(), async (req, res) => {
    try {
        res.json(await getPlatformSupportEscalations());
    } catch (err) {
        console.error("[api/operations/platform-support-escalations] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load support escalations" });
    }
});

app.get("/api/operations/platform-support-operations", requirePlatformAccess(), async (req, res) => {
    try {
        const period = req.query?.period ? String(req.query.period) : "day";
        const date = req.query?.date ? String(req.query.date) : undefined;
        const periodKey = req.query?.periodKey ? String(req.query.periodKey) : undefined;
        res.json(await getPlatformSupportOperations({ period, date, periodKey }));
    } catch (err) {
        console.error("[api/operations/platform-support-operations] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load support operations" });
    }
});

app.get("/api/operations/platform-support-attention", requirePlatformAccess(), async (req, res) => {
    try {
        const period = req.query?.period ? String(req.query.period) : "day";
        const date = req.query?.date ? String(req.query.date) : undefined;
        const periodKey = req.query?.periodKey ? String(req.query.periodKey) : undefined;
        const queue = req.query?.queue ? String(req.query.queue) : undefined;
        res.json(await getPlatformSupportAttention({ period, date, periodKey, queue }));
    } catch (err) {
        console.error("[api/operations/platform-support-attention] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load support attention centre" });
    }
});

app.get(
    "/api/operations/platform-support-operations/:companyId/audits/:auditId",
    requirePlatformAccess(),
    async (req, res) => {
        try {
            res.json(
                await getPlatformSupportOperationDetail(req.params.companyId, req.params.auditId)
            );
        } catch (err) {
            const status = err.status || 500;
            console.error("[api/operations/platform-support-operations/detail] error:", err.message);
            res.status(status).json({ error: err.message || "Failed to load audit detail" });
        }
    }
);

app.post("/api/operations/platform-proactive-detection/run", requirePlatformAccess(), async (req, res) => {
    try {
        const { runPlatformProactiveDetectionScan } = await import(
            "../services/support/proactive/proactiveDetectionService.js"
        );
        const maxTenants = req.body?.maxTenants ?? req.query?.maxTenants;
        const autoInvestigateRaw = req.body?.autoInvestigate ?? req.query?.autoInvestigate;
        const autoInvestigate =
            autoInvestigateRaw === undefined
                ? undefined
                : String(autoInvestigateRaw).toLowerCase() !== "false";
        res.json(
            await runPlatformProactiveDetectionScan({
                maxTenants: maxTenants ? Number(maxTenants) : undefined,
                autoInvestigate,
            })
        );
    } catch (err) {
        console.error("[api/operations/platform-proactive-detection/run] error:", err.message);
        res.status(500).json({ error: err.message || "Proactive detection scan failed" });
    }
});

/** Mission Control Sarah — platform operator assistant (read-oriented tools) */
app.post("/api/operations/sarah/chat", requirePlatformAccess(), async (req, res) => {
    try {
        const message = String(req.body?.message || "").trim();
        if (!message) return res.status(400).json({ error: "message is required" });
        const sessionId = req.body?.sessionId ? String(req.body.sessionId) : null;
        const companyId = req.body?.companyId ? String(req.body.companyId).trim() : null;
        const ctx = await buildSarahContext(req, {
            companyId: companyId || undefined,
            sessionId,
            surface: "mission_control",
        });
        const result = await handleSarahChat(ctx, { message, sessionId });
        res.json({ ...result, surface: "mission_control", scopedCompanyId: companyId || null });
    } catch (err) {
        console.error("[api/operations/sarah/chat] error:", err.message);
        res.status(err.status || 500).json({ error: err.message || "Sarah chat failed" });
    }
});

/** AI Operations Center — aggregated platform metrics (superadmin or API key) */
app.get("/api/operations/metrics", requirePlatformAccess(), async (req, res) => {
    try {
        const companyId = req.query.companyId || PRIMARY_MISSION_TENANT_ID;
        const data = await getPlatformMetrics({ companyId });
        res.json(data);
    } catch (err) {
        console.error("[api/operations/metrics] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load operations metrics" });
    }
});

/** Read-only tenant CRM metrics for Mission Control (superadmin or API key) */
app.get("/api/operations/tenant/:companyId/metrics", requirePlatformAccess(), async (req, res) => {
    try {
        const data = await getTenantMissionMetrics(req.params.companyId);
        res.json(data);
    } catch (err) {
        console.error("[api/operations/tenant/metrics] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load tenant mission metrics" });
    }
});

/** Read-only tenant analytics time-series for Mission Control (superadmin or API key) */
app.get("/api/operations/tenant/:companyId/analytics/timeseries", requirePlatformAccess(), async (req, res) => {
    try {
        const query = parseTimeSeriesQuery(req.query);
        const data = await getTenantAnalyticsTimeSeries(req.params.companyId, query);
        res.json(data);
    } catch (err) {
        if (err instanceof TimeSeriesValidationError) {
            return res.status(400).json({ error: err.message, code: err.code });
        }
        console.error("[api/operations/tenant/analytics/timeseries] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load tenant analytics time-series" });
    }
});

/** AI Operations Center — live activity feed (superadmin or API key) */
app.get("/api/operations/activity", requirePlatformAccess(), async (req, res) => {
    try {
        const companyId = req.query.companyId || PRIMARY_MISSION_TENANT_ID;
        const data = await getPlatformActivity({ companyId });
        res.json(data);
    } catch (err) {
        console.error("[api/operations/activity] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load activity feed" });
    }
});

/** Company workspace — tenant root lifecycle */
app.get("/api/companies/:companyId", requireTenantScope(), async (req, res) => {
    try {
        const company = await getCompany(req.params.companyId);
        if (!company) return res.status(404).json({ error: "Company not found" });
        res.json({ company });
    } catch (err) {
        console.error("[api/companies GET] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load company" });
    }
});

app.patch("/api/companies/:companyId", requireTenantScope(), checkPermission("canManageStaff"), async (req, res) => {
    try {
        const company = await updateCompany(req.params.companyId, req.body || {});
        res.json({ success: true, company });
    } catch (err) {
        console.error("[api/companies PATCH] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to update company" });
    }
});

app.post("/api/companies/:companyId/suspend", requireTenantScope(), checkPermission("canManageStaff"), async (req, res) => {
    try {
        const company = await suspendCompany(req.params.companyId, req.body?.reason || "");
        res.json({ success: true, company });
    } catch (err) {
        res.status(500).json({ error: err.message || "Failed to suspend company" });
    }
});

app.post("/api/companies/:companyId/archive", requireTenantScope(), checkPermission("canManageStaff"), async (req, res) => {
    try {
        const company = await archiveCompany(req.params.companyId, req.body?.reason || "");
        res.json({ success: true, company });
    } catch (err) {
        res.status(500).json({ error: err.message || "Failed to archive company" });
    }
});

app.post(
    "/api/companies",
    requirePlatformAccess(),
    authRateLimit("provision"),
    validateCompanyIdParam("body"),
    async (req, res) => {
        try {
            const body = req.body || {};
            const companyId = body.companyId || body.id;
            if (!companyId) return res.status(400).json({ error: "companyId is required" });

            if (body.provision !== false) {
                auditLog("provision_company", { companyId, via: req.platformAuth?.via, surface: "POST /api/companies" });
                const result = await provisionCompany(companyId, body);
                return res.status(201).json({ success: true, ...result });
            }

            const company = await createCompany(companyId, body);
            res.status(201).json({ success: true, company });
        } catch (err) {
            console.error("[api/companies POST] error:", err.message);
            res.status(400).json({ error: err.message || "Failed to create company" });
        }
    }
);

/** Departments — org structure under tenant */
app.get("/api/companies/:companyId/departments", requireTenantScope(), async (req, res) => {
    try {
        const items = await listDepartments(req.params.companyId);
        res.json({ items });
    } catch (err) {
        res.status(500).json({ error: err.message || "Failed to list departments" });
    }
});

app.post("/api/companies/:companyId/departments", requireTenantScope(), checkPermission("canManageStaff"), async (req, res) => {
    try {
        const dept = await createDepartment(req.params.companyId, req.body || {});
        res.status(201).json({ success: true, department: dept });
    } catch (err) {
        res.status(400).json({ error: err.message || "Failed to create department" });
    }
});

app.patch("/api/companies/:companyId/departments/:deptId", requireTenantScope(), checkPermission("canManageStaff"), async (req, res) => {
    try {
        const department = await updateDepartment(req.params.companyId, req.params.deptId, req.body || {});
        res.json({ success: true, department });
    } catch (err) {
        res.status(400).json({ error: err.message || "Failed to update department" });
    }
});

app.delete("/api/companies/:companyId/departments/:deptId", requireTenantScope(), checkPermission("canManageStaff"), async (req, res) => {
    try {
        await deleteDepartment(req.params.companyId, req.params.deptId);
        res.json({ success: true });
    } catch (err) {
        res.status(400).json({ error: err.message || "Failed to delete department" });
    }
});

/** Team — tenant membership */
app.get("/api/companies/:companyId/team", requireTenantScope(), async (req, res) => {
    try {
        const raw = await listTeamMembers(req.params.companyId);
        const items = mapTeamRosterForRole(req.tenant?.role, raw);
        res.json({ items, count: items.length });
    } catch (err) {
        res.status(500).json({ error: err.message || "Failed to load team" });
    }
});

app.post("/api/companies/:companyId/team/invite", requireTenantScope(), checkPermission("canManageStaff"), async (req, res) => {
    try {
        const invite = await inviteTeamMember(req.params.companyId, {
            email: req.body?.email,
            role: req.body?.role,
            departmentId: req.body?.departmentId,
            invitedBy: req.tenant?.uid || null,
        });
        res.status(201).json({ success: true, invite });
    } catch (err) {
        res.status(400).json({ error: err.message || "Failed to invite member" });
    }
});

app.post(
    "/api/companies/:companyId/team/members",
    requireAuthenticatedTenantMember(),
    checkPermission("canManageStaff"),
    async (req, res) => {
        try {
            const result = await createTeamMemberProfile(
                req.params.companyId,
                {
                    email: req.body?.email,
                    password: req.body?.password,
                    fullName: req.body?.fullName || req.body?.name,
                    role: req.body?.role,
                },
                { createdByUid: req.tenant?.uid || null }
            );
            res.status(201).json({ success: true, ...result });
        } catch (err) {
            res.status(err.status || 400).json({
                error: err.message || "Failed to create member profile",
                code: err.code || "TEAM_MEMBER_CREATE_FAILED",
            });
        }
    }
);

app.patch("/api/companies/:companyId/team/:uid", requireTenantScope(), checkPermission("canManageStaff"), async (req, res) => {
    try {
        const member = await updateTeamMemberRole(req.params.companyId, req.params.uid, req.body?.role, req.body || {});
        res.json({ success: true, member });
    } catch (err) {
        res.status(400).json({ error: err.message || "Failed to update team member" });
    }
});

/** Workspace snapshot for portal bootstrap */
app.get("/api/portal/workspace/:companyId", requireTenantScope(), async (req, res) => {
    try {
        const snapshot = await getWorkspaceSnapshot(req.params.companyId);
        if (!snapshot) return res.status(404).json({ error: "Workspace not found" });
        res.json(snapshot);
    } catch (err) {
        console.error("[api/portal/workspace] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load workspace" });
    }
});

/** Company Admin Portal — tenant-scoped demo API */
app.get("/api/portal/company/:companyId", requireTenantScope(), async (req, res) => {
    try {
        const data = await getPortalCompanyAsync(req.params.companyId);
        res.json(data);
    } catch (err) {
        console.error("[api/portal/company] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load company" });
    }
});

app.patch("/api/portal/company/:companyId", requireTenantScope(), checkPermission("canManageStaff"), async (req, res) => {
    try {
        const companyId = req.params.companyId;
        const { branding, settings } = req.body || {};
        let savedBranding = null;
        let savedGeneral = null;

        if (branding) {
            savedBranding = await updatePortalBranding(companyId, branding);
        }
        if (settings?.general) {
            savedGeneral = await saveCompanyGeneralSettings(companyId, settings.general);
        }

        res.json({ success: true, branding: savedBranding, settings: savedGeneral ? { general: savedGeneral } : undefined });
    } catch (err) {
        console.error("[api/portal/company PATCH] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to update company" });
    }
});

app.get("/api/portal/team/:companyId", requireTenantScope(), async (req, res) => {
    try {
        const data = await getPortalTeamAsync(req.params.companyId);
        const items = mapTeamRosterForRole(req.tenant?.role, data.items || []);
        res.json({ ...data, items, count: items.length });
    } catch (err) {
        console.error("[api/portal/team] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load team" });
    }
});

app.get("/api/portal/notifications/:companyId", requireTenantScope(), async (req, res) => {
    try {
        const companyId = req.params.companyId;
        const items = await getPortalNotificationsAsync(companyId);
        const isDemo = await allowPortalDemoFallback(companyId);
        res.json({
            items,
            unreadCount: items.filter((n) => !n.read).length,
            isDemo,
        });
    } catch (err) {
        console.error("[api/portal/notifications] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load notifications" });
    }
});

app.get("/api/portal/activity/:companyId", requireTenantScope(), async (req, res) => {
    try {
        const companyId = req.params.companyId;
        const items = await getPortalActivityAsync(companyId);
        const isDemo = await allowPortalDemoFallback(companyId);
        res.json({ items, isDemo });
    } catch (err) {
        console.error("[api/portal/activity] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load activity" });
    }
});

app.get("/api/portal/usage/:companyId", requireTenantScope(), async (req, res) => {
    try {
        const data = await getPortalUsage(req.params.companyId);
        res.json(data);
    } catch (err) {
        console.error("[api/portal/usage] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load usage" });
    }
});

/** SaaS billing tier definitions */
app.get("/api/billing/plans", (req, res) => {
    res.json({ plans: getAllPlans() });
});

app.get("/api/billing/plans/:planId", (req, res) => {
    const plan = getPlan(req.params.planId);
    if (!plan) return res.status(404).json({ error: "Plan not found" });
    res.json(plan);
});

app.post("/api/billing/check-limit", (req, res) => {
    try {
        const { planId, resource, usage, increment } = req.body || {};
        if (!planId || !resource) {
            return res.status(400).json({ error: "planId and resource are required" });
        }
        const result = checkPlanLimit(planId, resource, Number(usage) || 0, Number(increment) || 1);
        res.json(result);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

/** SaaS onboarding wizard */
app.get("/api/onboarding/industries", (req, res) => {
    res.json({ industries: listOnboardingIndustries(), whatsapp: getWhatsAppConfig() });
});

app.get(
    "/api/onboarding/session/:sessionId",
    authRateLimit("onboarding"),
    requireFirebaseAuth(),
    async (req, res) => {
        try {
            const session = await getOnboardingSession(req.params.sessionId);
            if (!session) {
                return res.status(404).json({ error: "Session not found", code: "SESSION_NOT_FOUND" });
            }
            assertOnboardingSessionOwner(session, req.firebaseAuth);
            res.json({ session, whatsapp: getWhatsAppConfig() });
        } catch (err) {
            const status = err.status || 500;
            res.status(status).json({
                error: err.message || "Failed to load onboarding session",
                code: err.code || "ONBOARDING_ERROR",
            });
        }
    }
);

app.post(
    "/api/onboarding/start",
    authRateLimit("onboarding"),
    requireBodyFields(["companyName", "ownerEmail", "ownerName"]),
    requireFirebaseAuth(),
    async (req, res) => {
        try {
            const result = await startOnboarding({
                ...(req.body || {}),
                uid: req.firebaseAuth?.uid,
                ownerUid: req.firebaseAuth?.uid,
            });
            res.status(201).json(result);
        } catch (err) {
            console.error("[api/onboarding/start] error:", err.message);
            res.status(400).json({ error: err.message || "Failed to start onboarding" });
        }
    }
);

app.post("/api/onboarding/complete-step", authRateLimit("onboarding"), async (req, res) => {
    try {
        const { sessionId, step, data } = req.body || {};
        if (!sessionId) return res.status(400).json({ error: "sessionId is required" });
        if (!step) return res.status(400).json({ error: "step is required" });
        await assertOnboardingSessionAccess(req, sessionId);
        const result = await completeOnboardingStep(sessionId, step, data || {});
        res.json(result);
    } catch (err) {
        console.error("[api/onboarding/complete-step] error:", err.message);
        const status = err.status || 400;
        res.status(status).json({
            error: err.message || "Failed to complete step",
            code: err.code || "ONBOARDING_ERROR",
        });
    }
});

app.post(
    "/api/onboarding/provision",
    authRateLimit("onboarding"),
    requireFirebaseAuth(),
    async (req, res) => {
        try {
            const result = await provisionOnboarding(req.body || {});
            res.status(201).json(result);
        } catch (err) {
            console.error("[api/onboarding/provision] error:", err.message);
            res.status(400).json({ error: err.message || "Failed to provision" });
        }
    }
);

/** One-shot onboarding — full signup → live platform chain */
app.post(
    "/api/onboarding/complete",
    authRateLimit("onboarding"),
    requireBodyFields(["companyName", "ownerEmail", "ownerName"]),
    requireFirebaseAuth(),
    async (req, res) => {
        try {
            const result = await completeOnboarding(req.body || {});
            res.status(201).json(result);
        } catch (err) {
            console.error("[api/onboarding/complete] error:", err.message);
            res.status(400).json({ error: err.message || "Failed to complete onboarding" });
        }
    }
);

/** Super Admin — tenant directory from Firestore companies/* (B-MC-5a). */
app.get("/api/platform/companies", requirePlatformAccess(), async (req, res) => {
    try {
        const adapter = await getStorageAdapter();
        const items = await listAllCompaniesFromStorage();
        const source = platformCompanyDirectorySource(adapter.name);

        const enriched = await Promise.all(items.map(enrichCompanyIntegrationStatus));

        res.json({
            items: enriched,
            total: enriched.length,
            isDemo: false,
            storage: adapter.name,
            source,
        });
    } catch (err) {
        console.error("[api/platform/companies] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to list platform companies" });
    }
});

app.get("/api/platform/companies/:companyId", requirePlatformAccess(), async (req, res) => {
    try {
        const record = await getCompany(req.params.companyId);
        if (!record) return res.status(404).json({ error: "Company not found" });
        res.json({ company: await enrichCompanyIntegrationStatus(record) });
    } catch (err) {
        console.error("[api/platform/companies GET] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load platform company" });
    }
});

/** Super Admin — read tenant WhatsApp integration (B-MC-5c-2a, read-only). */
app.get(
    "/api/platform/companies/:companyId/integrations/whatsapp",
    requirePlatformAccess(),
    validateCompanyIdParam("params"),
    async (req, res) => {
        try {
            const companyId = req.params.companyId;
            const company = await getCompany(companyId);
            if (!company) {
                return res.status(404).json({ error: "Company not found" });
            }

            const result = await getPlatformWhatsAppIntegrationWithReadiness(companyId);
            if (!result) {
                return res.status(404).json({ error: "WhatsApp integration not found", companyId });
            }

            res.json({
                companyId,
                integration: result.integration,
                runtimeReady: result.runtimeReady,
                missing: result.missing,
            });
        } catch (err) {
            console.error("[api/platform/companies/:companyId/integrations/whatsapp] error:", err.message);
            res.status(500).json({ error: err.message || "Failed to load WhatsApp integration" });
        }
    }
);

function respondPlatformWhatsAppError(res, err, label) {
    const status = err.status || 500;
    if (status >= 500) {
        console.error(`[${label}] error:`, err.message);
    }
    res.status(status).json({
        error: err.message || "WhatsApp integration request failed",
        code: err.code || undefined,
    });
}

/** G5 — Idempotency-Key header or body.operationId for assign/release. */
function extractGatewayOperationId(req, body = {}) {
    const header = req.headers["idempotency-key"] || req.headers["x-idempotency-key"];
    if (header && String(header).trim()) return String(header).trim();
    if (body?.operationId && String(body.operationId).trim()) return String(body.operationId).trim();
    return null;
}

/** Super Admin — register WhatsApp integration (B-MC-5c-2b). */
app.post(
    "/api/platform/companies/:companyId/integrations/whatsapp/register",
    requirePlatformAccess(),
    authRateLimit("platform-integrations"),
    validateCompanyIdParam("params"),
    async (req, res) => {
        try {
            const companyId = req.params.companyId;
            const integration = await registerPlatformWhatsAppIntegration(companyId, req.body || {});
            auditLog("platform_whatsapp_register", {
                companyId,
                integrationId: integration.id,
                via: req.platformAuth?.via,
                newStatus: integration.status,
            });
            res.status(201).json({ companyId, integration });
        } catch (err) {
            respondPlatformWhatsAppError(res, err, "api/platform/whatsapp/register");
        }
    }
);

/** Super Admin — configure WhatsApp integration metadata (B-MC-5c-2b). */
app.patch(
    "/api/platform/companies/:companyId/integrations/whatsapp",
    requirePlatformAccess(),
    authRateLimit("platform-integrations"),
    validateCompanyIdParam("params"),
    async (req, res) => {
        try {
            const companyId = req.params.companyId;
            const existing = await getPlatformWhatsAppIntegration(companyId);
            const integration = await configurePlatformWhatsAppIntegration(companyId, req.body || {});
            auditLog("platform_whatsapp_configure", {
                companyId,
                integrationId: integration.id,
                via: req.platformAuth?.via,
                previousStatus: existing?.status || null,
                newStatus: integration.status,
            });
            res.json({ companyId, integration });
        } catch (err) {
            respondPlatformWhatsAppError(res, err, "api/platform/whatsapp/configure");
        }
    }
);

/** Super Admin — link Client Zero WhatsApp from platform env + activate (manual Meta setup). */
app.post(
    "/api/platform/companies/:companyId/integrations/whatsapp/sync-client-zero",
    requirePlatformAccess(),
    authRateLimit("platform-integrations"),
    validateCompanyIdParam("params"),
    async (req, res) => {
        try {
            const { isClientZeroCompanyId } = await import("../services/clientZero/clientZero.js");
            const { ensureClientZeroWhatsAppIntegration } = await import(
                "../services/clientZero/syncWhatsAppIntegration.js"
            );
            const companyId = req.params.companyId;
            if (!isClientZeroCompanyId(companyId)) {
                return res.status(403).json({ error: "Only Client Zero tenant can use this sync" });
            }
            const body = req.body || {};
            const result = await ensureClientZeroWhatsAppIntegration({
                forceReconfigure: Boolean(body.force),
                source: "platform_mc",
                overrides: {
                    phoneNumberId: body.phoneNumberId,
                    businessAccountId: body.businessAccountId,
                    wabaId: body.wabaId,
                    displayPhoneNumber: body.displayPhoneNumber,
                },
            });
            res.json({ companyId, ...result });
        } catch (err) {
            respondPlatformWhatsAppError(res, err, "api/platform/whatsapp/sync-client-zero");
        }
    }
);

/** Super Admin — activate WhatsApp integration (B-MC-5c-2b). */
app.post(
    "/api/platform/companies/:companyId/integrations/whatsapp/activate",
    requirePlatformAccess(),
    authRateLimit("platform-integrations"),
    validateCompanyIdParam("params"),
    async (req, res) => {
        try {
            const companyId = req.params.companyId;
            const existing = await getPlatformWhatsAppIntegration(companyId);
            const body = req.body || {};
            const result = await activatePlatformWhatsAppIntegration(companyId, {
                acknowledgeEnvCredentials: body.acknowledgeEnvCredentials === true,
            });
            auditLog("platform_whatsapp_activate", {
                companyId,
                integrationId: result.integration.id,
                via: req.platformAuth?.via,
                previousStatus: existing?.status || null,
                newStatus: result.integration.status,
                runtimeReady: result.runtimeReady,
            });
            res.json({ companyId, ...result });
        } catch (err) {
            respondPlatformWhatsAppError(res, err, "api/platform/whatsapp/activate");
        }
    }
);

/** Super Admin — deactivate WhatsApp integration (B-MC-5c-2b). */
app.post(
    "/api/platform/companies/:companyId/integrations/whatsapp/deactivate",
    requirePlatformAccess(),
    authRateLimit("platform-integrations"),
    validateCompanyIdParam("params"),
    async (req, res) => {
        try {
            const companyId = req.params.companyId;
            const body = req.body || {};
            const result = await deactivatePlatformWhatsAppIntegration(companyId, {
                reason: body.reason ? String(body.reason).trim() : null,
            });
            auditLog("platform_whatsapp_deactivate", {
                companyId,
                integrationId: result.integration.id,
                via: req.platformAuth?.via,
                previousStatus: result.previousStatus,
                newStatus: result.integration.status,
                reason: result.reason,
            });
            res.json({
                companyId,
                integration: result.integration,
                deactivated: result.deactivated,
            });
        } catch (err) {
            respondPlatformWhatsAppError(res, err, "api/platform/whatsapp/deactivate");
        }
    }
);

/** Super Admin — WhatsApp number pool inventory. */
app.get(
    "/api/platform/whatsapp-numbers",
    requirePlatformAccess(),
    async (req, res) => {
        try {
            await ensureEnvSeedNumber();
            const status = req.query.status ? String(req.query.status) : null;
            const kind = req.query.kind ? String(req.query.kind) : null;
            const items = await listWhatsAppPoolNumbers({ status, kind });
            res.json({
                items,
                total: items.length,
                available: items.filter((n) => n.status === "available").length,
                inUse: items.filter((n) => n.status === "in_use").length,
            });
        } catch (err) {
            const status = err.status || 500;
            console.error("[api/platform/whatsapp-numbers] error:", err.message);
            res.status(status).json({ error: err.message || "Failed to list WhatsApp numbers" });
        }
    }
);

/** Super Admin — read-only Phone Number ID reconciliation (G2). */
app.get(
    "/api/platform/whatsapp-numbers/reconciliation",
    requirePlatformAccess(),
    async (req, res) => {
        try {
            const phoneSuffix = req.query.phoneSuffix ? String(req.query.phoneSuffix) : null;
            const phoneNumberId = req.query.phoneNumberId ? String(req.query.phoneNumberId) : null;
            const report = await buildWhatsAppReconciliationReport({ phoneSuffix, phoneNumberId });
            res.json(report);
        } catch (err) {
            const status = err.status || 500;
            console.error("[api/platform/whatsapp-numbers/reconciliation] error:", err.message);
            res.status(status).json({ error: err.message || "Reconciliation failed" });
        }
    }
);

/** Super Admin — read-only registry ↔ projection drift scan (G5). */
app.get(
    "/api/platform/whatsapp-numbers/projection-drift",
    requirePlatformAccess(),
    async (_req, res) => {
        try {
            const report = await scanWhatsAppGatewayProjectionDrift();
            res.json(report);
        } catch (err) {
            const status = err.status || 500;
            console.error("[api/platform/whatsapp-numbers/projection-drift] error:", err.message);
            res.status(status).json({ error: err.message || "Projection drift scan failed" });
        }
    }
);

/** Super Admin — platform WhatsApp Gateway health (G6, read-only). */
app.get(
    "/api/platform/whatsapp-gateway/health",
    requirePlatformAccess(),
    async (_req, res) => {
        try {
            const report = await evaluatePlatformWhatsAppGatewayHealth();
            res.json(report);
        } catch (err) {
            const status = err.status || 500;
            console.error("[api/platform/whatsapp-gateway/health] error:", err.message);
            res.status(status).json({ error: err.message || "Gateway health failed" });
        }
    }
);

/** Super Admin — tenant WhatsApp readiness report (G6, read-only). */
app.get(
    "/api/platform/companies/:companyId/whatsapp-gateway/readiness",
    requirePlatformAccess(),
    validateCompanyIdParam("params"),
    async (req, res) => {
        try {
            const report = await evaluateCompanyWhatsAppReadiness(req.params.companyId);
            res.json(report);
        } catch (err) {
            const status = err.status || 500;
            console.error("[api/platform/companies/whatsapp-gateway/readiness] error:", err.message);
            res.status(status).json({ error: err.message || "Readiness evaluation failed" });
        }
    }
);

/** Super Admin — simulated routing probes only (G6; no live Meta traffic). */
app.post(
    "/api/platform/companies/:companyId/whatsapp-gateway/simulate-probe",
    requirePlatformAccess(),
    authRateLimit("platform-integrations"),
    validateCompanyIdParam("params"),
    async (req, res) => {
        try {
            if (isLiveWhatsAppProbeAuthorized()) {
                return res.status(403).json({
                    error: "Live probe mode is configured — use dedicated live probe API when implemented",
                    code: "USE_LIVE_PROBE_API",
                });
            }
            const companyId = req.params.companyId;
            const integration = await getWhatsAppIntegration(companyId);
            const phoneNumberId = req.body?.phoneNumberId || integration?.phoneNumberId;
            if (!phoneNumberId) {
                return res.status(400).json({ error: "phoneNumberId required" });
            }
            const inbound = await simulateInboundRoutingProbe({
                phoneNumberId: String(phoneNumberId),
                expectedCompanyId: companyId,
                correlationId: req.body?.correlationId || null,
                operatorId: req.platformAuth?.via || null,
            });
            const outbound = await simulateOutboundRegistryProbe({
                companyId,
                phoneNumberId: String(phoneNumberId),
                credentialsSource: integration?.credentialsSource || "env",
                correlationId: req.body?.correlationId || null,
            });
            const readiness = await evaluateCompanyWhatsAppReadiness(companyId);
            res.json({
                simulated: true,
                inbound,
                outbound,
                readiness: {
                    overallState: readiness.overallState,
                    operational: readiness.operational,
                    behavioralEvidence: readiness.behavioralEvidence,
                },
            });
        } catch (err) {
            const status = err.status || 500;
            console.error("[api/platform/whatsapp-gateway/simulate-probe] error:", err.message);
            res.status(status).json({ error: err.message || "Simulate probe failed" });
        }
    }
);

/** Super Admin — add/update a Meta phone identity in the pool. */
app.post(
    "/api/platform/whatsapp-numbers",
    requirePlatformAccess(),
    authRateLimit("platform-integrations"),
    requireBodyFields(["phoneNumberId"]),
    async (req, res) => {
        try {
            const number = await upsertWhatsAppPoolNumber(req.body || {});
            auditLog("platform_whatsapp_pool_upsert", {
                numberId: number.id,
                phoneNumberId: number.phoneNumberId,
                via: req.platformAuth?.via,
            });
            res.status(201).json({ number });
        } catch (err) {
            const status = err.status || 500;
            console.error("[api/platform/whatsapp-numbers POST] error:", err.message);
            res.status(status).json({ error: err.message, code: err.code });
        }
    }
);

/** Super Admin — assign pool number → tenant WhatsApp (Meta identity link). */
app.post(
    "/api/platform/companies/:companyId/integrations/whatsapp/assign-pool-number",
    requirePlatformAccess(),
    authRateLimit("platform-integrations"),
    validateCompanyIdParam("params"),
    requireBodyFields(["numberId"]),
    async (req, res) => {
        try {
            const companyId = req.params.companyId;
            const body = req.body || {};
            const result = await assignWhatsAppPoolNumberToCompany({
                companyId,
                numberId: body.numberId,
                activate: body.activate !== false,
                operatorId: req.platformAuth?.userId || req.platformAuth?.via || null,
                reason: body.reason || null,
                operationId: extractGatewayOperationId(req, body),
            });
            auditLog("platform_whatsapp_pool_assign", {
                companyId,
                numberId: body.numberId,
                phoneNumberId: result.number?.phoneNumberId,
                activated: result.activated,
                operationId: result.operationId,
                idempotentReplay: result.idempotentReplay || false,
                via: req.platformAuth?.via,
            });
            res.status(201).json(result);
        } catch (err) {
            respondPlatformWhatsAppError(res, err, "api/platform/whatsapp/assign-pool-number");
        }
    }
);

/** Super Admin — release pool number back to AVAILABLE. */
app.post(
    "/api/platform/whatsapp-numbers/:numberId/release",
    requirePlatformAccess(),
    authRateLimit("platform-integrations"),
    async (req, res) => {
        try {
            const result = await releaseWhatsAppPoolNumber({
                numberId: req.params.numberId,
                companyId: req.body?.companyId || null,
                operatorId: req.platformAuth?.userId || req.platformAuth?.via || null,
                reason: req.body?.reason || null,
                operationId: extractGatewayOperationId(req, req.body || {}),
            });
            auditLog("platform_whatsapp_pool_release", {
                numberId: req.params.numberId,
                previousCompanyId: result.previousCompanyId,
                operationId: result.operationId,
                idempotentReplay: result.idempotentReplay || false,
                via: req.platformAuth?.via,
            });
            res.json(result);
        } catch (err) {
            const status = err.status || 500;
            console.error("[api/platform/whatsapp-numbers/release] error:", err.message);
            res.status(status).json({ error: err.message, code: err.code });
        }
    }
);

/** Super Admin — create tenant company record (B-MC-5c-1). */
app.post(
    "/api/platform/companies",
    requirePlatformAccess(),
    authRateLimit("platform-companies"),
    requireBodyFields(["name"]),
    async (req, res) => {
        try {
            const body = req.body || {};
            const name = String(body.name || "").trim();
            if (!name) return res.status(400).json({ error: "Company name is required" });

            let companyId = body.companyId || body.id || null;
            if (companyId && !isValidCompanyId(companyId)) {
                return res.status(400).json({ error: "Invalid companyId format", code: "INVALID_COMPANY_ID" });
            }

            if (!companyId) {
                const base = slugifyCompanyName(name);
                companyId = base;
                let suffix = 0;
                while (await getCompany(companyId)) {
                    suffix += 1;
                    companyId = `${base}-${suffix}`;
                }
            } else if (await getCompany(companyId)) {
                return res.status(409).json({ error: "Company already exists", companyId });
            }

            if (body.status !== undefined) {
                try {
                    assertAllowedCompanyStatus(body.status);
                } catch (statusErr) {
                    return res.status(400).json({ error: statusErr.message });
                }
            }

            auditLog("platform_company_create", { companyId, via: req.platformAuth?.via });
            const company = await createCompany(companyId, { ...body, name });
            res.status(201).json({
                success: true,
                company: await enrichCompanyIntegrationStatus(company),
            });
        } catch (err) {
            console.error("[api/platform/companies POST] error:", err.message);
            res.status(500).json({ error: err.message || "Failed to create platform company" });
        }
    }
);

/** Super Admin — update tenant company profile (B-MC-5c-1). */
app.patch(
    "/api/platform/companies/:companyId",
    requirePlatformAccess(),
    authRateLimit("platform-companies"),
    validateCompanyIdParam("params"),
    async (req, res) => {
        try {
            const companyId = req.params.companyId;
            const existing = await getCompany(companyId);
            if (!existing) return res.status(404).json({ error: "Company not found" });

            auditLog("platform_company_update", { companyId, via: req.platformAuth?.via });
            const company = await updatePlatformCompanyAdmin(companyId, req.body || {});
            res.json({
                success: true,
                company: await enrichCompanyIntegrationStatus(company),
            });
        } catch (err) {
            const status = /Invalid company status/.test(err.message) ? 400 : 500;
            console.error("[api/platform/companies PATCH] error:", err.message);
            res.status(status).json({ error: err.message || "Failed to update platform company" });
        }
    }
);

/** Super Admin — delete tenant company root record (B-MC-5c-1). */
app.delete(
    "/api/platform/companies/:companyId",
    requirePlatformAccess(),
    authRateLimit("platform-companies"),
    validateCompanyIdParam("params"),
    async (req, res) => {
        try {
            const companyId = req.params.companyId;
            auditLog("platform_company_delete", { companyId, via: req.platformAuth?.via });
            const result = await deleteCompanyRecord(companyId);
            res.json({ success: true, ...result });
        } catch (err) {
            const status = err.status || (/not found/i.test(err.message) ? 404 : 500);
            console.error("[api/platform/companies DELETE] error:", err.message);
            res.status(status).json({ error: err.message || "Failed to delete platform company" });
        }
    }
);

/** AI Command Center — Super Admin strategic dashboard */
app.get("/api/operations/command-center", requirePlatformAccess(), async (req, res) => {
    try {
        const data = await getCommandCenterDashboard();
        res.json(data);
    } catch (err) {
        console.error("[api/operations/command-center] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load command center" });
    }
});

app.get("/api/portal/dashboard/:companyId", requireTenantScope(), async (req, res) => {
    try {
        const data = await getPortalDashboard(req.params.companyId);
        res.json(data);
    } catch (err) {
        console.error("[api/portal/dashboard] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load dashboard" });
    }
});

/** Portal BOS — unified hub snapshot (metrics, conversations, activity) */
app.get("/api/portal/hub/:companyId", requireTenantScope(), async (req, res) => {
    try {
        const data = await getPortalHub(req.params.companyId);
        res.json(data);
    } catch (err) {
        console.error("[api/portal/hub] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load portal hub" });
    }
});

app.get("/api/portal/analytics/:companyId", requireTenantScope(), async (req, res) => {
    try {
        const snapshot = await getDashboardSnapshot(req.params.companyId, {
            days: parseInt(req.query.days || "14", 10),
        });
        res.json(snapshot);
    } catch (err) {
        console.error("[api/portal/analytics] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load analytics" });
    }
});

/** Analytics — full BI dashboard snapshot */
app.get("/api/analytics/dashboard/:companyId", requireTenantScope(), async (req, res) => {
    try {
        const data = await getDashboardSnapshot(req.params.companyId, {
            days: parseInt(req.query.days || "14", 10),
        });
        res.json(data);
    } catch (err) {
        console.error("[api/analytics/dashboard] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load analytics dashboard" });
    }
});

/** Analytics — paginated event log */
app.get("/api/analytics/events/:companyId", requireTenantScope(), async (req, res) => {
    try {
        const data = await listEvents(req.params.companyId, {
            limit: parseInt(req.query.limit || "50", 10),
            cursor: req.query.cursor || null,
            type: req.query.type || null,
        });
        res.json(data);
    } catch (err) {
        console.error("[api/analytics/events] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to list events" });
    }
});

/** Analytics — popular knowledge questions */
app.get("/api/analytics/popular-questions/:companyId", requireTenantScope(), async (req, res) => {
    try {
        const data = await getPopularQuestionsSnapshot(
            req.params.companyId,
            parseInt(req.query.limit || "10", 10)
        );
        res.json(data);
    } catch (err) {
        console.error("[api/analytics/popular-questions] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load popular questions" });
    }
});

/** Automations — list tenant workflows */
app.get("/api/automations/:companyId", requireTenantScope(), async (req, res) => {
    try {
        const items = await listRegistryWorkflows(req.params.companyId);
        res.json({ items, companyId: req.params.companyId });
    } catch (err) {
        console.error("[api/automations] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to list automations" });
    }
});

/** Automations — create or update workflow */
app.post("/api/automations/:companyId", requireTenantScope(), async (req, res) => {
    try {
        const workflowId = req.body?.id || req.query.workflowId || null;
        const saved = await upsertWorkflow(req.params.companyId, workflowId, req.body || {});
        res.json(saved);
    } catch (err) {
        console.error("[api/automations POST] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to save automation" });
    }
});

/** Automations — manual trigger */
app.post("/api/automations/:companyId/:workflowId/run", requireTenantScope(), async (req, res) => {
    try {
        const { companyId, workflowId } = req.params;
        const workflow = await getRegistryWorkflow(companyId, workflowId);
        if (!workflow) {
            return res.status(404).json({ error: "Workflow not found" });
        }
        const event = createEvent(companyId, req.body?.eventType || EventTypes.MESSAGE_RECEIVED, req.body?.payload || {}, {
            actorId: req.body?.actorId || "manual",
        });
        const run = await runWorkflow(companyId, workflow, event, { source: "manual", actorId: req.body?.actorId });
        res.json(run);
    } catch (err) {
        console.error("[api/automations/run] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to run automation" });
    }
});

/** Automations — execution log */
app.get("/api/automations/:companyId/runs", requireTenantScope(), async (req, res) => {
    try {
        const items = await listAutomationRuns(req.params.companyId, {
            limit: parseInt(req.query.limit || "50", 10),
        });
        res.json({ items, companyId: req.params.companyId });
    } catch (err) {
        console.error("[api/automations/runs] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to list automation runs" });
    }
});

/** Sarah — AI Operating Assistant */
initSarahTools();
mountSarahSessionHttpRoutes(app);

const SARAH_LANDING_MAX_MESSAGE_CHARS = 500;

function sarahChatRateLimit(req, res, next) {
    const surface = String(req.body?.surface || "portal").toLowerCase();
    if (surface === "landing") {
        return authRateLimit("sarah-landing")(req, res, next);
    }
    return next();
}

/** Landing auth is enforced in assertSarahChatAccess — attach tenant only (no requireTenantScope). */
app.post("/api/sarah/chat", sarahChatRateLimit, attachTenantContext(), async (req, res) => {
    try {
        const surface = String(req.body?.surface || "portal").toLowerCase();
        const rawMessage = req.body?.message;
        if (rawMessage != null && typeof rawMessage !== "string") {
            return res.status(400).json({ error: "message must be a string", code: "INVALID_MESSAGE" });
        }
        const message = String(rawMessage || "").trim();
        const { sessionId } = req.body || {};

        if (surface === "landing") {
            if (!message) {
                return res.status(400).json({ error: "message is required", code: "MISSING_MESSAGE" });
            }
            if (message.length > SARAH_LANDING_MAX_MESSAGE_CHARS) {
                return res.status(400).json({
                    error: `Message must be at most ${SARAH_LANDING_MAX_MESSAGE_CHARS} characters`,
                    code: "MESSAGE_TOO_LONG",
                });
            }
        }

        const access = await assertSarahChatAccess(req, {
            surface,
            companyId: req.body?.companyId ?? req.tenant?.companyId ?? null,
        });

        const ctx = await buildSarahContext(req, {
            companyId: access.companyId,
            sessionId,
            surface: access.surface,
            persona: access.persona,
        });

        const result = await handleSarahChat(ctx, { message, sessionId });
        res.json(result);
    } catch (err) {
        console.error("[api/sarah/chat] error:", err.message);
        res.status(err.status || 500).json({ error: err.message || "Sarah chat failed", code: err.code });
    }
});

app.get("/api/sarah/tools", requireTenantScope({ optional: true }), async (req, res) => {
    try {
        const ctx = await buildSarahContext(req, {
            companyId: req.query?.companyId || req.tenant?.companyId,
            surface: req.query?.surface || req.tenant?.surface || "portal-admin",
        });
        const tools = getToolsForContext(ctx).map((t) => ({
            name: t.name,
            description: t.description,
            requiredPermissions: t.requiredPermissions || [],
            platformOnly: Boolean(t.platformOnly),
        }));
        res.json({
            tools,
            role: ctx.role,
            companyId: ctx.companyId,
            financeSarah: Boolean(ctx.financeSarah),
            hrSarah: Boolean(ctx.hrSarah),
            adminSarah: Boolean(ctx.adminSarah),
        });
    } catch (err) {
        console.error("[api/sarah/tools] error:", err.message);
        res.status(err.status || 500).json({ error: err.message || "Failed to list Sarah tools" });
    }
});

/** Sarah — platform knowledge search (landing + portal FAQ) */
app.get("/api/sarah/knowledge", async (req, res) => {
    try {
        const query = String(req.query.q || req.query.query || "").trim();
        const category = req.query.category || null;
        const subCategory = req.query.sub_category || req.query.subCategory || null;
        const audience = req.query.audience || null;
        const relatedId = req.query.related || req.query.id || null;
        const limit = Math.min(parseInt(req.query.limit, 10) || 8, 20);

        if (relatedId) {
            const related = getRelatedEntries(relatedId, { limit });
            return res.json({ id: relatedId, related, count: related.length });
        }

        if (!query) {
            const stats = getKnowledgeStats();
            return res.json({
                stats,
                summary: getPlatformKnowledgeSummary({ maxChars: 2000, audience }),
            });
        }

        const results = searchKnowledge(query, { limit, category, subCategory, audience, minScore: 10 });
        res.json({ query, category, subCategory, audience, results, count: results.length });
    } catch (err) {
        console.error("[api/sarah/knowledge] error:", err.message);
        res.status(500).json({ error: err.message || "Knowledge search failed" });
    }
});

/** AI Employees — tenant-scoped CRUD */
app.get("/api/companies/:companyId/ai-employees", requireTenantScope(), async (req, res) => {
    try {
        const items = await listAiEmployees(req.params.companyId);
        const defaultAgent = await getDefaultAiEmployee(req.params.companyId);
        res.json({ items, companyId: req.params.companyId, defaultAgentId: defaultAgent?.id || null });
    } catch (err) {
        console.error("[api/ai-employees] list error:", err.message);
        res.status(500).json({ error: err.message || "Failed to list AI employees" });
    }
});

app.get("/api/companies/:companyId/ai-employees/:agentId", requireTenantScope(), async (req, res) => {
    try {
        const agent = await getAiEmployee(req.params.companyId, req.params.agentId);
        if (!agent) return res.status(404).json({ error: "AI employee not found" });
        res.json({ agent });
    } catch (err) {
        console.error("[api/ai-employees] get error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load AI employee" });
    }
});

app.post("/api/companies/:companyId/ai-employees", requireTenantScope(), checkPermission("canEditAI"), async (req, res) => {
    try {
        const body = req.body || {};
        const agent = await createAiEmployee(req.params.companyId, {
            ...body,
            companyName: body.companyName || req.params.companyId,
        });
        res.status(201).json({ success: true, agent });
    } catch (err) {
        console.error("[api/ai-employees] create error:", err.message);
        res.status(500).json({ error: err.message || "Failed to create AI employee" });
    }
});

app.patch("/api/companies/:companyId/ai-employees/:agentId", requireTenantScope(), checkPermission("canEditAI"), async (req, res) => {
    try {
        const agent = await updateAiEmployee(req.params.companyId, req.params.agentId, req.body || {});
        res.json({ success: true, agent });
    } catch (err) {
        console.error("[api/ai-employees] patch error:", err.message);
        res.status(err.status || 500).json({ error: err.message || "Failed to update AI employee" });
    }
});

app.delete("/api/companies/:companyId/ai-employees/:agentId", requireTenantScope(), checkPermission("canEditAI"), async (req, res) => {
    try {
        await deleteAiEmployee(req.params.companyId, req.params.agentId);
        res.json({ success: true, id: req.params.agentId });
    } catch (err) {
        console.error("[api/ai-employees] delete error:", err.message);
        res.status(500).json({ error: err.message || "Failed to delete AI employee" });
    }
});

/** Knowledge — tenant document listing */
app.get("/api/companies/:companyId/knowledge/documents", requireTenantScope(), async (req, res) => {
    try {
        const knowledgeBaseId = req.query.knowledgeBaseId || null;
        const items = await listKnowledgeDocuments(req.params.companyId, {
            knowledgeBaseId,
            limit: parseInt(req.query.limit || "100", 10),
        });
        res.json({ items, companyId: req.params.companyId, knowledgeBaseId: knowledgeBaseId || `kb-${req.params.companyId}` });
    } catch (err) {
        console.error("[api/knowledge/documents] list error:", err.message);
        res.status(500).json({ error: err.message || "Failed to list knowledge documents" });
    }
});

app.delete("/api/companies/:companyId/knowledge/documents/:docId", requireTenantScope(), checkPermission("canUploadKnowledge"), async (req, res) => {
    try {
        const result = await deleteKnowledgeDocument(req.params.companyId, req.params.docId);
        res.json(result);
    } catch (err) {
        console.error("[api/knowledge/documents] delete error:", err.message);
        res.status(500).json({ error: err.message || "Failed to delete document" });
    }
});

app.post("/api/companies/:companyId/knowledge/documents", requireTenantScope(), checkPermission("canUploadKnowledge"), async (req, res) => {
    try {
        const companyId = req.params.companyId;
        const body = req.body || {};
        const { title, type } = body;
        if (!title || !type) {
            return res.status(400).json({ error: "title and type are required" });
        }
        const knowledgeBaseId = await resolveWriteKnowledgeBaseId(companyId, body.knowledgeBaseId || null);
        const saved = await saveKnowledgeDocument({ ...body, companyId, knowledgeBaseId });
        res.status(201).json({ success: true, item: saved, ...saved });
    } catch (err) {
        console.error("[api/knowledge/documents] create error:", err.message);
        res.status(err.status || 500).json({ error: err.message || "Failed to create knowledge document" });
    }
});

app.patch("/api/companies/:companyId/knowledge/documents/:docId", requireTenantScope(), checkPermission("canUploadKnowledge"), async (req, res) => {
    try {
        const companyId = req.params.companyId;
        const docId = req.params.docId;
        const body = req.body || {};
        const knowledgeBaseId = body.knowledgeBaseId
            ? await resolveWriteKnowledgeBaseId(companyId, body.knowledgeBaseId)
            : undefined;
        const saved = await updateKnowledgeDocument(companyId, docId, {
            ...body,
            ...(knowledgeBaseId ? { knowledgeBaseId } : {}),
        });
        res.json({ success: true, item: saved, ...saved });
    } catch (err) {
        console.error("[api/knowledge/documents] patch error:", err.message);
        res.status(err.status || 500).json({ error: err.message || "Failed to update knowledge document" });
    }
});

app.post("/api/companies/:companyId/knowledge/upload", requireTenantScope(), checkPermission("canUploadKnowledge"), upload.single("file"), async (req, res) => {
    try {
        const companyId = req.params.companyId;
        const { title, type, knowledgeBaseId: bodyKbId } = req.body || {};
        if (!title || !req.file) {
            return res.status(400).json({ error: "title and file are required" });
        }
        const content = await parseUploadedFile(
            req.file.buffer,
            req.file.mimetype,
            req.file.originalname
        );
        const knowledgeBaseId = await resolveWriteKnowledgeBaseId(companyId, bodyKbId || null);
        const saved = await saveKnowledgeDocument({
            companyId,
            knowledgeBaseId,
            title,
            type: type || "document",
            content,
            fileName: req.file.originalname,
            source: "upload",
        });
        res.status(201).json({ success: true, contentLength: content.length, item: saved, ...saved });
    } catch (err) {
        console.error("[api/knowledge/documents/upload] error:", err.message);
        res.status(err.status || 500).json({ error: err.message || "Upload failed" });
    }
});

app.get("/api/platform/health", requirePlatformAccess(), platformHealthHandler);

app.get("/api/admin/config", requirePlatformAccess(), (req, res) => {
    const phoneId = process.env.PHONE_NUMBER_ID || "";
    res.json({
        firebase: { projectId: "ziricai" },
        whatsapp: {
            configured: Boolean(phoneId && process.env.WHATSAPP_TOKEN),
            phoneNumberId: phoneId ? `***${phoneId.slice(-4)}` : null,
        },
        openai: {
            configured: Boolean(process.env.OPENAI_API_KEY),
            model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        },
        storage: getConfiguredStorageBackend(),
        tenantScopeEnforcement: (process.env.TENANT_SCOPE_ENFORCEMENT || "lax").toLowerCase(),
        mfaEnforcement: (process.env.MFA_ENFORCEMENT || "off").toLowerCase(),
    });
});

/** Platform provisioning — company workspace (superadmin or API key) */
app.post(
    "/api/platform/provision/company",
    requirePlatformAccess(),
    authRateLimit("provision"),
    validateCompanyIdParam("body"),
    async (req, res) => {
    try {
        const body = req.body || {};
        const companyId = body.companyId || body.id;
        if (!companyId) {
            return res.status(400).json({ error: "companyId is required" });
        }
        auditLog("provision_company", { companyId, via: req.platformAuth?.via });
        const result = await provisionCompany(companyId, body);
        res.status(201).json({ success: true, ...result });
    } catch (err) {
        console.error("[api/platform/provision/company] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to provision company" });
    }
});

/**
 * Mission Control New Company — create tenant + real Auth owner + Sarah + KB + CRM.
 * No synthetic owner UIDs.
 */
app.post(
    "/api/platform/provision/operator-tenant",
    requirePlatformAccess(),
    authRateLimit("provision"),
    requireBodyFields(["name", "ownerEmail"]),
    async (req, res) => {
        try {
            const body = req.body || {};
            auditLog("provision_operator_tenant", {
                name: body.name,
                ownerEmail: body.ownerEmail,
                via: req.platformAuth?.via,
            });
            const result = await provisionOperatorTenant(body);
            res.status(201).json(result);
        } catch (err) {
            const status = err.status || 500;
            console.error("[api/platform/provision/operator-tenant] error:", err.message);
            res.status(status).json({
                error: err.message || "Failed to provision operator tenant",
                code: err.code || undefined,
                companyId: err.companyId || undefined,
            });
        }
    }
);

/** Platform provisioning — AI employee resources (superadmin or API key) */
app.post(
    "/api/platform/provision/agent",
    requirePlatformAccess(),
    authRateLimit("provision"),
    validateCompanyIdParam("body"),
    async (req, res) => {
    try {
        const body = req.body || {};
        const { companyId, agentId } = body;
        if (!companyId) {
            return res.status(400).json({ error: "companyId is required" });
        }
        auditLog("provision_agent", { companyId, agentId, via: req.platformAuth?.via });
        const result = await provisionAgent(companyId, agentId || null, body);
        res.status(201).json({ success: true, ...result });
    } catch (err) {
        console.error("[api/platform/provision/agent] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to provision agent" });
    }
});

/** Cross-links for admin UI navigation */
app.get("/api/platform/companies/:companyId/links", requirePlatformAccess(), async (req, res) => {
    try {
        const data = await getCompanyLinks(req.params.companyId);
        res.json(data);
    } catch (err) {
        console.error("[api/platform/companies/:id/links] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load company links" });
    }
});

function sendMarketplaceReadJson(res, payload, status = 200) {
    res.setHeader("Cache-Control", "private, no-store");
    res.status(status).json(payload);
}

/** AI Marketplace — browse curated industry packs (real rating aggregates) */
app.get("/api/marketplace/catalog", async (req, res) => {
    try {
        const { q, category, price, sort, audience } = req.query;
        const data = await getCustomerMarketplaceCatalog({ q, category, price, sort, audience });
        sendMarketplaceReadJson(res, data);
    } catch (err) {
        console.error("[api/marketplace/catalog] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load marketplace catalog" });
    }
});

/** AI Marketplace — pack detail with contents and real aggregate (no demo review list) */
app.get("/api/marketplace/pack/:packId", async (req, res) => {
    try {
        const data = await getCustomerPackDetail(req.params.packId);
        sendMarketplaceReadJson(res, data);
    } catch (err) {
        const status = err instanceof MarketplacePackNotFoundError || err.message?.includes("not found") ? 404 : 500;
        console.error("[api/marketplace/pack] error:", err.message);
        res.status(status).json({ error: err.message, code: err.code || undefined });
    }
});

/** AI Marketplace — published customer reviews for a pack */
app.get("/api/marketplace/packs/:packId/reviews", async (req, res) => {
    try {
        const limit = req.query.limit;
        const cursor = req.query.cursor;
        const data = await listPublicPackReviews(req.params.packId, { limit, cursor });
        sendMarketplaceReadJson(res, data);
    } catch (err) {
        if (err instanceof MarketplacePackNotFoundError) {
            return sendMarketplaceReadJson(res, { error: err.message, code: err.code }, 404);
        }
        console.error("[api/marketplace/packs/reviews] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load pack reviews" });
    }
});

/** AI Marketplace — durable rating aggregate for a pack */
app.get("/api/marketplace/packs/:packId/rating", async (req, res) => {
    try {
        const data = await getPublicPackRating(req.params.packId);
        sendMarketplaceReadJson(res, data);
    } catch (err) {
        if (err instanceof MarketplacePackNotFoundError) {
            return sendMarketplaceReadJson(res, { error: err.message, code: err.code }, 404);
        }
        console.error("[api/marketplace/packs/rating] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load pack rating" });
    }
});

/** AI Marketplace — installed packs for a tenant */
app.get("/api/marketplace/installed/:companyId", requireAuthenticatedTenantMember(), async (req, res) => {
    try {
        const data = await getInstalledPacks(req.params.companyId);
        res.json(data);
    } catch (err) {
        console.error("[api/marketplace/installed] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load installed packs" });
    }
});

/** AI Marketplace — install lifecycle (installing / installed / failed metadata only) */
app.get("/api/marketplace/lifecycle/:companyId", requireAuthenticatedTenantMember(), async (req, res) => {
    try {
        const data = await listMarketplaceInstallLifecycle(req.params.companyId);
        res.json(data);
    } catch (err) {
        console.error("[api/marketplace/lifecycle] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load marketplace lifecycle" });
    }
});

/** AI Marketplace — check for pack updates */
app.get("/api/marketplace/installed/:companyId/updates", requireAuthenticatedTenantMember(), async (req, res) => {
    try {
        const { packId } = req.query;
        const data = await checkForUpdates(req.params.companyId, packId || null);
        res.json(data);
    } catch (err) {
        console.error("[api/marketplace/updates] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to check updates" });
    }
});

/** AI Marketplace — install industry pack (supports wizard steps) */
app.post(
    "/api/marketplace/install",
    requireAuthenticatedTenantMember(),
    checkPermission("canManageStaff"),
    async (req, res) => {
    try {
        const body = req.body || {};
        const { companyId, packId, step, branding, integrations, demoMode, skipPayment } = body;
        if (!companyId) {
            return res.status(400).json({ error: "companyId is required" });
        }
        if (!packId) return res.status(400).json({ error: "packId is required" });

        const paymentBypass = resolveMarketplacePaymentBypass(req, { demoMode, skipPayment });

        const installedBy = req.tenant?.uid || req.tenant?.userId || "system";
        const wizardBase = {
            customizations: { branding },
            integrations,
            demoMode: paymentBypass.demoMode,
            skipPayment: paymentBypass.skipPayment,
            installedBy,
        };

        if (step && step !== "install") {
            const result = await runInstallWizard(companyId, packId, {
                step,
                ...wizardBase,
            });
            return res.json(result);
        }

        const result = await runInstallWizard(companyId, packId, {
            step: "install",
            branding,
            integrations,
            demoMode: paymentBypass.demoMode,
            skipPayment: paymentBypass.skipPayment,
            installedBy,
        });

        if (result.requiresPayment) {
            return res.status(402).json({
                ...result,
                error: result.message || "Payment required for this Industry Pack",
                code: "PAYMENT_REQUIRED",
            });
        }

        res.status(result.alreadyInstalled ? 200 : 201).json(result);
    } catch (err) {
        if (err instanceof MarketplaceInstallError && err.code === INSTALL_IN_PROGRESS) {
            return res.status(409).json({
                error: err.message,
                code: INSTALL_IN_PROGRESS,
                packId: err.details?.packId,
            });
        }
        console.error("[api/marketplace/install] error:", err.message);
        res.status(400).json({ error: err.message || "Failed to install pack" });
    }
});

/** AI Marketplace — apply pack version update */
app.post(
    "/api/marketplace/update",
    requireAuthenticatedTenantMember(),
    checkPermission("canManageStaff"),
    async (req, res) => {
    try {
        const { companyId, packId, targetVersion } = req.body || {};
        if (!companyId) return res.status(400).json({ error: "companyId is required" });
        if (!packId) return res.status(400).json({ error: "packId is required" });
        if (!targetVersion) return res.status(400).json({ error: "targetVersion is required" });
        const result = await applyUpdate(companyId, packId, targetVersion);
        res.json(result);
    } catch (err) {
        console.error("[api/marketplace/update] error:", err.message);
        const isVersionMismatch = /Version mismatch:/i.test(err.message || "");
        const status =
            isVersionMismatch || err.code === "MARKETPLACE_UPDATE_REGISTRY_COMMIT_FAILED"
                ? 409
                : 400;
        res.status(status).json({
            error: err.message || "Failed to apply update",
            code: err.code || (isVersionMismatch ? "MARKETPLACE_VERSION_CONFLICT" : undefined),
        });
    }
});

/** AI Marketplace — submit tenant review (installed pack only; server-resolved author) */
app.post("/api/marketplace/review", requireAuthenticatedTenantMember(), async (req, res) => {
    try {
        const { companyId, packId, rating, title, body } = req.body || {};
        if (!companyId) return res.status(400).json({ error: "companyId is required", code: "MISSING_COMPANY_ID" });
        if (!packId) return res.status(400).json({ error: "packId is required", code: "MISSING_PACK_ID" });
        if (req.body?.author != null && String(req.body.author).trim()) {
            return res.status(400).json({
                error: "author must not be supplied by the client",
                code: "CLIENT_AUTHOR_FORBIDDEN",
            });
        }
        const result = await submitMarketplacePackReview(req.tenant, { packId, rating, title, body });
        res.status(201).json({ success: true, review: result.publicReview });
    } catch (err) {
        if (err?.status === 401 || err?.code === "UNAUTHORIZED") {
            return res.status(401).json({ error: err.message || "Authentication required", code: "UNAUTHORIZED" });
        }
        if (err?.status === 400 && err?.code === "MISSING_COMPANY_ID") {
            return res.status(400).json({ error: err.message, code: err.code });
        }
        const mapped = mapMarketplaceReviewSubmitHttpStatus(err);
        if (mapped.status >= 500) {
            console.error("[api/marketplace/review] error:", err.message);
        }
        res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
    }
});

/** AI Supervisor — recent quality reviews (admin) */
app.get("/api/supervisor/reviews/:companyId", requireTenantScope(), async (req, res) => {
    try {
        const limit = Number(req.query.limit) || 20;
        const [reviews, summary] = await Promise.all([
            listSupervisorReviews(req.params.companyId, limit),
            getSupervisorSummary(req.params.companyId),
        ]);
        res.json({ ...reviews, summary });
    } catch (err) {
        console.error("[api/supervisor/reviews] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load supervisor reviews" });
    }
});

app.get("/api/knowledge", requireTenantScope({ optional: true }), async (req, res) => {
    try {
        const companyId = req.query.companyId || null;
        const items = await listKnowledgeDocuments(companyId);
        res.json({ items });
    } catch (err) {
        console.error("[api/knowledge] list error:", err.message);
        res.status(500).json({ error: err.message || "Failed to list knowledge" });
    }
});

app.post("/api/knowledge", requireTenantScope(), checkPermission("canUploadKnowledge"), async (req, res) => {
    try {
        const { companyId, title, type, content, url, knowledgeBaseId: bodyKbId } = req.body || {};
        if (!companyId || !title || !type) {
            return res.status(400).json({ error: "companyId, title, and type are required" });
        }
        const knowledgeBaseId = await resolveWriteKnowledgeBaseId(companyId, bodyKbId || null);
        const saved = await saveKnowledgeDocument({
            companyId,
            knowledgeBaseId,
            title,
            type,
            content,
            url,
            source: "mission-control",
        });
        res.json({ success: true, ...saved });
    } catch (err) {
        console.error("[api/knowledge] create error:", err.message);
        res.status(err.status || 500).json({ error: err.message || "Failed to save knowledge" });
    }
});

app.post("/api/knowledge/upload", requireTenantScope(), checkPermission("canUploadKnowledge"), upload.single("file"), async (req, res) => {
    try {
        const { companyId, title, type, knowledgeBaseId: bodyKbId } = req.body || {};
        if (!companyId || !title || !req.file) {
            return res.status(400).json({ error: "companyId, title, and file are required" });
        }
        const content = await parseUploadedFile(
            req.file.buffer,
            req.file.mimetype,
            req.file.originalname
        );
        const knowledgeBaseId = await resolveWriteKnowledgeBaseId(companyId, bodyKbId || null);
        const saved = await saveKnowledgeDocument({
            companyId,
            knowledgeBaseId,
            title,
            type: type || "document",
            content,
            fileName: req.file.originalname,
            source: "upload",
        });
        res.json({ success: true, contentLength: content.length, ...saved });
    } catch (err) {
        console.error("[api/knowledge/upload] error:", err.message);
        res.status(err.status || 500).json({ error: err.message || "Upload failed" });
    }
});

/** Bridge WhatsApp webhook memory → admin inbox (read-only). */
app.get("/api/conversations", requireTenantScope({ optional: true }), async (req, res) => {
    try {
        const companyId = req.query.companyId || null;
        const items = await listConversations({ companyId, limit: 50 });
        res.json({ items });
    } catch (err) {
        console.error("[api/conversations] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to list conversations" });
    }
});

app.get("/api/conversations/:id/messages", requireTenantScope({ optional: true }), async (req, res) => {
    try {
        const id = req.params.id;
        const history = await getConversation(id, 50);
        const items = history.map((m, idx) => ({
            id: `api-${idx}`,
            role: m.role === "assistant" ? "ai" : m.role === "user" ? "customer" : m.role,
            message: m.content,
            content: m.content,
        }));
        res.json({ items, conversation: { id, phone: id } });
    } catch (err) {
        console.error("[api/conversations/:id/messages] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load messages" });
    }
});

/** Customer CRM API */
app.get("/api/customers", requireTenantScope({ optional: true }), async (req, res) => {
    try {
        const companyId = req.query.companyId || null;
        if (process.env.NODE_ENV === "production" && !companyId) {
            return res.json({
                items: [],
                scopeRequired: true,
                message: "companyId is required in production",
            });
        }
        const items = await listCustomers({ companyId, limit: 100 });
        res.json({ items, scopeRequired: false });
    } catch (err) {
        console.error("[api/customers] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to list customers" });
    }
});

app.get("/api/customers/:phone", requireTenantScope({ optional: true }), async (req, res) => {
    try {
        const phone = normalizePhone(req.params.phone);
        const profile = await getCustomerProfile(phone);
        if (!profile) {
            return res.status(404).json({ error: "Customer not found" });
        }
        res.json({ customer: profile });
    } catch (err) {
        console.error("[api/customers/:phone] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load customer" });
    }
});

app.patch("/api/customers/:phone", requireTenantScope({ optional: true }), async (req, res) => {
    try {
        const phone = normalizePhone(req.params.phone);
        const body = req.body || {};
        let customer = await getCustomerProfile(phone);

        if (!customer && body.create !== false) {
            customer = await updateCustomer(phone, { phone, name: body.name || phone });
        }
        if (!customer) {
            return res.status(404).json({ error: "Customer not found" });
        }

        if (body.note?.text) {
            const note = await addNote(phone, { text: body.note.text, author: body.note.author || "Admin" });
            return res.json({ success: true, note, customer: await getCustomerProfile(phone) });
        }

        if (body.deleteNoteId) {
            await deleteNote(phone, body.deleteNoteId);
            return res.json({ success: true, customer: await getCustomerProfile(phone) });
        }

        if (body.task?.title) {
            const task = await addTask(phone, body.task);
            return res.json({ success: true, task, customer: await getCustomerProfile(phone) });
        }

        if (body.updateTask) {
            const task = await updateTask(phone, body.updateTask.id, body.updateTask);
            return res.json({ success: true, task, customer: await getCustomerProfile(phone) });
        }

        const patch = {};
        if (body.tags) patch.tags = body.tags;
        if (body.aiSummary != null) patch.aiSummary = body.aiSummary;
        if (body.status) patch.status = body.status;
        if (body.assignedEmployee != null) patch.assignedEmployee = body.assignedEmployee;
        if (Object.keys(patch).length) {
            await updateCustomer(phone, patch);
        }

        res.json({ success: true, customer: await getCustomerProfile(phone) });
    } catch (err) {
        console.error("[api/customers/:phone PATCH] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to update customer" });
    }
});

/** Workflow Automation Studio API — legacy in-memory builder (see automation/workflowRegistry for tenant automations) */
app.get("/api/workflows", requireTenantScope({ optional: true }), async (req, res) => {
    try {
        const companyId = req.query.companyId || null;
        const data = await listWorkflows({ companyId });
        res.json(data);
    } catch (err) {
        console.error("[api/workflows] list error:", err.message);
        res.status(500).json({ error: err.message || "Failed to list workflows" });
    }
});

app.post("/api/workflows", requireTenantScope({ optional: true }), async (req, res) => {
    try {
        const result = await createWorkflow(req.body || {});
        if (result.error) return res.status(400).json(result);
        res.status(201).json(result);
    } catch (err) {
        console.error("[api/workflows] create error:", err.message);
        res.status(500).json({ error: err.message || "Failed to create workflow" });
    }
});

app.get("/api/workflows/templates", async (req, res) => {
    try {
        const data = await listTemplates();
        res.json(data);
    } catch (err) {
        console.error("[api/workflows/templates] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to list templates" });
    }
});

app.post("/api/workflows/from-template", requireTenantScope({ optional: true }), async (req, res) => {
    try {
        const result = await installTemplate(req.body || {});
        if (result.error) return res.status(400).json(result);
        res.status(201).json(result);
    } catch (err) {
        console.error("[api/workflows/from-template] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to install template" });
    }
});

app.get("/api/workflows/:id", requireTenantScope({ optional: true }), async (req, res) => {
    try {
        const result = await getWorkflow(req.params.id);
        if (result.error) return res.status(404).json(result);
        res.json(result);
    } catch (err) {
        console.error("[api/workflows/:id] get error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load workflow" });
    }
});

app.patch("/api/workflows/:id", requireTenantScope({ optional: true }), async (req, res) => {
    try {
        const result = await updateWorkflow(req.params.id, req.body || {});
        if (result.error) return res.status(404).json(result);
        res.json(result);
    } catch (err) {
        console.error("[api/workflows/:id] patch error:", err.message);
        res.status(500).json({ error: err.message || "Failed to update workflow" });
    }
});

app.delete("/api/workflows/:id", requireTenantScope({ optional: true }), async (req, res) => {
    try {
        const result = await deleteWorkflow(req.params.id);
        if (result.error) return res.status(404).json(result);
        res.json(result);
    } catch (err) {
        console.error("[api/workflows/:id] delete error:", err.message);
        res.status(500).json({ error: err.message || "Failed to delete workflow" });
    }
});

app.post("/api/workflows/:id/publish", requireTenantScope({ optional: true }), async (req, res) => {
    try {
        const result = await publishWorkflow(req.params.id, req.body || {});
        if (result.error) return res.status(400).json(result);
        res.json(result);
    } catch (err) {
        console.error("[api/workflows/:id/publish] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to publish workflow" });
    }
});

app.post("/api/workflows/:id/rollback", requireTenantScope({ optional: true }), async (req, res) => {
    try {
        const { targetVersion, publish } = req.body || {};
        if (!targetVersion) return res.status(400).json({ error: "targetVersion is required" });
        const result = await rollbackWorkflow(req.params.id, { targetVersion, publish });
        if (result.error) return res.status(400).json(result);
        res.json(result);
    } catch (err) {
        console.error("[api/workflows/:id/rollback] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to rollback workflow" });
    }
});

app.post("/api/workflows/:id/duplicate", requireTenantScope({ optional: true }), async (req, res) => {
    try {
        const result = await duplicateWorkflow(req.params.id, req.body || {});
        if (result.error) return res.status(404).json(result);
        res.status(201).json(result);
    } catch (err) {
        console.error("[api/workflows/:id/duplicate] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to duplicate workflow" });
    }
});

app.get("/api/customers/:phone/timeline", requireTenantScope({ optional: true }), async (req, res) => {
    try {
        const phone = normalizePhone(req.params.phone);
        const items = await getTimeline(phone);
        res.json({ items });
    } catch (err) {
        console.error("[api/customers/:phone/timeline] error:", err.message);
        res.status(500).json({ error: err.message || "Failed to load timeline" });
    }
});

/** Canonical Meta WhatsApp webhook — GET verify + POST inbound */
app.get("/webhook", (req, res) => handleWhatsAppWebhook(req, res));
app.post("/webhook", (req, res) => handleWhatsAppWebhook(req, res));

/** Unified integration webhooks + monitoring API */
if (!mountIntegrationRoutesForStartup(app, mountIntegrationRoutes)) {
    console.error("[startup] Integration routes skipped for isolated startup");
}

/** Phase 3–6 Customer Operations — CRM, Inbox, Appointments, Notifications, Reports */
if (isFinanceAcceptanceRuntimeActive()) {
    mountFinanceAcceptanceRoutes(app);
    await seedFinanceAcceptanceTenantIfNeeded();
    console.error("[startup] Finance acceptance loopback mode active (memory + mock auth)");
}

mountPublicGeoRoutes(app);
mountConsumerRoutes(app);
mountProfilePhotoRoutes(app);
mountRevenueRoutes(app);
mountPlatformRevenueRoutes(app);
mountPlatformGovernanceRoutes(app);
mountSarahNetworkRoutes(app);
mountNetworkEntityRoutes(app);
mountNetworkListingRoutes(app);
mountNetworkVerificationRoutes(app);
mountRecommendationRoutes(app);
mountNetworkSearchRoutes(app);
mountNetworkAgentRoutes(app);
mountNetworkConnectionRoutes(app);
mountNetworkPlatformRoutes(app);
mountNetworkTrustRoutes(app);
mountNetworkPresenceRoutes(app);
mountNetworkPersonRoutes(app);
mountEducationRoutes(app);
mountPlatformEducationRoutes(app);
mountSachAccountingRoutes(app);
mountUserConversationRoutes(app);
mountChatPersonRoutes(app);
mountChatGroupRoutes(app);
mountChatIndexRoutes(app);
mountChatHandoverRoutes(app);
mountChatWorkRoutes(app);
mountChatUxRoutes(app);
mountDealerImageRoutes(app);
mountPersonalSarahRoutes(app);
mountSarahCallRoutes(app);
mountPersonalKnowledgeRoutes(app);
mountCustomerOpsRoutes(app);
mountAutomotiveRoutes(app);
}

export async function runBackgroundInit() {
    initEventSystem();
    initIntegrationHub();
    logRailwayEnvDiagnostics();

    const optional = ["VERIFY_TOKEN", "PHONE_NUMBER_ID", "WHATSAPP_TOKEN", "OPENAI_API_KEY"];
    const missing = optional.filter((k) => !process.env[k]);
    if (missing.length) {
        console.error("[startup] Missing optional env vars:", missing.join(", "));
    }
    if (!process.env.META_APP_SECRET && !process.env.APP_SECRET) {
        console.error("[startup] META_APP_SECRET not set — inbound WhatsApp POST /webhook will return 401");
    }

    try {
        const adapter = await getStorageAdapter();
        await seedDemoCustomersIfEmpty(adapter);
        await seedDemoTenantsIfMissing().catch((err) => {
            console.error("[startup] Demo tenant seed skipped:", err.message);
        });
        try {
            const { ensureSmilemoreDentalProductionTenant } = await import(
                "../services/storage/ensureSmilemoreDentalProduction.js"
            );
            const sm = await ensureSmilemoreDentalProductionTenant();
            if (sm.migrated) {
                console.error("[startup] Smile More Dentists production dental preset ensured for", sm.companyId);
            }
            const { seedSmilemoreDentalSarahPilot } = await import("../services/storage/seedSmilemoreDentalPilot.js");
            const seed = await seedSmilemoreDentalSarahPilot();
            if (seed.knowledgeUpserted || seed.discoverUpdated || seed.agentCreated) {
                console.error("[startup] Smile More Sarah pilot seed:", JSON.stringify(seed));
            }
        } catch (err) {
            console.error("[startup] Smile More dental production ensure skipped:", err.message);
        }
        await seedCentralMotorsPilotIfEnabled().catch((err) => {
            console.error("[startup] Central Motors pilot seed skipped:", err.message);
        });
        try {
            const { ensureClientZeroWhatsAppIntegration } = await import(
                "../services/clientZero/syncWhatsAppIntegration.js"
            );
            const czWa = await ensureClientZeroWhatsAppIntegration({ source: "startup" });
            if (czWa.linked && czWa.runtimeReady) {
                console.error("[startup] Client Zero WhatsApp linked for", czWa.companyId);
            } else if (czWa.skipped) {
                console.error("[startup] Client Zero WhatsApp sync skipped:", czWa.reason);
            } else if (czWa.error) {
                console.error("[startup] Client Zero WhatsApp sync pending:", czWa.error);
            }
        } catch (err) {
            console.error("[startup] Client Zero WhatsApp sync failed:", err.message);
        }
        await seedCustomerOpsDemoIfEmpty();
        try {
            await seedPackVersions();
        } catch (err) {
            console.error("[startup] Marketplace version seed skipped:", err.message);
        }

        if (process.env.DEFAULT_COMPANY_ID) {
            try {
                await provisionCompany(process.env.DEFAULT_COMPANY_ID, {
                    name: "Default Tenant",
                    plan: "business",
                    status: "active",
                });
                console.error("[startup] Provisioned DEFAULT_COMPANY_ID:", process.env.DEFAULT_COMPANY_ID);
            } catch (err) {
                console.error("[startup] DEFAULT_COMPANY_ID provisioning skipped:", err.message);
            }
        }

        startMessageWorker();
        const { startAiTaskWorker } = await import("../services/queue/workers/aiTaskWorker.js");
        startAiTaskWorker();
        const { startWorkforceSarahWorker } = await import("../services/queue/workers/workforceSarahWorker.js");
        startWorkforceSarahWorker();
        await initQueue();
        console.error("[startup] Storage backend:", adapter.name);

        const sarahNewsSchedulerMs = Number(process.env.SARAH_NEWS_SCHEDULER_INTERVAL_MS || 120_000);
        if (
            sarahNewsSchedulerMs > 0 &&
            String(process.env.SARAH_NEWS_SCHEDULER_ENABLED || "true").toLowerCase() !== "false"
        ) {
            const { runSarahNewsSchedulerTick } = await import(
                "../services/sarah/news/sarahNewsDeliveryService.js"
            );
            const runNews = () => {
                runSarahNewsSchedulerTick().catch((err) => {
                    console.warn("[sarahNews] scheduler tick:", err.message);
                });
            };
            setTimeout(runNews, 45_000);
            setInterval(runNews, sarahNewsSchedulerMs);
            console.error("[startup] Sarah News scheduler every", sarahNewsSchedulerMs, "ms");
        }

        const personalReminderSchedulerMs = Number(process.env.PERSONAL_SARAH_REMINDER_SCHEDULER_INTERVAL_MS || 60_000);
        if (
            personalReminderSchedulerMs > 0 &&
            String(process.env.PERSONAL_SARAH_REMINDER_SCHEDULER_ENABLED || "true").toLowerCase() !== "false"
        ) {
            const { runPersonalSarahReminderSchedulerTick } = await import(
                "../services/sarah/personal/personalSarahReminderScheduler.js"
            );
            const runReminders = () => {
                runPersonalSarahReminderSchedulerTick().catch((err) => {
                    console.warn("[personalSarahReminders] scheduler tick:", err?.message || err);
                });
            };
            setTimeout(runReminders, 30_000);
            setInterval(runReminders, personalReminderSchedulerMs);
            console.error("[startup] Personal Sarah reminder scheduler every", personalReminderSchedulerMs, "ms");
        }

        const worldMonitorMs = Number(process.env.SARAH_WORLD_MONITOR_INTERVAL_MS || 0);
        if (
            worldMonitorMs > 0 &&
            String(process.env.SARAH_WORLD_MONITOR_ENABLED || "").toLowerCase() === "true"
        ) {
            const { runSarahWorldMonitorTick } = await import(
                "../services/sarah/intelligence/sarahWorldMonitorService.js"
            );
            const runWorld = () => {
                runSarahWorldMonitorTick().catch((err) => {
                    console.warn("[sarahWorldMonitor] tick:", err.message);
                });
            };
            setTimeout(runWorld, 90_000);
            setInterval(runWorld, worldMonitorMs);
            console.error("[startup] Sarah World Monitor every", worldMonitorMs, "ms");
        }

        const proactiveIntervalMs = Number(process.env.PROACTIVE_DETECTION_INTERVAL_MS || 0);
        if (
            proactiveIntervalMs > 0 &&
            String(process.env.PROACTIVE_DETECTION_ENABLED || "").toLowerCase() === "true"
        ) {
            const { runPlatformProactiveDetectionScan } = await import(
                "../services/support/proactive/proactiveDetectionService.js"
            );
            const runScan = () => {
                runPlatformProactiveDetectionScan().catch((err) => {
                    console.error("[proactive-detection] scan error:", err.message);
                });
            };
            setTimeout(runScan, 60_000);
            setInterval(runScan, proactiveIntervalMs);
            console.error(
                "[startup] Proactive detection scheduled every",
                proactiveIntervalMs,
                "ms"
            );
        }
    } catch (err) {
        console.error("[startup] Background init error:", err.message);
    }
}
