/**
 * SC-01K-A — OpenAI Realtime function-call event parsing and validation (testable, no DOM).
 * Verified against OpenAI Realtime docs (function calling): response.function_call_arguments.done,
 * response.output_item.done, conversation.item.done, response.done (completed + output function_call).
 * Partial streams: response.function_call_arguments.delta — never execute.
 */

/** @typedef {{ toolName: string, argumentsRaw: string, providerCallId: string, eventId: string|null, responseId: string|null, source: string }} CompletedFunctionCall */

const EXECUTABLE_EVENT_TYPES = new Set([
  'response.function_call_arguments.done',
  'response.output_item.done',
  'conversation.item.done',
  'response.done',
  'response.completed',
]);

const IGNORED_PARTIAL_TYPES = new Set(['response.function_call_arguments.delta']);

/**
 * @param {unknown} ev
 */
export function isIgnoredPartialToolEvent(ev) {
  const type = String(ev?.type || '');
  return IGNORED_PARTIAL_TYPES.has(type) || type.includes('function_call_arguments.delta');
}

function readFunctionCallItem(item) {
  if (!item || item.type !== 'function_call') return null;
  if (item.status && item.status !== 'completed') return null;
  const name = String(item.name || '').trim();
  const providerCallId = String(item.call_id || '').trim();
  if (!name || !providerCallId) return null;
  const argumentsRaw =
    item.arguments == null ? '' : typeof item.arguments === 'string' ? item.arguments : JSON.stringify(item.arguments);
  return { toolName: name, argumentsRaw, providerCallId };
}

/**
 * Extract at most one completed function call per event (primary parse).
 * @param {unknown} ev
 * @returns {CompletedFunctionCall|null}
 */
export function parseCompletedFunctionCallFromEvent(ev) {
  if (!ev || typeof ev !== 'object') return null;
  const type = String(ev.type || '');
  if (isIgnoredPartialToolEvent(ev)) return null;
  if (!EXECUTABLE_EVENT_TYPES.has(type)) return null;

  const eventId = ev.event_id ? String(ev.event_id) : null;
  const responseId = ev.response_id ? String(ev.response_id) : ev.response?.id ? String(ev.response.id) : null;

  if (type === 'response.function_call_arguments.done') {
    const name = String(ev.name || '').trim();
    const providerCallId = String(ev.call_id || '').trim();
    if (!name || !providerCallId) return null;
    const argumentsRaw = ev.arguments == null ? '' : String(ev.arguments);
    return {
      toolName: name,
      argumentsRaw,
      providerCallId,
      eventId,
      responseId,
      source: type,
    };
  }

  if (type === 'response.output_item.done' || type === 'conversation.item.done') {
    const item = type === 'conversation.item.done' ? ev.item : ev.item;
    const fc = readFunctionCallItem(item);
    if (!fc) return null;
    return { ...fc, eventId, responseId, source: type };
  }

  if (type === 'response.done' || type === 'response.completed') {
    const status = String(ev.response?.status || '').toLowerCase();
    if (status && status !== 'completed') return null;
    const output = ev.response?.output;
    if (!Array.isArray(output)) return null;
    for (const item of output) {
      const fc = readFunctionCallItem(item);
      if (fc) {
        return { ...fc, eventId, responseId, source: type };
      }
    }
    return null;
  }

  return null;
}

/**
 * @param {string} argumentsRaw
 */
export function validateToolArguments(argumentsRaw) {
  const raw = String(argumentsRaw ?? '').trim();
  if (!raw) return { ok: true, args: {} };
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, args: {}, error: 'ARGUMENTS_NOT_OBJECT' };
    }
    return { ok: true, args: parsed };
  } catch {
    return { ok: false, args: {}, error: 'ARGUMENTS_INVALID_JSON' };
  }
}

export function toolOutputPayload(result) {
  if (!result) return JSON.stringify({ success: false, error: 'no_result', code: 'NO_RESULT' });
  const out = {
    success: Boolean(result.success),
    tool: result.tool || null,
    message: result.message || null,
    data: result.data || null,
    code: result.code || null,
    error: result.error || null,
  };
  return JSON.stringify(out).slice(0, 12_000);
}

function rejectionResult(code, error) {
  return { success: false, error, code };
}

/**
 * @param {object} hooks
 */
export function createSarahCallRealtimeToolEventProcessor(hooks = {}) {
  const enabled = hooks.enabled === true;
  const invokeTimeoutMs = Math.min(Math.max(Number(hooks.invokeTimeoutMs) || 45_000, 5_000), 90_000);
  const allowedTools =
    hooks.allowedTools instanceof Set
      ? hooks.allowedTools
      : new Set(Array.isArray(hooks.allowedTools) ? hooks.allowedTools : []);

  /** @type {Set<string>} */
  const seenProviderCallIds = new Set();
  /** @type {Set<string>} */
  const seenEventFingerprints = new Set();
  /** @type {Set<string>} */
  const cancelledResponseIds = new Set();
  /** @type {Map<string, Promise<void>>} */
  const inFlightByCallId = new Map();

  function send(payload) {
    hooks.sendOaiEvent?.(payload);
  }

  function submitFunctionOutput(providerCallId, result) {
    if (!providerCallId) return;
    send({
      type: 'conversation.item.create',
      item: {
        type: 'function_call_output',
        call_id: providerCallId,
        output: toolOutputPayload(result),
      },
    });
    send({
      type: 'response.create',
      response: { tool_choice: 'none' },
    });
  }

  function fingerprint(ev, parsed) {
    return `${parsed.providerCallId}::${parsed.source}::${ev?.event_id || ''}`;
  }

  function markResponseCancelled(ev) {
    const id = ev?.response_id || ev?.response?.id;
    if (id) cancelledResponseIds.add(String(id));
  }

  async function executeParsed(parsed, ev) {
    const fp = fingerprint(ev, parsed);
    if (seenProviderCallIds.has(parsed.providerCallId)) return { skipped: 'duplicate_call_id' };
    if (seenEventFingerprints.has(fp)) return { skipped: 'duplicate_event' };

    if (parsed.responseId && cancelledResponseIds.has(parsed.responseId)) {
      submitFunctionOutput(parsed.providerCallId, rejectionResult('RESPONSE_CANCELLED', 'Response was cancelled'));
      seenProviderCallIds.add(parsed.providerCallId);
      return { skipped: 'cancelled_response' };
    }

    if (typeof hooks.isCallActive === 'function' && !hooks.isCallActive()) {
      return { skipped: 'call_inactive' };
    }

    if (allowedTools.size && !allowedTools.has(parsed.toolName)) {
      seenProviderCallIds.add(parsed.providerCallId);
      seenEventFingerprints.add(fp);
      submitFunctionOutput(
        parsed.providerCallId,
        rejectionResult('SARAH_CALL_TOOL_FORBIDDEN', 'Tool not allowed during this call')
      );
      return { skipped: 'tool_forbidden' };
    }

    const argCheck = validateToolArguments(parsed.argumentsRaw);
    if (!argCheck.ok) {
      seenProviderCallIds.add(parsed.providerCallId);
      seenEventFingerprints.add(fp);
      submitFunctionOutput(
        parsed.providerCallId,
        rejectionResult(argCheck.error, 'Invalid tool arguments')
      );
      return { skipped: argCheck.error };
    }

    if (inFlightByCallId.has(parsed.providerCallId)) {
      return { skipped: 'in_flight' };
    }

    seenEventFingerprints.add(fp);

    const work = (async () => {
      let apiResult;
      let timer;
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(Object.assign(new Error('Tool invoke timeout'), { code: 'CLIENT_TOOL_TIMEOUT' })),
          invokeTimeoutMs
        );
        if (typeof timer?.unref === 'function') timer.unref();
      });
      try {
        apiResult = await Promise.race([
          hooks.invokeTool?.({
            toolName: parsed.toolName,
            arguments: argCheck.args,
            idempotencyKey: parsed.providerCallId,
            providerCallId: parsed.providerCallId,
            providerEventId: parsed.eventId,
          }),
          timeout,
        ]);
      } catch (err) {
        apiResult = {
          result: rejectionResult(err?.code || 'SARAH_CALL_TOOL_CLIENT_ERROR', err?.message || 'invoke_failed'),
        };
      } finally {
        if (timer) clearTimeout(timer);
      }
      const result = apiResult?.result || apiResult || rejectionResult('NO_RESULT', 'Empty gateway response');
      submitFunctionOutput(parsed.providerCallId, result);
      seenProviderCallIds.add(parsed.providerCallId);
    })();

    inFlightByCallId.set(parsed.providerCallId, work);
    try {
      await work;
    } finally {
      inFlightByCallId.delete(parsed.providerCallId);
    }
    return { executed: true };
  }

  function ingestRealtimeServerEvent(ev) {
    if (!enabled || !ev || typeof ev !== 'object') return { ignored: 'disabled' };
    const type = String(ev.type || '');

    if (type === 'response.cancelled' || type === 'response.failed') {
      markResponseCancelled(ev);
      return { note: 'response_cancelled' };
    }
    if (type === 'response.done' || type === 'response.completed') {
      const status = String(ev.response?.status || '').toLowerCase();
      if (status === 'cancelled' || status === 'failed' || status === 'incomplete') {
        markResponseCancelled(ev);
        return { note: 'response_terminal_non_success' };
      }
    }

    if (isIgnoredPartialToolEvent(ev)) return { ignored: 'partial' };

    const parsed = parseCompletedFunctionCallFromEvent(ev);
    if (!parsed) return { ignored: 'not_tool_completion' };

    const run = executeParsed(parsed, ev);
    return run.then((detail) => ({ accepted: true, source: parsed.source, ...detail }));
  }

  return {
    ingestRealtimeServerEvent,
    submitFunctionOutput,
    /** @internal tests */
    _state: () => ({ seenProviderCallIds, cancelledResponseIds }),
  };
}