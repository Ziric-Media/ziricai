/**
 * SARAH-COST-01 — per user-visible chat turn usage aggregation (no pricing changes).
 */
import { randomUUID } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import { estimateSarahCredits } from "../../revenue/sarahCreditEstimator.js";
import { estimateChatCostUsd } from "../../ai/hybridModelCatalog.js";
import { PersonalSarahTurnEvidenceRegistry } from "./personalSarahTurnEvidence.js";

const turnStorage = new AsyncLocalStorage();

/**
 * @typedef {object} PersonalSarahTurnUsageInit
 * @property {string} turnId
 * @property {string} uid
 * @property {string|null} [sessionId]
 * @property {string} [surface]
 */

export class PersonalSarahTurnUsageCollector {
    /** @param {PersonalSarahTurnUsageInit} init */
    constructor(init) {
        this.turnId = init.turnId;
        this.uid = init.uid;
        this.sessionId = init.sessionId || null;
        this.surface = init.surface || "chat";
        this.startedAt = new Date().toISOString();
        this.finalizedAt = null;
        this.outcome = "pending";
        this.errorCode = null;
        /** @type {string|null} */
        this.model = null;
        /** @type {string|null} */
        this.modelTier = null;
        this.modelCalls = 0;
        this.inputTokens = 0;
        this.outputTokens = 0;
        this.cachedInputTokens = 0;
        this.reasoningTokens = 0;
        this.toolRoundCount = 0;
        /** @type {Record<string, number>} */
        this.toolInvocations = {};
        this.toolErrors = 0;
        this.searchCalls = 0;
        this.pageExtractions = 0;
        this.searchCallsPrefetch = 0;
        this.searchCallsTool = 0;
        this.searchCallsInternal = 0;
        this.searchCallsDuplicate = 0;
        this.searchCallsCacheHit = 0;
        this.pageExtractionsDuplicate = 0;
        this.pageExtractionsCacheHit = 0;
        /** @type {Array<{ origin: string, queryHash: string, prefetchKind?: string|null, duplicate: boolean, cacheHit: boolean, network: boolean }>} */
        this.searchEvents = [];
        /** @type {Array<{ origin: string, urlHash: string, duplicate: boolean, cacheHit: boolean, network: boolean, viaExa?: boolean }>} */
        this.pageEvents = [];
        /** @type {Array<{ provider: string, kind: string, costDollars?: number|null, requestId?: string|null }>} */
        this.externalProviderEvents = [];
        /** @type {string[]} */
        this.prefetchKinds = [];
        this.evidence = new PersonalSarahTurnEvidenceRegistry();
        /** @type {import("./personalSarahResearchBudget.js").PersonalSarahTurnResearchBudget|null} */
        this.researchBudget = null;
        /** @type {string|null} */
        this.researchDepth = null;
        /** @type {string|null} */
        this.modelRouting = null;
        /** @type {string|null} */
        this.intelligenceTier = null;
        /** @type {string|null} */
        this.capabilityModule = null;
        /** @type {Array<{ callIndex: number, model: string, round?: number|null, inputTokens: number, outputTokens: number, capabilityModule?: string|null }>} */
        this.modelCallDetails = [];
        this._finalized = false;
        this._ledgerTurnId = null;
    }

    /** @param {import("openai").OpenAI.Chat.Completions.ChatCompletion["usage"]|null|undefined} usage */
    static parseOpenAiUsage(usage) {
        if (!usage) {
            return {
                inputTokens: 0,
                outputTokens: 0,
                cachedInputTokens: 0,
                reasoningTokens: 0,
            };
        }
        const inputTokens = Number(usage.prompt_tokens) || 0;
        const outputTokens = Number(usage.completion_tokens) || 0;
        const cachedInputTokens =
            Number(usage.prompt_tokens_details?.cached_tokens) ||
            Number(usage.input_tokens_details?.cached_tokens) ||
            0;
        const reasoningTokens =
            Number(usage.completion_tokens_details?.reasoning_tokens) ||
            Number(usage.output_tokens_details?.reasoning_tokens) ||
            0;
        return { inputTokens, outputTokens, cachedInputTokens, reasoningTokens };
    }

    /**
     * @param {{ model: string, modelTier?: string, usage?: object|null, round?: number, error?: string|null }} row
     */
    recordModelCall(row) {
        if (this._finalized) return;
        this.modelCalls += 1;
        if (row.model) this.model = row.model;
        if (row.modelTier) this.modelTier = row.modelTier;
        const parsed = PersonalSarahTurnUsageCollector.parseOpenAiUsage(row.usage);
        this.inputTokens += parsed.inputTokens;
        this.outputTokens += parsed.outputTokens;
        this.cachedInputTokens += parsed.cachedInputTokens;
        this.reasoningTokens += parsed.reasoningTokens;
        const mod = row.capabilityModule || this.capabilityModule || null;
        this.modelCallDetails.push({
            callIndex: this.modelCalls,
            model: row.model || this.model || "unknown",
            round: row.round ?? null,
            inputTokens: parsed.inputTokens,
            outputTokens: parsed.outputTokens,
            capabilityModule: mod,
        });
        if (row.error) {
            this.outcome = this.outcome === "pending" ? "partial" : this.outcome;
        }
    }

    /** Count one orchestrator round that returned tool_calls (not per-tool). */
    recordToolRound() {
        if (this._finalized) return;
        this.toolRoundCount += 1;
    }

    /**
     * @param {string} toolName
     * @param {{ success?: boolean }} [meta]
     */
    recordToolInvocation(toolName, meta = {}) {
        if (this._finalized) return;
        const key = String(toolName || "unknown").slice(0, 80);
        this.toolInvocations[key] = (this.toolInvocations[key] || 0) + 1;
        if (meta.success === false) this.toolErrors += 1;
    }

    /** @param {string} kind */
    recordPrefetchKind(kind) {
        if (this._finalized) return;
        const k = String(kind || "").trim();
        if (!k || this.prefetchKinds.includes(k)) return;
        this.prefetchKinds.push(k);
    }

    /**
     * @param {{
     *   origin?: string,
     *   queryHash?: string,
     *   prefetchKind?: string|null,
     *   duplicate?: boolean,
     *   cacheHit?: boolean,
     *   network?: boolean,
     *   exaInvoked?: boolean,
     *   braveHit?: boolean,
     *   providerUsage?: object[],
     * }} meta
     */
    recordSearchEvent(meta = {}) {
        if (this._finalized) return;
        const origin = String(meta.origin || "internal").toLowerCase();
        const duplicate = Boolean(meta.duplicate);
        const cacheHit = Boolean(meta.cacheHit);
        const network = meta.network !== false && !cacheHit;
        this.searchCalls += 1;
        if (origin === "prefetch") this.searchCallsPrefetch += 1;
        else if (origin === "tool") this.searchCallsTool += 1;
        else this.searchCallsInternal += 1;
        if (duplicate) this.searchCallsDuplicate += 1;
        if (cacheHit) this.searchCallsCacheHit += 1;
        if (this.searchEvents.length < 60) {
            this.searchEvents.push({
                origin,
                queryHash: String(meta.queryHash || "").slice(0, 16),
                prefetchKind: meta.prefetchKind || null,
                duplicate,
                cacheHit,
                network,
            });
        }
        if (network && meta.braveHit) this._noteProvider("brave", "search");
        if (network && meta.exaInvoked) this._noteProvider("exa", "search");
        if (network) {
            for (const row of meta.providerUsage || []) {
                if (!row?.provider) continue;
                this.externalProviderEvents.push({
                    provider: String(row.provider),
                    kind: "search",
                    costDollars: row.costDollars ?? null,
                    requestId: row.requestId ?? null,
                });
            }
        }
    }

    /**
     * @param {{
     *   origin?: string,
     *   urlHash?: string,
     *   duplicate?: boolean,
     *   cacheHit?: boolean,
     *   network?: boolean,
     *   viaExa?: boolean,
     * }} meta
     */
    recordPageEvent(meta = {}) {
        if (this._finalized) return;
        const duplicate = Boolean(meta.duplicate);
        const cacheHit = Boolean(meta.cacheHit);
        const network = meta.network !== false && !cacheHit;
        this.pageExtractions += 1;
        if (duplicate) this.pageExtractionsDuplicate += 1;
        if (cacheHit) this.pageExtractionsCacheHit += 1;
        if (this.pageEvents.length < 40) {
            this.pageEvents.push({
                origin: String(meta.origin || "internal").toLowerCase(),
                urlHash: String(meta.urlHash || "").slice(0, 16),
                duplicate,
                cacheHit,
                network,
                viaExa: Boolean(meta.viaExa),
            });
        }
        if (network && meta.viaExa) this._noteProvider("exa", "contents");
    }

    _noteProvider(provider, kind) {
        this.externalProviderEvents.push({ provider, kind, costDollars: null, requestId: null });
    }

    /**
     * Build metering object compatible with estimateSarahCredits (orchestrator fields).
     * @returns {{ inputTokens: number, outputTokens: number, toolRounds: number, model: string|null }}
     */
    toMeteringInput() {
        const toolRounds = Object.values(this.toolInvocations).reduce((a, b) => a + b, 0);
        return {
            inputTokens: this.inputTokens,
            outputTokens: this.outputTokens,
            toolRounds,
            model: this.model,
        };
    }

    /**
     * @param {{
     *   outcome: string,
     *   errorCode?: string|null,
     *   creditsCalculated?: number|null,
     *   creditsDeducted?: number|null,
     *   creditArchetype?: string|null,
     *   providerCostZar?: number|null,
     *   meteringFromOrchestrator?: object|null,
     * }} fin
     */
    finalize(fin) {
        if (this._finalized) return this.toRecord(fin);
        this._finalized = true;
        this.finalizedAt = new Date().toISOString();
        this.outcome = fin.outcome || "success";
        this.errorCode = fin.errorCode || null;
        if (fin.meteringFromOrchestrator?.model) this.model = fin.meteringFromOrchestrator.model;
        if (fin.meteringFromOrchestrator?.modelTier) this.modelTier = fin.meteringFromOrchestrator.modelTier;
        this._ledgerTurnId = this.turnId;
        return this.toRecord(fin);
    }

    toRecord(fin = {}) {
        const metering =
            fin.meteringFromOrchestrator && Number(fin.meteringFromOrchestrator.inputTokens) > 0
                ? fin.meteringFromOrchestrator
                : this.toMeteringInput();
        const est = estimateSarahCredits({
            inputTokens: metering.inputTokens,
            outputTokens: metering.outputTokens,
            toolRounds: metering.toolRounds,
            model: metering.model,
        });
        const toolRounds =
            Number(metering.toolRounds) ||
            Object.values(this.toolInvocations).reduce((a, b) => a + b, 0);
        const inputTokens = Number(metering.inputTokens) || this.inputTokens;
        const outputTokens = Number(metering.outputTokens) || this.outputTokens;
        const modelForCost = metering.model || this.model;
        let estimatedProviderCostUsd = null;
        if (this.modelCallDetails.length > 0) {
            estimatedProviderCostUsd = this.modelCallDetails.reduce((sum, row) => {
                const part = estimateChatCostUsd({
                    modelId: row.model,
                    inputTokens: row.inputTokens,
                    outputTokens: row.outputTokens,
                });
                return sum + (typeof part === "number" ? part : 0);
            }, 0);
        } else {
            estimatedProviderCostUsd = estimateChatCostUsd({
                modelId: modelForCost,
                inputTokens,
                outputTokens,
                cachedInputTokens: this.cachedInputTokens,
            });
        }

        return {
            turnId: this.turnId,
            uid: this.uid,
            sessionId: this.sessionId,
            surface: this.surface,
            startedAt: this.startedAt,
            finalizedAt: this.finalizedAt || new Date().toISOString(),
            outcome: this.outcome,
            errorCode: this.errorCode,
            model: metering.model || this.model,
            modelTier: this.modelTier,
            modelCalls: this.modelCalls,
            modelCallDetails: this.modelCallDetails.slice(),
            inputTokens,
            outputTokens,
            cachedInputTokens: this.cachedInputTokens,
            reasoningTokens: this.reasoningTokens,
            toolRounds,
            toolRoundCount: this.toolRoundCount,
            toolInvocations: { ...this.toolInvocations },
            toolErrors: this.toolErrors,
            searchCalls: this.searchCalls,
            pageExtractions: this.pageExtractions,
            searchCallsPrefetch: this.searchCallsPrefetch,
            searchCallsTool: this.searchCallsTool,
            searchCallsInternal: this.searchCallsInternal,
            searchCallsDuplicate: this.searchCallsDuplicate,
            searchCallsCacheHit: this.searchCallsCacheHit,
            pageExtractionsDuplicate: this.pageExtractionsDuplicate,
            pageExtractionsCacheHit: this.pageExtractionsCacheHit,
            searchEvents: this.searchEvents.slice(),
            pageEvents: this.pageEvents.slice(),
            evidenceSearchEntries: this.evidence.searchEntryCount,
            evidencePageEntries: this.evidence.pageEntryCount,
            prefetchKinds: [...this.prefetchKinds],
            researchDepth: this.researchDepth,
            researchBudget: this.researchBudget ? this.researchBudget.toRecord() : null,
            modelRouting: this.modelRouting,
            intelligenceTier: this.intelligenceTier,
            capabilityModule: this.capabilityModule,
            estimatedProviderCostUsd: estimatedProviderCostUsd ?? null,
            externalProviderEvents: this.externalProviderEvents.slice(0, 40),
            estimatedProviderCostZar: fin.providerCostZar ?? est.providerCostZar,
            creditsCalculated: fin.creditsCalculated ?? est.credits,
            creditArchetype: fin.creditArchetype ?? est.archetype,
            creditsDeducted: fin.creditsDeducted ?? null,
            meteringSource:
                fin.meteringFromOrchestrator && Number(fin.meteringFromOrchestrator.inputTokens) > 0
                    ? "orchestrator"
                    : "collector",
        };
    }
}

/** @returns {PersonalSarahTurnUsageCollector|null} */
export function getPersonalSarahTurnUsageCollector() {
    return turnStorage.getStore() || null;
}

/** @returns {PersonalSarahTurnEvidenceRegistry|null} */
export function getPersonalSarahTurnEvidenceRegistry() {
    return getPersonalSarahTurnUsageCollector()?.evidence || null;
}

/**
 * @param {PersonalSarahTurnUsageInit} init
 * @param {() => Promise<unknown>} fn
 */
/**
 * @template T
 * @param {PersonalSarahTurnUsageInit} init
 * @param {() => Promise<T>} fn
 * @returns {Promise<{ result: T, collector: PersonalSarahTurnUsageCollector }>}
 */
export async function runWithPersonalSarahTurnUsage(init, fn) {
    const collector = new PersonalSarahTurnUsageCollector(init);
    const result = await turnStorage.run(collector, fn);
    return { result, collector };
}

export function createPersonalSarahTurnId() {
    return `pturn_${randomUUID()}`;
}

/** @param {{ model: string, modelTier?: string, usage?: object|null, round?: number, error?: string|null }} row */
export function recordPersonalSarahModelCall(row) {
    getPersonalSarahTurnUsageCollector()?.recordModelCall(row);
}

/** @param {string} toolName @param {{ success?: boolean }} [meta] */
export function recordPersonalSarahToolInvocation(toolName, meta) {
    getPersonalSarahTurnUsageCollector()?.recordToolInvocation(toolName, meta);
}

export function recordPersonalSarahToolRound() {
    getPersonalSarahTurnUsageCollector()?.recordToolRound();
}

/** @param {string} kind */
export function recordPersonalSarahPrefetchKind(kind) {
    getPersonalSarahTurnUsageCollector()?.recordPrefetchKind(kind);
}

/** @param {Parameters<PersonalSarahTurnUsageCollector["recordSearchEvent"]>[0]} meta */
export function recordPersonalSarahSearchEvent(meta) {
    getPersonalSarahTurnUsageCollector()?.recordSearchEvent(meta);
}

/** @param {Parameters<PersonalSarahTurnUsageCollector["recordPageEvent"]>[0]} meta */
export function recordPersonalSarahPageEvent(meta) {
    getPersonalSarahTurnUsageCollector()?.recordPageEvent(meta);
}

/**
 * Complete turn usage: merge orchestrator metering + credit settlement; persist once.
 * @param {{
 *   outcome: string,
 *   errorCode?: string|null,
 *   meteringFromOrchestrator?: object|null,
 *   creditsRecorded?: object|null,
 *   dailyChatReserved?: boolean,
 * }} opts
 */
export async function completePersonalSarahTurnUsage(opts) {
    const collector = opts.collector || getPersonalSarahTurnUsageCollector();
    if (!collector) return null;
    const creditsRecorded = opts.creditsRecorded || null;
    const fin = collector.finalize({
        outcome: opts.outcome,
        errorCode: opts.errorCode || null,
        meteringFromOrchestrator: opts.meteringFromOrchestrator || null,
        creditsCalculated: creditsRecorded?.credits ?? null,
        creditsDeducted: creditsRecorded?.credits ?? null,
        creditArchetype: creditsRecorded?.archetype ?? null,
        providerCostZar: creditsRecorded?.providerCostZar ?? null,
    });
    fin.dailyChatReserved = Boolean(opts.dailyChatReserved);
    fin.creditsRecorded = Boolean(creditsRecorded);
    const { persistPersonalSarahTurnUsage } = await import("./personalSarahTurnUsageStore.js");
    await persistPersonalSarahTurnUsage(fin);
    return fin;
}

/** Public summary for API responses (no uid). */
export function sanitizeTurnUsageForClient(record) {
    if (!record) return null;
    const {
        turnId,
        sessionId,
        outcome,
        errorCode,
        model,
        modelTier,
        modelCalls,
        inputTokens,
        outputTokens,
        cachedInputTokens,
        reasoningTokens,
        toolRounds,
        toolRoundCount,
        toolInvocations,
        toolErrors,
        searchCalls,
        pageExtractions,
        searchCallsPrefetch,
        searchCallsTool,
        searchCallsDuplicate,
        searchCallsCacheHit,
        pageExtractionsDuplicate,
        pageExtractionsCacheHit,
        evidenceSearchEntries,
        evidencePageEntries,
        prefetchKinds,
        researchDepth,
        researchBudget,
        modelRouting,
        intelligenceTier,
        capabilityModule,
        modelCallDetails,
        estimatedProviderCostUsd,
        estimatedProviderCostZar,
        creditsCalculated,
        creditsDeducted,
        creditArchetype,
        creditsRecorded,
        dailyChatReserved,
        meteringSource,
    } = record;
    return {
        turnId,
        sessionId,
        outcome,
        errorCode,
        model,
        modelTier,
        modelCalls,
        inputTokens,
        outputTokens,
        cachedInputTokens,
        reasoningTokens,
        toolRounds,
        toolRoundCount,
        toolInvocations,
        toolErrors,
        searchCalls,
        pageExtractions,
        searchCallsPrefetch,
        searchCallsTool,
        searchCallsDuplicate,
        searchCallsCacheHit,
        pageExtractionsDuplicate,
        pageExtractionsCacheHit,
        evidenceSearchEntries,
        evidencePageEntries,
        prefetchKinds,
        researchDepth,
        modelRouting,
        intelligenceTier,
        capabilityModule,
        modelCallDetails: Array.isArray(modelCallDetails) ? modelCallDetails.slice(0, 24) : [],
        estimatedProviderCostUsd,
        estimatedProviderCostZar,
        creditsCalculated,
        creditsDeducted,
        creditArchetype,
        creditsRecorded,
        dailyChatReserved,
        meteringSource,
    };
}