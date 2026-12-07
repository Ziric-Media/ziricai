/**
 * SC-03 — Sarah Call client (WebRTC + UI). Separate from Sarah Voice (PSI-07).
 */

let hooks = {};
let config = { enabled: false, realtimeAvailable: false };
let pending = null;
let active = null;

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatDuration(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function root() {
  return document.getElementById('sc-call-root');
}

function readConsentFromDom() {
  const granted = document.querySelector('input[name="sc-call-consent"]:checked')?.value === 'granted';
  const declined = document.querySelector('input[name="sc-call-consent"]:checked')?.value === 'declined';
  const remember = Boolean(document.getElementById('sc-call-remember')?.checked);
  if (!granted && !declined) return null;
  return { transcriptConsent: granted ? 'granted' : 'declined', rememberConsent: remember };
}

function renderPreflight() {
  const r = root();
  if (!r || !pending) return;
  const title = pending.scope === 'company' ? pending.companyName || 'Company Sarah' : 'Personal Sarah';
  r.innerHTML = `
    <div class="sc-call-preflight-backdrop" data-sc-call-cancel></div>
    <div class="sc-call-preflight" role="dialog" aria-modal="true" aria-labelledby="sc-call-pref-title">
      <h2 class="sc-call-preflight__title" id="sc-call-pref-title">Voice call with Sarah</h2>
      <p class="sc-call-preflight__sub">${esc(title)}</p>
      <p class="sc-call-note">Microphone access is required. We only use it during the call.</p>
      <div class="sc-call-consent">
        <fieldset>
          <legend>Transcript</legend>
          <label><input type="radio" name="sc-call-consent" value="granted" /> Save a written transcript</label>
          <label><input type="radio" name="sc-call-consent" value="declined" /> Don't save a transcript</label>
          <label><input type="checkbox" id="sc-call-remember" /> Remember my choice</label>
        </fieldset>
      </div>
      <p class="sc-call-note">We don't keep a recording of this call by default.</p>
      <div class="sc-call-actions">
        <button type="button" class="btn btn-secondary" data-sc-call-cancel>Cancel</button>
        <button type="button" class="btn btn-primary" id="sc-call-start-btn" disabled>Start call</button>
      </div>
    </div>`;
  r.querySelectorAll('input[name="sc-call-consent"]').forEach((el) => {
    el.addEventListener('change', () => {
      const c = readConsentFromDom();
      const btn = document.getElementById('sc-call-start-btn');
      if (btn) btn.disabled = !c;
    });
  });
  r.querySelectorAll('[data-sc-call-cancel]').forEach((b) => b.addEventListener('click', closeAll));
  document.getElementById('sc-call-start-btn')?.addEventListener('click', () => void startCallFromPreflight());
}

function renderActive() {
  const r = root();
  if (!r || !active) return;
  const company = active.scope === 'company';
  const title = company ? active.companyName || 'Company Sarah' : 'Personal Sarah';
  r.innerHTML = `
    <div class="sc-call-overlay ${company ? 'sc-call-overlay--company' : ''} ${active.uiState || ''}" id="sc-call-active-overlay">
      <div class="sc-call-stage">
        <div class="sc-call-avatar" aria-hidden="true">
          <div class="sc-call-avatar__ring"></div>
          <img src="assets/sarah-avatar.svg" alt="" width="72" height="72" />
        </div>
        <p class="sc-call-status" id="sc-call-status" aria-live="polite">${esc(active.statusLabel || 'Connecting…')}</p>
        <p class="sc-call-subline">Connected · ${esc(title)}</p>
        <p class="sc-call-timer" id="sc-call-timer" aria-label="Call duration">${formatDuration(active.durationSec)}</p>
        ${active.warn ? `<p class="sc-call-warn">This call will end soon (fair use limit).</p>` : ''}
      </div>
      <div class="sc-call-controls">
        <button type="button" class="sc-call-ctl ${active.muted ? 'is-active' : ''}" id="sc-call-mute" aria-pressed="${active.muted ? 'true' : 'false'}">Mute</button>
        <button type="button" class="sc-call-ctl" id="sc-call-speaker" aria-pressed="false">Speaker</button>
        <button type="button" class="sc-call-ctl sc-call-ctl--end" id="sc-call-end">End call</button>
      </div>
    </div>`;
  document.getElementById('sc-call-mute')?.addEventListener('click', toggleMute);
  document.getElementById('sc-call-end')?.addEventListener('click', () => void endCall());
}

function renderEnded(call) {
  const r = root();
  if (!r) return;
  const transcriptLine =
    call?.transcriptAvailable
      ? '<p><button type="button" class="ms-link-btn" data-sc-call-view-transcript>View transcript</button></p>'
      : '<p class="sc-call-note">No transcript was saved.</p>';
  r.innerHTML = `
    <div class="sc-call-preflight-backdrop" data-sc-call-done></div>
    <div class="sc-call-preflight">
      <h2 class="sc-call-preflight__title">Call ended</h2>
      <p class="sc-call-preflight__sub">${formatDuration(call?.durationSec || 0)}</p>
      ${transcriptLine}
      <div class="sc-call-actions">
        ${call?.relatedSessionId || call?.conversationId ? '<button type="button" class="btn btn-secondary" data-sc-call-open-chat>Open chat</button>' : ''}
        <button type="button" class="btn btn-primary" data-sc-call-done>Done</button>
      </div>
    </div>`;
  r.querySelectorAll('[data-sc-call-done]').forEach((b) => b.addEventListener('click', closeAll));
  r.querySelector('[data-sc-call-view-transcript]')?.addEventListener('click', () => void openTranscript(call.callId));
  r.querySelector('[data-sc-call-open-chat]')?.addEventListener('click', () => {
    if (call.scope === 'company' && call.companyId && hooks.openCompanyChat) {
      hooks.openCompanyChat(call.companyId);
    } else if (hooks.openPersonalChat) {
      hooks.openPersonalChat(call.relatedSessionId);
    }
    closeAll();
  });
}

function renderFailed(code, message) {
  const r = root();
  if (!r) return;
  r.innerHTML = `
    <div class="sc-call-preflight-backdrop" data-sc-call-done></div>
    <div class="sc-call-preflight">
      <h2 class="sc-call-preflight__title">Call couldn't connect</h2>
      <p class="sc-call-note">${esc(message || code || 'Try again later.')}</p>
      <div class="sc-call-actions">
        <button type="button" class="btn btn-secondary" data-sc-call-done>Close</button>
        <button type="button" class="btn btn-primary" data-sc-call-retry>Retry</button>
      </div>
    </div>`;
  r.querySelectorAll('[data-sc-call-done]').forEach((b) => b.addEventListener('click', closeAll));
  r.querySelector('[data-sc-call-retry]')?.addEventListener('click', () => {
    if (pending) renderPreflight();
    else closeAll();
  });
}

function renderHub(calls) {
  const r = root();
  if (!r) return;
  const rows = (calls || [])
    .map((c) => {
      const label = c.scope === 'company' ? c.companyName || 'Company' : 'Personal Sarah';
      const chip =
        c.scope === 'company'
          ? '<span class="sc-call-chip sc-call-chip--company">Company</span>'
          : '<span class="sc-call-chip">Personal</span>';
      return `<li><button type="button" class="sc-call-hub-row" data-sc-call-id="${esc(c.callId)}">
        ${chip}<span style="flex:1">${esc(label)}</span>
        <span>${formatDuration(c.durationSec)}</span></button></li>`;
    })
    .join('');
  r.innerHTML = `
    <div class="sc-call-hub">
      <header class="st-subhead" style="margin-bottom:12px">
        <button type="button" class="st-back" data-sc-call-hub-close>← Back</button>
        <h2 style="margin:8px 0 0">Calls</h2>
      </header>
      <button type="button" class="btn btn-primary" style="width:100%;margin-bottom:16px" data-sc-call-personal>Call Personal Sarah</button>
      ${rows ? `<ul class="sc-call-hub-list">${rows}</ul>` : '<p class="sc-call-note">No calls yet.</p>'}
    </div>`;
  r.querySelector('[data-sc-call-hub-close]')?.addEventListener('click', closeAll);
  r.querySelector('[data-sc-call-personal]')?.addEventListener('click', () => openSarahCallPreflight({ scope: 'personal' }));
  r.querySelectorAll('[data-sc-call-id]').forEach((btn) => {
    btn.addEventListener('click', () => void showCallSummary(btn.getAttribute('data-sc-call-id')));
  });
}

async function showCallSummary(callId) {
  const res = await hooks.fetchCall?.(callId);
  if (res?.call) renderEnded(res.call);
  else hooks.toast?.(res?.error || 'Could not load call');
}

async function openTranscript(callId) {
  const res = await hooks.fetchCall?.(callId);
  const call = res?.call;
  const r = root();
  if (!r || !call?.transcriptSegments?.length) {
    hooks.toast?.('Transcript not available');
    return;
  }
  const body = call.transcriptSegments
    .map(
      (t) =>
        `<div class="sc-call-transcript-turn"><time>${esc(t.ts || '')}</time><div class="who">${t.role === 'assistant' ? 'Sarah' : 'You'}</div><p>${esc(t.text)}</p></div>`
    )
    .join('');
  r.innerHTML = `
    <div class="sc-call-transcript">
      <button type="button" class="st-back" data-sc-call-back-summary>← Back</button>
      <h2>Transcript</h2>
      <p class="sc-call-note">Computer-generated transcript. May contain errors.</p>
      ${body}
    </div>`;
  r.querySelector('[data-sc-call-back-summary]')?.addEventListener('click', () => renderEnded(call));
}

function closeAll() {
  void teardownRtc();
  pending = null;
  active = null;
  const r = root();
  if (r) {
    r.innerHTML = '';
    r.classList.add('hidden');
  }
}

function toggleMute() {
  if (!active?.micTrack) return;
  active.muted = !active.muted;
  active.micTrack.enabled = !active.muted;
  active.uiState = active.muted ? '' : 'is-listening';
  active.statusLabel = active.muted ? "You're muted" : 'Sarah is listening…';
  renderActive();
}

async function teardownRtc() {
  if (active?.heartbeatTimer) clearInterval(active.heartbeatTimer);
  if (active?.durationTimer) clearInterval(active.durationTimer);
  active?.pc?.close?.();
  active?.localStream?.getTracks?.().forEach((t) => t.stop());
  const audio = document.getElementById('sc-call-remote-audio');
  if (audio) {
    audio.pause();
    audio.removeAttribute('src');
  }
}

async function startCallFromPreflight() {
  const consent = readConsentFromDom();
  if (!consent || !pending) return;
  if (!config.enabled) {
    hooks.toast?.('Sarah Call is not available.');
    return;
  }
  if (!config.realtimeAvailable) {
    renderFailed('PROVIDER', 'Voice calls need server configuration. You can still use chat and voice notes.');
    return;
  }
  if (!window.isSecureContext) {
    renderFailed('MIC_DENIED', 'Microphone needs HTTPS.');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
    });
    const pc = new RTCPeerConnection();
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    pc.ontrack = (ev) => {
      const audio = document.getElementById('sc-call-remote-audio') || (() => {
        const el = document.createElement('audio');
        el.id = 'sc-call-remote-audio';
        el.autoplay = true;
        document.body.appendChild(el);
        return el;
      })();
      audio.srcObject = ev.streams[0];
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    active = {
      scope: pending.scope,
      companyId: pending.companyId,
      companyName: pending.companyName,
      conversationId: pending.conversationId,
      pc,
      localStream: stream,
      micTrack: stream.getAudioTracks()[0],
      muted: false,
      durationSec: 0,
      uiState: 'is-listening',
      statusLabel: 'Connecting…',
      transcriptSegments: [],
      warn: false,
    };
    pending = null;
    renderActive();

    const startRes = await hooks.startCall?.({
      scope: active.scope,
      companyId: active.companyId,
      conversationId: active.conversationId,
      sdp: offer.sdp,
      transcriptConsent: consent.transcriptConsent,
      rememberConsent: consent.rememberConsent,
    });
    if (startRes?.error || !startRes?.answerSdp) {
      throw new Error(startRes?.error || 'Call start failed');
    }
    await pc.setRemoteDescription({ type: 'answer', sdp: startRes.answerSdp });
    active.callId = startRes.callId;
    active.relatedSessionId = startRes.relatedSessionId;
    active.conversationId = startRes.conversationId;
    active.statusLabel = 'Sarah is listening…';
    active.uiState = 'is-listening';
    active.maxDurationSec = startRes.maxDurationSec;
    renderActive();

    active.durationTimer = setInterval(() => {
      active.durationSec += 1;
      const el = document.getElementById('sc-call-timer');
      if (el) el.textContent = formatDuration(active.durationSec);
    }, 1000);

    active.heartbeatTimer = setInterval(async () => {
      const hb = await hooks.heartbeatCall?.(active.callId);
      if (hb?.warn) {
        active.warn = true;
        renderActive();
      }
      if (hb?.active === false) {
        active.endFailure = hb.endReason || null;
        await endCall(true);
      }
    }, 15_000);

    bindDataChannel(pc);
  } catch (err) {
    hooks.toast?.(err?.message || 'Could not start call');
    renderFailed(err?.name === 'NotAllowedError' ? 'MIC_DENIED' : 'NETWORK', err?.message);
    await teardownRtc();
  }
}

function bindDataChannel(pc) {
  pc.ondatachannel = (ev) => {
    const ch = ev.channel;
    if (ch.label !== 'oai-events' && ch.label !== 'events') return;
    ch.onmessage = (msg) => {
      try {
        const data = JSON.parse(msg.data);
        ingestRealtimeEvent(data);
      } catch {
        /* ignore */
      }
    };
  };
  try {
    const ch = pc.createDataChannel('oai-events');
    ch.onmessage = (msg) => {
      try {
        ingestRealtimeEvent(JSON.parse(msg.data));
      } catch {
        /* ignore */
      }
    };
  } catch {
    /* optional */
  }
}

function ingestRealtimeEvent(ev) {
  if (!active) return;
  const type = ev?.type || '';
  if (type.includes('output_audio') || type.includes('response.audio')) {
    active.uiState = 'is-speaking';
    active.statusLabel = 'Sarah is speaking';
    document.getElementById('sc-call-active-overlay')?.classList.add('is-speaking');
    document.getElementById('sc-call-active-overlay')?.classList.remove('is-listening');
  }
  if (type.includes('input_audio_buffer.speech_started') || type.includes('speech_started')) {
    active.uiState = 'is-listening';
    active.statusLabel = 'Sarah is listening…';
    const el = document.getElementById('sc-call-active-overlay');
    el?.classList.add('is-listening');
    el?.classList.remove('is-speaking');
  }
  const text =
    ev?.transcript ||
    ev?.text ||
    ev?.delta ||
    (ev?.item?.content?.[0]?.transcript) ||
    (ev?.item?.content?.[0]?.text);
  if (text && typeof text === 'string' && text.length > 2) {
    const role = type.includes('assistant') || type.includes('response') ? 'assistant' : 'user';
    active.transcriptSegments.push({
      ts: formatDuration(active.durationSec),
      role,
      text: text.trim().slice(0, 4000),
    });
    if (active.transcriptSegments.length > 200) active.transcriptSegments.shift();
  }
}

async function endCall() {
  const callId = active?.callId;
  const segments = active?.transcriptSegments || [];
  const durationSec = active?.durationSec;
  const endFailure = active?.endFailure;
  const meta = {
    relatedSessionId: active?.relatedSessionId,
    conversationId: active?.conversationId,
    scope: active?.scope,
  };
  await teardownRtc();
  active = null;
  if (!callId) {
    closeAll();
    return;
  }
  const res = await hooks.endCall?.(callId, {
    failureCode: endFailure,
    transcriptSegments: segments,
  });
  const r = root();
  if (r) r.classList.remove('hidden');
  renderEnded({ ...(res?.call || { callId, durationSec }), ...meta });
}

export async function initSarahCall(clientHooks = {}) {
  hooks = clientHooks;
  const cfgRes = await hooks.fetchConfig?.();
  if (cfgRes?.config) config = cfgRes.config;
}

export function openSarahCallPreflight(opts = {}) {
  if (!config.enabled) {
    hooks.toast?.('Sarah Call is not enabled.');
    return;
  }
  pending = {
    scope: opts.scope === 'company' ? 'company' : 'personal',
    companyId: opts.companyId || null,
    companyName: opts.companyName || null,
    conversationId: opts.conversationId || null,
  };
  const r = root();
  if (r) {
    r.classList.remove('hidden');
    renderPreflight();
  }
}

export async function openSarahCallsHub() {
  const r = root();
  if (r) r.classList.remove('hidden');
  const res = await hooks.fetchHistory?.();
  renderHub(res?.calls || []);
}

export function sarahCallEnabled() {
  return Boolean(config.enabled);
}