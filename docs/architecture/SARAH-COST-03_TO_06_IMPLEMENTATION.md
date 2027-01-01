# SARAH-COST-03 through COST-06 — implementation notes

**Status:** Implemented locally on `recovery/sarah-tasks-integration` (not deployed unless Spencer authorises push).  
**Tests:** `npm run test:cost-01` (includes `test/sarah-cost-programme.test.mjs`); `npm run test:swi`.

## COST-03 — context optimisation

| Mechanism | Module |
|-----------|--------|
| Prefetch char cap by research depth | `personalSarahContextOptimizer.capResearchPrefetchBlock` |
| History turn cap when system prompt is heavy | `historyTurnCapForSystemSize` |
| Slim older `role: tool` payloads in the model loop | `slimPriorToolMessages`, `formatToolResultForModelLoop` |
| Wired in orchestrator | `personalSarahOrchestrator.js` |

## COST-04 — model routing

| Behaviour | Module |
|-----------|--------|
| `light` + simple greeting on premium tier → economy model | `personalSarahModelRouting.js` |
| Deep / research prompts keep tier model | same |
| `modelRouting` on turn usage + chat metering | orchestrator + `personalSarahTurnUsage.js` |

## COST-05 — fair credit accounting

| Behaviour | Module |
|-----------|--------|
| Dynamic pre-gate estimate from message depth | `personalSarahCreditEstimate.js`, `assertConsumerSarahCreditsForRequest` |
| Session ownership check before daily turn reserve | `personalSarahRoutes.js` |
| Release daily turn on quota block, orchestrator error, or 500 | `releaseConsumerChatTurn` in routes |
| Ledger events carry `turnId` + `usageSummary` | `consumerSarahCreditMeter.js` |
| Daily credit soft cap (when configured) | meter + 429 `DAILY_CREDIT_SOFT_CAP` |

## COST-06 — usage transparency (Sarah PWA)

| Surface | Change |
|---------|--------|
| Profile → usage **Recent activity** | `formatSarahCreditUsageDetail` under each debit row |
| Chat thread | Credit line under assistant reply when `creditsLast` applied |
| API | `usageTurn` sanitized on chat success / error; `GET .../usage/turns/:turnId` |

**UX mirror:** `npm run sync:sarah-ux` after `users/` edits.

## Related

- [SARAH-COST-00](./SARAH-COST-00_CREDIT_CONSUMPTION_AUDIT.md)
- [SARAH-COST-01](./SARAH-COST-01_PER_TURN_USAGE_INSTRUMENTATION.md)
- [SARAH-COST-02](./SARAH-COST-02_INTELLIGENT_RESEARCH_CONTEXT.md) (design; phases 1–4 implemented in code)