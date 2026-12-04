import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidLiveRole,
  isValidLiveSessionId,
  isValidRelayFrame,
  parseClientLiveMessage,
  resolveRemotePreviewMode,
  RTC_FALLBACK_TIMEOUT_MS,
  shouldFallbackToRelay,
} from './liveProtocol';

test('validates live session IDs and partner roles strictly', () => {
  assert.equal(isValidLiveSessionId('abc123_-'), true);
  assert.equal(isValidLiveSessionId('short'), false);
  assert.equal(isValidLiveSessionId('../etc/passwd'), false);

  assert.equal(isValidLiveRole('partner1'), true);
  assert.equal(isValidLiveRole('partner2'), true);
  assert.equal(isValidLiveRole('admin'), false);
});

test('validates live relay frames and rejects oversized or non-image data', () => {
  assert.equal(isValidRelayFrame('data:image/jpeg;base64,AAAA'), true);
  assert.equal(isValidRelayFrame('data:text/html;base64,AAAA'), false);
  assert.equal(isValidRelayFrame('javascript:alert(1)'), false);
  assert.equal(
    isValidRelayFrame(`data:image/jpeg;base64,${'A'.repeat(210_000)}`),
    false
  );
});

test('parses valid client WebSocket messages and rejects malformed payloads', () => {
  const offer = parseClientLiveMessage(
    JSON.stringify({ type: 'rtc:offer', sdp: { type: 'offer', sdp: 'v=0...' } })
  );
  assert.deepEqual(offer, {
    type: 'rtc:offer',
    sdp: { type: 'offer', sdp: 'v=0...' },
  });

  const countdown = parseClientLiveMessage(
    JSON.stringify({ type: 'pose:countdown', value: 3 })
  );
  assert.deepEqual(countdown, { type: 'pose:countdown', value: 3 });

  const countdown10 = parseClientLiveMessage(
    JSON.stringify({ type: 'pose:countdown', value: 10 })
  );
  assert.deepEqual(countdown10, { type: 'pose:countdown', value: 10 });

  assert.equal(
    parseClientLiveMessage(JSON.stringify({ type: 'pose:countdown', value: 99 })),
    null
  );
  assert.equal(
    parseClientLiveMessage(JSON.stringify({ type: 'live:frame', frameDataUrl: 'bad' })),
    null
  );
  assert.equal(parseClientLiveMessage('not-json'), null);
});

test('evaluates WebRTC-to-relay fallback transitions and remote preview modes', () => {
  assert.equal(shouldFallbackToRelay('connected', 10_000), false);
  assert.equal(shouldFallbackToRelay('connecting', 1000), false);
  assert.equal(shouldFallbackToRelay('connecting', RTC_FALLBACK_TIMEOUT_MS), true);
  assert.equal(shouldFallbackToRelay('failed', 100), true);

  assert.equal(
    resolveRemotePreviewMode({
      hasRemoteStream: true,
      hasFallbackFrame: true,
      partner2Online: true,
    }),
    'webrtc'
  );
  assert.equal(
    resolveRemotePreviewMode({
      hasRemoteStream: false,
      hasFallbackFrame: true,
      partner2Online: true,
    }),
    'relay'
  );
  assert.equal(
    resolveRemotePreviewMode({
      hasRemoteStream: false,
      hasFallbackFrame: true,
      partner2Online: false,
    }),
    'waiting'
  );
});
