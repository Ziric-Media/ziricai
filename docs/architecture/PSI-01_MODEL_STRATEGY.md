# PSI-01 — Model strategy & intelligence benchmarks

**Status:** v1 (policy + benchmark harness)  
**Depends on:** PSI-00

## Model selection (runtime)

`resolvePersonalSarahModelPolicy()` in `personalSarahModelPolicy.js`:

| Priority | Condition | Model |
|----------|-----------|--------|
| 1 | `OPENAI_MODEL` set | Ops override (all users) |
| 2 | `sarahLimits.premiumModels` or `PERSONAL_SARAH_ALL_PREMIUM=true` | `PERSONAL_SARAH_PREMIUM_MODEL` (default `gpt-4o`) |
| 3 | Else | `PERSONAL_SARAH_DEFAULT_MODEL` (default `gpt-4o-mini`) |

Completion length: `PERSONAL_SARAH_MAX_COMPLETION_TOKENS` (default **2048**, max 4096).

**Consumer visibility:** `GET /api/personal-sarah/quota` → `intelligence.modelTier`, `premiumModels`, `maxCompletionTokens` (not raw model id when ops override — tier only).

**Entitlements:** Set `premiumModels: true` on paid catalogue template in RS02 when Spencer approves premium brain for a SKU.

## Benchmark harness

```bash
node scripts/psi-01-intelligence-benchmark.mjs
node scripts/psi-01-intelligence-benchmark.mjs --models gpt-4o-mini,gpt-4o
node scripts/psi-01-intelligence-benchmark.mjs --out docs/architecture/evidence/psi-01-2026-12-04.json
```

Requires `OPENAI_API_KEY`. Scenarios in `psi01BenchmarkScenarios.js` (Spencer meta Q&A, legal/medical education, writing, reasoning, conversation memory, voice accuracy).

Heuristic scoring (not LLM-judge): length floors, required disclaimers, forbidden self-limitation phrases.

## Recommended ops workflow

1. Run benchmark on `gpt-4o-mini` vs `gpt-4o` after PSI-00 prompt deploy.
2. Compare pass rate, latency, completion tokens, cost estimate (manual from OpenAI pricing).
3. Choose:
   - **Default free/starter:** `gpt-4o-mini`
   - **Premium SKU:** `premiumModels: true` → `gpt-4o` or newer
   - **Global upgrade:** set `OPENAI_MODEL` on Railway (short-term A/B)

## Unit tests

```bash
node test/psi-01-model-policy.test.mjs
node test/psi-01-scenarios.test.mjs
```

## Not in PSI-01

- Tool-calling benchmark loop (orchestrator integration test — PSI-08)
- Automatic Railway model rollout
- Deeper Work-step token caps per tier (fixed caps today: 450 / 900 / 500)