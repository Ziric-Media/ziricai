/**
 * SC-01K-A — Bridge OpenAI Realtime function-call events to Sarah Call HTTP sideband gateway.
 */
import { createSarahCallRealtimeToolEventProcessor } from './sarah-call-realtime-tool-events.mjs';
import { allowedToolNamesForScope } from './sarah-call-tool-allowlist.mjs';

/**
 * @param {{
 *   invokeTool?: Function,
 *   sendOaiEvent?: Function,
 *   enabled?: boolean,
 *   scope?: string,
 *   isCallActive?: Function,
 *   invokeTimeoutMs?: number,
 * }} hooks
 */
export function createSarahCallRealtimeToolBridge(hooks = {}) {
  const scope = hooks.scope === 'company' ? 'company' : 'personal';
  const processor = createSarahCallRealtimeToolEventProcessor({
    enabled: hooks.enabled === true,
    allowedTools: allowedToolNamesForScope(scope),
    isCallActive: hooks.isCallActive,
    invokeTool: hooks.invokeTool,
    sendOaiEvent: hooks.sendOaiEvent,
    invokeTimeoutMs: hooks.invokeTimeoutMs,
  });

  return {
    ingestRealtimeServerEvent: (ev) => {
      void processor.ingestRealtimeServerEvent(ev);
    },
    submitFunctionOutput: (callId, output) => processor.submitFunctionOutput(callId, output),
  };
}