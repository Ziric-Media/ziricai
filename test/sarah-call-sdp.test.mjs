import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSdpForWebRtc,
  sanitizeAndroidWebRtcAnswer,
  answerSdpHasSlashInIcePwd,
} from '../services/sarah/call/sarahCallSdp.js';

test('answerSdpHasSlashInIcePwd detects slash in ice-pwd', () => {
  const raw = 'v=0\na=ice-pwd:2dZS/pD3MO55THpY1fWYnmLHrmIL/LP+';
  assert.equal(answerSdpHasSlashInIcePwd(raw), true);
  assert.equal(answerSdpHasSlashInIcePwd('v=0\na=ice-pwd:abcdefghijklmnopqrstuv'), false);
});

test('normalizeSdpForWebRtc keeps ice-pwd unquoted and strips quotes from server', () => {
  const raw = [
    'v=0',
    'o=- 0 0 IN IP4 127.0.0.1',
    's=-',
    't=0 0',
    'm=audio 9 UDP/TLS/RTP/SAVPF 0',
    'a=ice-pwd:"kKeAI52Xb1DQNG8k1AinHz3B/K98e9y1"',
  ].join('\n');
  const out = sanitizeAndroidWebRtcAnswer(raw);
  assert.match(out, /a=ice-pwd:kKeAI52Xb1DQNG8k1AinHz3B\/K98e9y1\r\n/);
  assert.doesNotMatch(out, /a=ice-pwd:"/);
});

test('normalizeSdpForWebRtc repairs space-mangled ice-pwd to plus', () => {
  const raw = 'v=0\no=- 0 0 IN IP4 0.0.0.0\ns=-\nt=0 0\nm=audio 9 UDP/TLS/RTP/SAVPF 0\na=ice-pwd:abcd efghijklmnopqrstuv';
  const out = normalizeSdpForWebRtc(raw);
  assert.match(out, /a=ice-pwd:abcd\+efghijklmnopqrstuv/);
});