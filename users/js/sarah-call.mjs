/**
 * SC-03 — Sarah Call client (WebRTC + UI). Separate from Sarah Voice (PSI-07).
 */
import { createSarahCallRealtimeUsageCollector } from './sarah-call-realtime-usage.mjs';
import { createSarahCallRealtimeToolBridge } from './sarah-call-realtime-tools.mjs';

let hooks = {};
let config = { enabled: false, realtimeAvailable: false };
let configLoadedAt = 0;
const CONFIG_TTL_MS = 120_000;
let pending = null;
let active = null;
let lastCallOpts = null;

const SC_CALL_ICON = {
  mute:
    '<svg class="sc-call-ctl__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1a3 3 0 00-3 3v7a3 3 0 106 0V4a3 3 0 00-3-3z" fill="none" stroke="currentColor" stroke-width="1.75"/><path d="M19 11v2a7 7 0 01-14 0v-2" fill="none" stroke="currentColor" stroke-width="1.75"/><path d="M12 18v4M8 21h8" stroke="currentColor" stroke-width="1.75"/></svg>',
  muteOn:
    '<svg class="sc-call-ctl__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 9v6m6-6v6M5 5l14 14" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>',
  speaker:
    '<svg class="sc-call-ctl__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4V5z" fill="none" stroke="currentColor" stroke-width="1.75"/><path d="M16 9a4 4 0 010 6M18.5 6.5a7.5 7.5 0 010 11" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>',
  speakerOn:
    '<svg class="sc-call-ctl__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor" opacity="0.2"/><path d="M11 5L6 9H3v6h3l5 4V5z" fill="none" stroke="currentColor" stroke-width="1.75"/><path d="M16 9a4 4 0 010 6M18.5 6.5a7.5 7.5 0 010 11" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>',
  end: '<svg class="sc-call-ctl__icon sc-call-ctl__icon--end" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
};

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

function isMobileVoiceClient() {
  if (typeof navigator === 'undefined') return false;
  return /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent || '');
}

function iceGatherTimeoutMs() {
  return isMobileVoiceClient() ? 5000 : 1500;
}

function waitForIceGatheringComplete(pc, timeoutMs = iceGatherTimeoutMs()) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      pc.removeEventListener('icegatheringstatechange', onChange);
      pc.onicecandidate = null;
      clearTimeout(timer);
      resolve();
    };
    const onChange = () => {
      if (pc.iceGatheringState === 'complete') finish();
    };
    pc.addEventListener('icegatheringstatechange', onChange);
    pc.onicecandidate = (ev) => {
      if (!ev.candidate) finish();
    };
    const timer = setTimeout(finish, timeoutMs);
  });
}

function getRemoteAudioEl() {
  let audio = document.getElementById('sc-call-remote-audio');
  if (!audio) {
    audio = document.createElement('audio');
    audio.id = 'sc-call-remote-audio';
    audio.autoplay = true;
    audio.playsInline = true;
    audio.setAttribute('playsinline', '');
    document.body.appendChild(audio);
  }
  return audio;
}

function normalizeSdpForWebRtc(sdp) {
  let text = String(sdp || '')
    .replace(/\uFEFF/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
  if (text.includes('v=0') && !text.includes('\n') && text.includes('\\n')) {
    text = text.replace(/\\n/g, '\n');
  }
  const raw = text.split('\n');
  const unfolded = [];
  for (const line of raw) {
    if (line.startsWith(' ') && unfolded.length) unfolded[unfolded.length - 1] += line.slice(1);
    else unfolded.push(line);
  }
  const lines = unfolded
    .map((line) => {
      const trimmed = line.trimEnd();
      const m = trimmed.match(/^a=ice-(pwd|ufrag):(.+)$/);
      if (!m) return trimmed;
      let val = String(m[2] || '').trim();
      if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
      if (val.includes(' ') && !val.includes('+') && /^[A-Za-z0-9+/ ]+$/.test(val)) {
        val = val.replace(/ /g, '+');
      }
      val = val.replace(/[\r\n\t]/g, '');
      return `a=ice-${m[1]}:${val}`;
    });
  const stripped = lines.filter((l) => l.length > 0 && !/^a=extmap-allow-mixed$/i.test(l.trim()));
  return `${stripped.join('\r\n')}\r\n`;
}

function isAndroidWebRtcClient() {
  return /Android/i.test(typeof navigator !== 'undefined' ? navigator.userAgent || '' : '');
}

async function applyRemoteAnswerSdp(pc, answerSdp) {
  const sdp = normalizeSdpForWebRtc(answerSdp).trim();
  if (!sdp.includes('v=0')) {
    throw new Error('Invalid voice answer from server');
  }
  const remoteDesc = { type: 'answer', sdp };
  try {
    await pc.setRemoteDescription(
      typeof RTCSessionDescription !== 'undefined'
        ? new RTCSessionDescription(remoteDesc)
        : remoteDesc
    );
  } catch (sdpErr) {
    const hint = String(sdpErr?.message || sdpErr || 'setRemoteDescription failed');
    throw new Error(`setRemoteDescription: ${hint}`);
  }
}

function decodeAnswerSdp(startRes) {
  if (isAndroidWebRtcClient() && startRes?.answerSdpB64) {
    try {
      const bin = atob(String(startRes.answerSdpB64));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
      const decoded = new TextDecoder().decode(bytes);
      if (decoded.includes('v=0')) return decoded;
    } catch {
      /* fall through */
    }
  }
  const plain = String(startRes?.answerSdp || '');
  if (plain.includes('v=0')) return plain;
  if (startRes?.answerSdpB64) {
    try {
      const bin = atob(String(startRes.answerSdpB64));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
      const decoded = new TextDecoder().decode(bytes);
      if (decoded.includes('v=0')) return decoded;
    } catch {
      /* fall through */
    }
  }
  return plain;
}

function friendlyCallError(message) {
  const msg = String(message || '').trim();
  if (!msg) return 'Try again in a moment.';
  if (/already have an active call/i.test(msg)) {
    return 'Previous call was cleared. Tap Retry.';
  }
  if (/invalid_offer|unmarshal SDP|empty SDP|multipart form|setRemoteDescription|Invalid SDP|ice-pwd/i.test(msg)) {
    return 'Audio connection failed. Tap Retry.';
  }
  if (/model|does not exist|not found/i.test(msg)) {
    return 'Voice model not available on server. Tap Retry.';
  }
  if (msg.startsWith('{')) return 'Could not reach Sarah voice. Tap Retry.';
  return msg.length > 180 ? `${msg.slice(0, 180)}…` : msg;
}

let ringback = null;

function primeCallAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!window.__scCallAudioCtx) window.__scCallAudioCtx = new Ctx();
    void window.__scCallAudioCtx.resume();
  } catch {
    /* ignore */
  }
}

function startRingback() {
  stopRingback();
  try {
    primeCallAudio();
    const ctx = window.__scCallAudioCtx;
    if (!ctx) return;
    ringback = { ctx, timers: [], oscillators: [] };
    const master = ctx.createGain();
    master.gain.value = 0.14;
    master.connect(ctx.destination);

    const playBurst = () => {
      if (!ringback) return;
      const t = ctx.currentTime;
      [425, 475].forEach((freq) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.45, t + 0.04);
        g.gain.setValueAtTime(0.45, t + 0.95);
        g.gain.linearRampToValueAtTime(0, t + 1.05);
        osc.connect(g);
        g.connect(master);
        osc.start(t);
        osc.stop(t + 1.1);
        ringback.oscillators.push(osc);
      });
    };

    playBurst();
    ringback.timers.push(setInterval(playBurst, 2800));
    void ctx.resume();
  } catch {
    /* ignore — ringback optional */
  }
}

function stopRingback() {
  if (!ringback) return;
  for (const id of ringback.timers) clearInterval(id);
  for (const osc of ringback.oscillators) {
    try {
      osc.stop();
    } catch {
      /* ignore */
    }
  }
  ringback = null;
}

function syncRemotePlaybackVolume() {
  const audio = document.getElementById('sc-call-remote-audio');
  if (!audio || !active) return;
  if (active.remoteDucked) {
    audio.muted = true;
    return;
  }
  audio.muted = false;
  audio.volume = active.speakerOn ? 1 : 0.35;
}

function duckRemotePlayback() {
  if (!active) return;
  active.remoteDucked = true;
  syncRemotePlaybackVolume();
}

function unduckRemotePlayback() {
  if (!active) return;
  active.remoteDucked = false;
  syncRemotePlaybackVolume();
}

async function applySpeakerRoute() {
  if (!active) return;
  const audio = document.getElementById('sc-call-remote-audio');
  if (!audio) return;
  syncRemotePlaybackVolume();
  if (typeof audio.setSinkId !== 'function') return;
  try {
    if (!active.speakerDevices) {
      const devices = await navigator.mediaDevices.enumerateDevices?.();
      active.speakerDevices = (devices || []).filter((d) => d.kind === 'audiooutput');
    }
    if (active.speakerOn) {
      const preferred = active.speakerDevices.find((d) => /speaker|default/i.test(d.label)) || active.speakerDevices[0];
      if (preferred?.deviceId) await audio.setSinkId(preferred.deviceId);
      else await audio.setSinkId('');
    } else if (active.earpieceDeviceId) {
      await audio.setSinkId(active.earpieceDeviceId);
    }
  } catch {
    /* route not supported on this device */
  }
}

function renderActive() {
  const r = root();
  if (!r || !active) return;
  const company = active.scope === 'company';
  const title = company ? active.companyName || 'Company Sarah' : 'Personal Sarah';
  const connLabel = active.connected ? 'Connected' : 'Calling';
  const muteIcon = active.muted ? SC_CALL_ICON.muteOn : SC_CALL_ICON.mute;
  const spkIcon = active.speakerOn ? SC_CALL_ICON.speakerOn : SC_CALL_ICON.speaker;
  r.innerHTML = `
    <div class="sc-call-overlay ${company ? 'sc-call-overlay--company' : ''} ${active.uiState || ''}" id="sc-call-active-overlay">
      <div class="sc-call-stage">
        <div class="sc-call-avatar" aria-hidden="true">
          <div class="sc-call-avatar__ring"></div>
          <img src="assets/sarah-avatar.svg" alt="" width="72" height="72" />
        </div>
        <p class="sc-call-status" id="sc-call-status" aria-live="polite">${esc(active.statusLabel || 'Connecting…')}</p>
        <p class="sc-call-subline">${esc(connLabel)} · ${esc(title)}</p>
        <p class="sc-call-timer" id="sc-call-timer" aria-label="Call duration">${formatDuration(active.durationSec)}</p>
        ${active.warn ? `<p class="sc-call-warn">This call will end soon (fair use limit).</p>` : ''}
      </div>
      <div class="sc-call-controls">
        <button type="button" class="sc-call-ctl ${active.muted ? 'is-active' : ''}" id="sc-call-mute" aria-label="${active.muted ? 'Unmute microphone' : 'Mute microphone'}" aria-pressed="${active.muted ? 'true' : 'false'}">
          ${muteIcon}
          <span class="sc-call-ctl__label">${active.muted ? 'Unmute' : 'Mute'}</span>
        </button>
        <button type="button" class="sc-call-ctl ${active.speakerOn ? 'is-active' : ''}" id="sc-call-speaker" aria-label="${active.speakerOn ? 'Use earpiece' : 'Use speaker'}" aria-pressed="${active.speakerOn ? 'true' : 'false'}">
          ${spkIcon}
          <span class="sc-call-ctl__label">Speaker</span>
        </button>
        <button type="button" class="sc-call-ctl sc-call-ctl--end" id="sc-call-end" aria-label="End call">
          ${SC_CALL_ICON.end}
          <span class="sc-call-ctl__label">End</span>
        </button>
      </div>
    </div>`;
  document.getElementById('sc-call-mute')?.addEventListener('click', toggleMute);
  document.getElementById('sc-call-speaker')?.addEventListener('click', () => void toggleSpeaker());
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
    if (lastCallOpts) void startSarahCallSession({ ...lastCallOpts, replaceActive: true });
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
  r.querySelector('[data-sc-call-personal]')?.addEventListener('click', () => void openSarahCallPreflight({ scope: 'personal' }));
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
  stopRingback();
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
  if (active.connected) {
    active.statusLabel = active.muted ? "You're muted" : 'Sarah is listening…';
  }
  renderActive();
}

async function toggleSpeaker() {
  if (!active) return;
  active.speakerOn = !active.speakerOn;
  await applySpeakerRoute();
  renderActive();
}

async function teardownRtc() {
  stopRingback();
  if (active?.heartbeatTimer) clearInterval(active.heartbeatTimer);
  if (active?.durationTimer) clearInterval(active.durationTimer);
  active?.pc?.close?.();
  active?.localStream?.getTracks?.().forEach((t) => t.stop());
  const audio = document.getElementById('sc-call-remote-audio');
  if (audio) {
    audio.pause();
    audio.removeAttribute('src');
  }
  setSarahCallBusy(false);
}

const MIC_CONSTRAINTS = {
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  },
};

function acquireMicStream() {
  if (!window.isSecureContext) {
    return Promise.reject(Object.assign(new Error('Microphone needs HTTPS.'), { name: 'NotSecureError' }));
  }
  return navigator.mediaDevices.getUserMedia(MIC_CONSTRAINTS);
}

function setSarahCallBusy(busy) {
  if (typeof window === 'undefined') return;
  window.__SC_CALL_BUSY = Boolean(busy);
  if (!busy) {
    window.__SC_CALL_NETWORK_COOLDOWN_UNTIL = Date.now() + 6000;
  }
}

async function startSarahCallSession(callOpts, { skipShell = false, preacquiredStream = null } = {}) {
  lastCallOpts = callOpts;
  if (!config.enabled) {
    hooks.toast?.('Sarah Call is not available.');
    return;
  }
  if (!config.realtimeAvailable) {
    renderFailed('PROVIDER', 'Voice calls need server configuration. You can still use chat and voice notes.');
    return;
  }
  if (typeof RTCPeerConnection === 'undefined') {
    renderFailed('NETWORK', 'Voice calls are not supported in this browser. Try Safari or Chrome on your phone.');
    return;
  }
  if (!window.isSecureContext) {
    renderFailed('MIC_DENIED', 'Microphone needs HTTPS.');
    return;
  }
  if (!skipShell) {
    showCallConnectingShell(callOpts, 'Connecting…');
  } else if (active) {
    active.statusLabel = 'Connecting…';
    renderActive();
  }
  pending = null;

  let serverCallId = null;
  try {
    const stream = preacquiredStream || (await acquireMicStream());
    const pcConfig = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
      ],
      iceCandidatePoolSize: isMobileVoiceClient() ? 8 : 4,
    };
    if (!/Android/i.test(navigator.userAgent || '')) {
      pcConfig.bundlePolicy = 'max-bundle';
    }
    const pc = new RTCPeerConnection(pcConfig);
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    pc.ontrack = (ev) => {
      const audio = getRemoteAudioEl();
      audio.srcObject = ev.streams[0];
      void applySpeakerRoute();
      void audio.play?.().catch(() => null);
    };

    attachOaiDataChannel(pc);
    const offer = await pc.createOffer({ offerToReceiveAudio: true, voiceActivityDetection: true });
    await pc.setLocalDescription(offer);
    await waitForIceGatheringComplete(pc);
    const localSdp = pc.localDescription?.sdp;
    if (!localSdp || !localSdp.includes('v=0')) {
      throw new Error('Could not prepare audio connection');
    }

    Object.assign(active, {
      pc,
      localStream: stream,
      micTrack: stream.getAudioTracks()[0],
    });
    renderActive();

    const callStartPayload = () => ({
      scope: active.scope,
      companyId: active.companyId,
      conversationId: active.conversationId,
      sdp: localSdp,
      transcriptConsent: callOpts.transcriptConsent,
      rememberConsent: callOpts.rememberConsent,
      replaceActive: Boolean(callOpts.replaceActive),
      clientPlatform: isAndroidWebRtcClient() ? 'android' : undefined,
      avoidSlashIcePwd: isAndroidWebRtcClient() ? true : undefined,
    });

    let negotiated = await hooks.startCall?.(callStartPayload());
    if (negotiated?.code === 'SARAH_CALL_ACTIVE' && !callOpts.replaceActive) {
      return startSarahCallSession({ ...callOpts, replaceActive: true }, { skipShell: true });
    }
    if (negotiated?.error || (!negotiated?.answerSdp && !negotiated?.answerSdpB64)) {
      const detail = [negotiated?.error, negotiated?.code].filter(Boolean).join(' — ');
      throw new Error(detail || 'Call start failed');
    }

    const maxSdpAttempts = isAndroidWebRtcClient() ? 3 : 1;
    let startRes = negotiated;
    for (let sdpAttempt = 0; sdpAttempt < maxSdpAttempts; sdpAttempt += 1) {
      if (sdpAttempt > 0) {
        startRes = await hooks.startCall?.({
          ...callStartPayload(),
          replaceActive: true,
        });
        if (startRes?.error || (!startRes?.answerSdp && !startRes?.answerSdpB64)) {
          throw new Error(startRes?.error || 'Call renegotiation failed');
        }
      }
      serverCallId = startRes.callId || serverCallId;
      const answerSdp = normalizeSdpForWebRtc(decodeAnswerSdp(startRes)).trim();
      if (answerSdp.startsWith('{')) {
        let detail = answerSdp;
        try {
          detail = JSON.parse(answerSdp)?.error?.message || detail;
        } catch {
          /* ignore */
        }
        throw new Error(detail);
      }
      try {
        await applyRemoteAnswerSdp(pc, answerSdp);
        negotiated = startRes;
        break;
      } catch (sdpErr) {
        const iceLine = /ice-pwd|Invalid SDP|setRemoteDescription/i.test(String(sdpErr?.message || sdpErr));
        if (!iceLine || sdpAttempt >= maxSdpAttempts - 1) throw sdpErr;
      }
    }
    startRes = negotiated;
    active.callId = startRes.callId;
    active.relatedSessionId = startRes.relatedSessionId;
    active.conversationId = startRes.conversationId;
    active.realtimeToolBridge = createSarahCallRealtimeToolBridge({
      enabled: Boolean(config.realtimeProviderTools && hooks.invokeCallTool),
      scope: active.scope,
      sendOaiEvent: sendOaiChannelEvent,
      invokeTool: (body) => hooks.invokeCallTool?.(active.callId, body),
      isCallActive: () =>
        Boolean(active?.callId && active.connected && !active.callEnding && hooks.invokeCallTool),
    });
    active.connected = true;
    active.statusLabel = 'Sarah is listening…';
    active.uiState = 'is-listening';
    active.maxDurationSec = startRes.maxDurationSec;
    stopRingback();
    await applySpeakerRoute();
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

  } catch (err) {
    stopRingback();
    console.warn('[sarah-call] connect failed', err?.message || err);
    if (serverCallId) {
      await hooks.endCall?.(serverCallId, { failureCode: 'CLIENT_CONNECT_FAILED' }).catch(() => null);
    }
    const msg = friendlyCallError(err?.message || 'Could not start call');
    hooks.toast?.(msg);
    renderFailed(err?.name === 'NotAllowedError' ? 'MIC_DENIED' : 'NETWORK', msg);
    await teardownRtc();
    active = null;
  }
}

function bindOaiEventChannel(ch) {
  if (!ch || (ch.label !== 'oai-events' && ch.label !== 'events')) return;
  if (active) active.oaiEventsChannel = ch;
  ch.onmessage = (msg) => onOaiChannelMessage(msg.data);
}

function requestInterruptAssistant() {
  if (!active || active.interruptInFlight) return;
  active.interruptInFlight = true;
  duckRemotePlayback();
  sendOaiChannelEvent({ type: 'response.cancel' });
  sendOaiChannelEvent({ type: 'output_audio_buffer.clear' });
  window.setTimeout(() => {
    if (active) active.interruptInFlight = false;
  }, 400);
}

function sendOaiChannelEvent(payload) {
  const ch = active?.oaiEventsChannel;
  if (!ch || ch.readyState !== 'open') return;
  try {
    ch.send(JSON.stringify(payload));
  } catch {
    /* optional */
  }
}

function onOaiChannelMessage(raw) {
  try {
    const ev = JSON.parse(raw);
    active?.realtimeUsageCollector?.ingestRealtimeServerEvent?.(ev);
    active?.realtimeToolBridge?.ingestRealtimeServerEvent?.(ev);
    ingestRealtimeEvent(ev);
  } catch {
    /* ignore */
  }
}

function attachOaiDataChannel(pc) {
  pc.ondatachannel = (ev) => bindOaiEventChannel(ev.channel);
  try {
    bindOaiEventChannel(pc.createDataChannel('oai-events'));
  } catch {
    /* optional */
  }
}

function ingestRealtimeEvent(ev) {
  if (!active) return;
  const type = ev?.type || '';
  if (type.includes('output_audio') || type.includes('response.audio')) {
    if (!type.includes('speech_stopped')) {
      unduckRemotePlayback();
      active.uiState = 'is-speaking';
      active.statusLabel = 'Sarah is speaking';
      document.getElementById('sc-call-active-overlay')?.classList.add('is-speaking');
      document.getElementById('sc-call-active-overlay')?.classList.remove('is-listening');
    }
  }
  if (type === 'response.done' || type === 'response.cancelled') {
    duckRemotePlayback();
    if (active.uiState === 'is-speaking') {
      active.uiState = 'is-listening';
      active.statusLabel = 'Sarah is listening…';
      const el = document.getElementById('sc-call-active-overlay');
      el?.classList.add('is-listening');
      el?.classList.remove('is-speaking');
    }
  }
  const userSpeechStarted =
    type === 'input_audio_buffer.speech_started' ||
    (type.includes('speech_started') && !type.includes('output_audio'));
  if (userSpeechStarted) {
    if (active.uiState === 'is-speaking') requestInterruptAssistant();
    else duckRemotePlayback();
    active.uiState = 'is-listening';
    active.statusLabel = 'Sarah is listening…';
    const el = document.getElementById('sc-call-active-overlay');
    el?.classList.add('is-listening');
    el?.classList.remove('is-speaking');
  }
  if (
    type === 'input_audio_buffer.speech_stopped' ||
    type === 'input_audio_buffer.committed'
  ) {
    if (active.uiState === 'is-listening' && !active.interruptInFlight) {
      unduckRemotePlayback();
    }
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
  if (active) active.callEnding = true;
  const callId = active?.callId;
  const segments = active?.transcriptSegments || [];
  const durationSec = active?.durationSec;
  const endFailure = active?.endFailure;
  const usageCollector = active?.realtimeUsageCollector;
  const realtimeUsage = usageCollector?.toRealtimeUsagePayload?.() || null;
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
  const endBody = {
    failureCode: endFailure,
    transcriptSegments: segments,
  };
  if (realtimeUsage) endBody.realtimeUsage = realtimeUsage;

  let res = await hooks.endCall?.(callId, endBody);
  if (res?.error && realtimeUsage) {
    res = await hooks.endCall?.(callId, endBody);
  }
  const r = root();
  if (r) r.classList.remove('hidden');
  renderEnded({ ...(res?.call || { callId, durationSec }), ...meta });
}

async function loadSarahCallConfig({ force = false } = {}) {
  if (!force && config.enabled && Date.now() - configLoadedAt < CONFIG_TTL_MS) {
    return { config };
  }
  const cfgRes = await hooks.fetchConfig?.();
  if (cfgRes?.config) {
    config = cfgRes.config;
    configLoadedAt = Date.now();
  }
  return cfgRes;
}

function showCallConnectingShell(callOpts, statusLabel = 'Ringing Sarah…') {
  active = {
    scope: callOpts.scope,
    companyId: callOpts.companyId,
    companyName: callOpts.companyName,
    conversationId: callOpts.conversationId,
    muted: false,
    speakerOn: true,
    connected: false,
    durationSec: 0,
    uiState: '',
    statusLabel,
    remoteDucked: false,
    interruptInFlight: false,
    transcriptSegments: [],
    realtimeUsageCollector: createSarahCallRealtimeUsageCollector(),
    warn: false,
  };
  const r = root();
  if (r) r.classList.remove('hidden');
  renderActive();
  startRingback();
}

export async function initSarahCall(clientHooks = {}) {
  hooks = clientHooks;
  await loadSarahCallConfig();
}

export async function refreshSarahCallConfig() {
  return loadSarahCallConfig();
}

export async function openSarahCallPreflight(opts = {}) {
  primeCallAudio();
  setSarahCallBusy(true);
  const callOpts = {
    scope: opts.scope === 'company' ? 'company' : 'personal',
    companyId: opts.companyId || null,
    companyName: opts.companyName || null,
    conversationId: opts.conversationId || null,
    transcriptConsent: undefined,
    rememberConsent: false,
  };
  showCallConnectingShell(callOpts, 'Connecting…');

  const cfgPromise = loadSarahCallConfig();
  const micPromise = acquireMicStream().catch((err) => err);

  const [cfgRes, micOrErrFirst] = await Promise.all([cfgPromise, micPromise]);
  const releaseMic = (stream) => {
    if (stream && !(stream instanceof Error)) stream.getTracks().forEach((t) => t.stop());
  };
  if (cfgRes?.code === 'AUTH_REQUIRED') {
    releaseMic(micOrErrFirst);
    setSarahCallBusy(false);
    closeAll();
    hooks.toast?.('Sign in to call Sarah.');
    return;
  }
  if (cfgRes?.error) {
    releaseMic(micOrErrFirst);
    setSarahCallBusy(false);
    closeAll();
    const hint =
      cfgRes.status === 404
        ? 'Sarah Call API is not on the server yet. Deploy the latest Railway API build.'
        : cfgRes.error;
    hooks.toast?.(hint);
    return;
  }
  if (!config.enabled) {
    releaseMic(micOrErrFirst);
    setSarahCallBusy(false);
    closeAll();
    hooks.toast?.('Sarah Call is turned off on the server (SARAH_CALL_ENABLED).');
    return;
  }
  const micOrErr = micOrErrFirst;
  if (micOrErr instanceof Error) {
    const msg = friendlyCallError(micOrErr.message || 'Microphone required');
    renderFailed(micOrErr.name === 'NotAllowedError' ? 'MIC_DENIED' : 'NETWORK', msg);
    active = null;
    setSarahCallBusy(false);
    return;
  }
  await startSarahCallSession(callOpts, { skipShell: true, preacquiredStream: micOrErr });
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