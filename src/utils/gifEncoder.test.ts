import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHybridPalette,
  encodeAnimatedGif,
  lzwCompress,
  quantizeRgbaToPaletteIndices,
} from './gifEncoder';

test('buildHybridPalette generates exact 256 RGB colors including monochrome ramp', () => {
  const palette = buildHybridPalette();
  assert.equal(palette.length, 256 * 3);
  // Last entry (index 255) is pure white [255, 255, 255]
  assert.equal(palette[255 * 3], 255);
  assert.equal(palette[255 * 3 + 1], 255);
  assert.equal(palette[255 * 3 + 2], 255);
  // Index 216 is pure black [0, 0, 0]
  assert.equal(palette[216 * 3], 0);
});

test('quantizeRgbaToPaletteIndices maps grayscale pixels cleanly to neutral ramp', () => {
  const rgba = new Uint8ClampedArray([
    0, 0, 0, 255,
    255, 255, 255, 255,
    240, 20, 20, 255,
  ]);
  const indices = quantizeRgbaToPaletteIndices(rgba, 3);
  assert.equal(indices[0], 216);
  assert.equal(indices[1], 255);
  assert.ok(indices[2] < 216);
});

test('encodeAnimatedGif outputs valid GIF89a multi-frame container with trailer', () => {
  const width = 8;
  const height = 8;
  const frameA = new Uint8ClampedArray(width * height * 4);
  const frameB = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    frameA[i * 4] = 242;
    frameA[i * 4 + 1] = 239;
    frameA[i * 4 + 2] = 233;
    frameA[i * 4 + 3] = 255;

    frameB[i * 4] = 20;
    frameB[i * 4 + 1] = 20;
    frameB[i * 4 + 2] = 20;
    frameB[i * 4 + 3] = 255;
  }

  const bytes = encodeAnimatedGif([
    { width, height, rgba: frameA, delayMs: 700 },
    { width, height, rgba: frameB, delayMs: 900 },
  ]);

  const header = String.fromCharCode(...bytes.slice(0, 6));
  assert.equal(header, 'GIF89a');
  assert.equal(bytes[bytes.length - 1], 0x3b);
  assert.ok(bytes.length > 800);

  const lzw = lzwCompress(new Uint8Array([216, 216, 255, 255]), 8);
  assert.ok(lzw.length >= 2);
});
