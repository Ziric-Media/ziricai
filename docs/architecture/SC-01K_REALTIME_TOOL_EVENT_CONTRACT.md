# SC-01K-A — OpenAI Realtime tool event contract (verified from provider docs)

**Source:** [OpenAI Realtime model capabilities — function calling](https://platform.openai.com/docs/guides/realtime-model-capabilities) (accessed 2026-12-31). **Not** validated on a live WebRTC session in this milestone — shapes below are doc-verified; production event ordering may add undocumented fields.

## Executable server events (complete arguments only)

| Event `type` | Execute? | Notes |
|--------------|----------|--------|
| `response.function_call_arguments.done` | **Yes (primary)** | Fields: `call_id`, `name`, `arguments` (JSON **string**), `response_id`, `item_id`, `event_id` |
| `response.output_item.done` | Yes (deduped) | `item.type === "function_call"`, `item.status === "completed"` |
| `conversation.item.done` | Yes (deduped) | Same `item` shape as above |
| `response.done` / `response.completed` | Yes (deduped) | Only when `response.status === "completed"`; scan `response.output[]` for `function_call` |
| `response.function_call_arguments.delta` | **Never** | Partial argument stream |

## Ignored / terminal without tool execution

| Event | Behaviour |
|-------|-----------|
| `response.cancelled` | Mark `response_id` cancelled; subsequent tool calls for that response return `RESPONSE_CANCELLED` output |
| `response.failed` | Same as cancelled |
| `response.done` with `status` in `cancelled`, `failed`, `incomplete` | Mark response cancelled; do not execute tools from output |

## Client return path (doc-verified)

1. `conversation.item.create` with `item.type: "function_call_output"`, `item.call_id` matching provider `call_id`, `item.output` JSON string.
2. `response.create` (optionally `response.tool_choice: "none"` on follow-up).

Implementation: `users/js/sarah-call-realtime-tool-events.mjs`.

## Deduplication keys

- **Provider `call_id`** — at most one HTTP gateway invocation and one `function_call_output` per call id.
- **`event_id` + source** — fingerprint avoids double handling when both `arguments.done` and `response.done` fire for the same call.

## Client pre-gateway checks (server remains authoritative)

- Tool name in scope allowlist (`sarah-call-tool-allowlist.mjs`, mirrors server policy).
- JSON arguments parseable as object (not array).
- Active call (`connected`, not `callEnding`).
- Bridge disabled when `realtimeProviderTools` is false.

## Remaining provider uncertainty

- Live WebRTC session may emit additional fields or ordering variants not in public docs.
- Whether `response.output_item.done` always precedes/follows `function_call_arguments.done` for a single call (handled by dedupe).
- Audio-only realtime sessions with tools enabled — follow-up `response.create` modality not E2E-tested here.