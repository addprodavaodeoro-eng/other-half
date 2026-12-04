import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG } from '../data/presets';
import {
  areBothPartnersComplete,
  clampPoseCount,
  computeSizedCanvasGeometry,
  computeStripLayoutMetrics,
  createEmptyFrames,
  decodeSessionFromHash,
  deriveStageFromSession,
  encodeSessionForHash,
  extractHighlightLinesFromLyrics,
  formatPlaybackTime,
  formatStripDate,
  getActiveSongPack,
  getActiveSyncedLyricIndex,
  getGridLayoutDescriptor,
  getNextSlotIndex,
  isPartnerComplete,
  normalizeLinesForPoseCount,
  parseLrcLyrics,
  resizeFramesArray,
  resolveBoothTheme,
  resolveEffectivePhotoFilter,
  sanitizeAudioUrl,
} from './boothLogic';
import type { BoothConfig, BoothSession } from '../types/photobooth';

test('pose count clamping and frame array resizing across 3, 4, 5, 6 poses', () => {
  assert.equal(clampPoseCount(2), 3);
  assert.equal(clampPoseCount(3), 3);
  assert.equal(clampPoseCount(4), 4);
  assert.equal(clampPoseCount(5), 5);
  assert.equal(clampPoseCount(8), 6);

  const empty4 = createEmptyFrames(4);
  assert.equal(empty4.length, 4);
  assert.deepEqual(empty4, [null, null, null, null]);

  const resizedUp = resizeFramesArray(['a', 'b', null, null], 6);
  assert.equal(resizedUp.length, 6);
  assert.deepEqual(resizedUp, ['a', 'b', null, null, null, null]);

  const resizedDown = resizeFramesArray(['a', 'b', 'c', 'd', 'e'], 3);
  assert.deepEqual(resizedDown, ['a', 'b', 'c']);
});

test('two-partner state machine derives partner1, handoff, partner2, and completed stages', () => {
  assert.equal(getNextSlotIndex(['a', null, 'c', null]), 1);
  assert.equal(getNextSlotIndex(['a', 'b', 'c', 'd']), -1);

  assert.equal(isPartnerComplete(['a', 'b', 'c', null], 4), false);
  assert.equal(isPartnerComplete(['a', 'b', 'c', 'd'], 4), true);

  assert.equal(
    deriveStageFromSession(['a', null, null, null], [null, null, null, null], 4, false),
    'partner1'
  );
  assert.equal(
    deriveStageFromSession(['a', 'b', 'c', 'd'], [null, null, null, null], 4, false),
    'handoff'
  );
  assert.equal(
    deriveStageFromSession(['a', 'b', 'c', 'd'], [null, null, null, null], 4, true),
    'partner2'
  );
  assert.equal(
    deriveStageFromSession(['a', 'b', 'c', 'd'], ['e', 'f', 'g', 'h'], 4, true),
    'completed'
  );
  assert.equal(
    areBothPartnersComplete(['a', 'b', 'c'], ['d', 'e', 'f'], 3),
    true
  );
});

test('LRC lyric parser and synced timestamp lookup work accurately', () => {
  const sampleLrc = `[00:05.20] Ikaw pa rin ang pipiliin
[00:12.50] Sa bawat sandali
[00:20.00] Kahit malayo ka`;

  const parsed = parseLrcLyrics(sampleLrc);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].text, 'Ikaw pa rin ang pipiliin');
  assert.equal(Math.round(parsed[0].timeSec * 10), 52);

  assert.equal(getActiveSyncedLyricIndex(parsed, 1.0), 0);
  assert.equal(getActiveSyncedLyricIndex(parsed, 13.0), 1);
  assert.equal(getActiveSyncedLyricIndex(parsed, 25.0), 2);
  assert.equal(getActiveSyncedLyricIndex([], 5.0), -1);
});

test('extractHighlightLinesFromLyrics and selectedTrack override work cleanly', () => {
  const highlights = extractHighlightLinesFromLyrics(
    'Line 1\nLine 2\nLine 3\nLine 4\nLine 5\nLine 6\nLine 7\nLine 8',
    [],
    4
  );
  assert.equal(highlights.length, 4);
  assert.equal(highlights[0], 'Line 1');
  assert.equal(highlights[3], 'Line 8');

  const configWithTrack: BoothConfig = {
    ...DEFAULT_CONFIG,
    selectedTrack: {
      source: 'search',
      title: 'Pasilyo',
      artist: 'SunKissed Lola',
      audioUrl: 'https://audio-ssl.itunes.apple.com/preview.m4a',
      syncedLyrics: [
        { timeSec: 2, text: 'Ikaw at ikaw' },
        { timeSec: 8, text: 'Sa tamis ng unang halik' },
      ],
      plainLyrics: 'Ikaw at ikaw\nSa tamis ng unang halik',
    },
  };
  const pack = getActiveSongPack(configWithTrack);
  assert.equal(pack.title, 'Pasilyo');
  assert.equal(pack.artist, 'SunKissed Lola');
  assert.equal(pack.audioUrl, 'https://audio-ssl.itunes.apple.com/preview.m4a');
  assert.equal(pack.syncedLyrics?.length, 2);
});

test('song pack line normalization, audio URL sanitization, and time formatting', () => {
  const lines3 = normalizeLinesForPoseCount(['ONE', 'TWO', 'THREE', 'FOUR'], 3);
  assert.deepEqual(lines3, ['ONE', 'TWO', 'THREE']);

  assert.equal(sanitizeAudioUrl('https://example.com/song.mp3'), 'https://example.com/song.mp3');
  assert.equal(sanitizeAudioUrl('blob:http://localhost:3000/123'), 'blob:http://localhost:3000/123');
  assert.equal(sanitizeAudioUrl('javascript:alert(1)'), undefined);

  assert.equal(formatPlaybackTime(0), '0:00');
  assert.equal(formatPlaybackTime(30.4), '0:30');
  assert.equal(formatPlaybackTime(125), '2:05');
  assert.equal(formatStripDate(undefined, 'Feb 14, 2026'), 'FEB 14, 2026');
});

test('canvas strip metrics scale height accurately for poses and dedication note', () => {
  const m3 = computeStripLayoutMetrics(3);
  const m4 = computeStripLayoutMetrics(4);
  const m4Note = computeStripLayoutMetrics(4, true);

  assert.equal(m3.canvasWidth, m4.canvasWidth);
  assert.equal(m4.canvasHeight - m3.canvasHeight, m4.cellHeight + m4.rowGap);
  assert.ok(m4Note.canvasHeight > m4.canvasHeight);
});

test('theme resolution and session hash round-trip preserve keepsake fields', () => {
  const warmDark = resolveBoothTheme(DEFAULT_CONFIG, true);
  assert.equal(warmDark.isDark, true);

  const session: BoothSession = {
    id: 'test123',
    createdAt: '2026-12-02T10:00:00.000Z',
    config: {
      ...DEFAULT_CONFIG,
      partner1Name: 'Maya',
      partner2Name: 'Liam',
      dateLabel: 'DEC 02, 2026',
      dedicationNote: 'Until our next flight home',
      poseCount: 5,
    },
    partner1Frames: ['data:image/jpeg;base64,AAA', 'B', 'C', 'D', 'E'],
    partner2Frames: [null, null, null, null, null],
  };

  const hash = encodeSessionForHash(session);
  const decoded = decodeSessionFromHash(hash);
  assert.ok(decoded);
  assert.equal(decoded.config.partner1Name, 'Maya');
  assert.equal(decoded.config.partner2Name, 'Liam');
  assert.equal(decoded.config.dedicationNote, 'Until our next flight home');
});

test('computes sized template geometry across Story 9:16, 2x6, 4x6, and 1:1 with filter overrides', () => {
  const story = computeSizedCanvasGeometry({
    templateId: 'filmstrip',
    sizeId: 'story-9-16',
    poseCount: 4,
    hasDedication: true,
  });
  assert.equal(story.canvasWidth, 1080);
  assert.equal(story.canvasHeight, 1920);
  assert.equal(story.sprocketWidth, 46);
  assert.equal(story.slotRects.length, 8);

  const square = computeSizedCanvasGeometry({
    templateId: 'polaroid',
    sizeId: 'square-1-1',
    poseCount: 4,
    hasDedication: false,
  });
  assert.equal(square.canvasWidth, 1200);
  assert.equal(square.canvasHeight, 1200);
  assert.equal(square.pairsPerRow, 2);
  assert.equal(square.slotRects.length, 8);

  const grid4x6 = getGridLayoutDescriptor('print-4x6', 4);
  assert.equal(grid4x6.pairsPerRow, 2);

  assert.equal(
    resolveEffectivePhotoFilter('vivid-editorial', 'grayscale(100%)'),
    'contrast(1.14) saturate(1.24)'
  );
  assert.equal(
    resolveEffectivePhotoFilter('theme', 'sepia(18%)'),
    'sepia(18%)'
  );
});
