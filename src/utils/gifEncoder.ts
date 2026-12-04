export interface GifFrameInput {
  width: number;
  height: number;
  rgba: Uint8ClampedArray | Uint8Array;
  delayMs: number;
}

/**
 * Builds a fixed 256-color palette combining a 6x6x6 RGB color cube (216 colors)
 * with 40 evenly distributed neutral grayscale levels for crisp monochrome and film strips.
 */
export function buildHybridPalette(): Uint8Array {
  const palette = new Uint8Array(256 * 3);
  let idx = 0;

  for (let r = 0; r < 6; r += 1) {
    for (let g = 0; g < 6; g += 1) {
      for (let b = 0; b < 6; b += 1) {
        palette[idx++] = Math.round((r * 255) / 5);
        palette[idx++] = Math.round((g * 255) / 5);
        palette[idx++] = Math.round((b * 255) / 5);
      }
    }
  }

  for (let gray = 0; gray < 40; gray += 1) {
    const v = Math.round((gray * 255) / 39);
    palette[idx++] = v;
    palette[idx++] = v;
    palette[idx++] = v;
  }

  return palette;
}

export function quantizeRgbaToPaletteIndices(
  rgba: Uint8ClampedArray | Uint8Array,
  pixelCount: number
): Uint8Array {
  const out = new Uint8Array(pixelCount);

  for (let i = 0; i < pixelCount; i += 1) {
    const offset = i * 4;
    const r = rgba[offset];
    const g = rgba[offset + 1];
    const b = rgba[offset + 2];

    const maxCh = r > g ? (r > b ? r : b) : g > b ? g : b;
    const minCh = r < g ? (r < b ? r : b) : g < b ? g : b;

    if (maxCh - minCh <= 10) {
      const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      const grayIdx = Math.min(39, Math.max(0, Math.round((lum * 39) / 255)));
      out[i] = 216 + grayIdx;
    } else {
      const ri = Math.round((r * 5) / 255);
      const gi = Math.round((g * 5) / 255);
      const bi = Math.round((b * 5) / 255);
      out[i] = ri * 36 + gi * 6 + bi;
    }
  }

  return out;
}

export function lzwCompress(indices: Uint8Array, minCodeSize = 8): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  const maxTableSize = 4096;

  // Packed bit stream
  const output: number[] = [];
  let bitBuffer = 0;
  let bitCount = 0;

  const writeBits = (code: number, width: number) => {
    bitBuffer |= code << bitCount;
    bitCount += width;
    while (bitCount >= 8) {
      output.push(bitBuffer & 0xff);
      bitBuffer >>>= 8;
      bitCount -= 8;
    }
  };

  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;

  // Fast flat dictionary: parent * 256 + byte -> code, -1 if absent
  // Resetting clears active entries by tracking a generation stamp
  const dictCode = new Int32Array(maxTableSize * 256);
  const dictGen = new Uint32Array(maxTableSize * 256);
  let generation = 1;

  const resetDictionary = () => {
    generation += 1;
    if (generation >= 0xfffffffe) {
      dictGen.fill(0);
      generation = 1;
    }
    codeSize = minCodeSize + 1;
    nextCode = eoiCode + 1;
  };

  writeBits(clearCode, codeSize);

  if (indices.length === 0) {
    writeBits(eoiCode, codeSize);
    if (bitCount > 0) output.push(bitBuffer & 0xff);
    return Uint8Array.from(output);
  }

  let prefix = indices[0];

  for (let i = 1; i < indices.length; i += 1) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    if (dictGen[key] === generation) {
      prefix = dictCode[key];
    } else {
      writeBits(prefix, codeSize);

      if (nextCode < maxTableSize) {
        dictGen[key] = generation;
        dictCode[key] = nextCode;
        if (nextCode === 1 << codeSize && codeSize < 12) {
          codeSize += 1;
        }
        nextCode += 1;
      } else {
        writeBits(clearCode, codeSize);
        resetDictionary();
      }
      prefix = k;
    }
  }

  writeBits(prefix, codeSize);
  writeBits(eoiCode, codeSize);
  if (bitCount > 0) {
    output.push(bitBuffer & 0xff);
  }

  return Uint8Array.from(output);
}

function pushSubBlocks(bytes: number[], payload: Uint8Array) {
  let offset = 0;
  while (offset < payload.length) {
    const chunkLen = Math.min(255, payload.length - offset);
    bytes.push(chunkLen);
    for (let i = 0; i < chunkLen; i += 1) {
      bytes.push(payload[offset + i]);
    }
    offset += chunkLen;
  }
  bytes.push(0x00); // Block terminator
}

function writeUint16LE(bytes: number[], val: number) {
  bytes.push(val & 0xff, (val >> 8) & 0xff);
}

function writeAscii(bytes: number[], text: string) {
  for (let i = 0; i < text.length; i += 1) {
    bytes.push(text.charCodeAt(i) & 0xff);
  }
}

export function encodeAnimatedGif(
  frames: GifFrameInput[],
  loopCount = 0
): Uint8Array {
  if (frames.length === 0) {
    throw new Error('Cannot encode GIF without at least one frame');
  }

  const width = Math.max(1, Math.floor(frames[0].width));
  const height = Math.max(1, Math.floor(frames[0].height));
  const palette = buildHybridPalette();
  const bytes: number[] = [];

  // 1. GIF89a Header
  writeAscii(bytes, 'GIF89a');

  // 2. Logical Screen Descriptor
  writeUint16LE(bytes, width);
  writeUint16LE(bytes, height);
  // Global color table flag (1) + color res (7) + sort (0) + GCT size (7 -> 256 colors) = 0xF7
  bytes.push(0xf7, 0x00, 0x00);

  // 3. Global Color Table (256 * 3 bytes)
  for (let i = 0; i < palette.length; i += 1) {
    bytes.push(palette[i]);
  }

  // 4. Netscape 2.0 Application Extension for infinite/custom looping
  if (frames.length > 1) {
    bytes.push(0x21, 0xff, 0x0b);
    writeAscii(bytes, 'NETSCAPE2.0');
    bytes.push(0x03, 0x01);
    writeUint16LE(bytes, loopCount);
    bytes.push(0x00);
  }

  // 5. Frames
  for (const frame of frames) {
    if (frame.width !== width || frame.height !== height) {
      throw new Error('All GIF frames must share identical dimensions');
    }
    const pixelCount = width * height;
    const indices = quantizeRgbaToPaletteIndices(frame.rgba, pixelCount);
    const compressed = lzwCompress(indices, 8);
    const delayCs = Math.max(2, Math.round(frame.delayMs / 10));

    // Graphic Control Extension
    bytes.push(0x21, 0xf9, 0x04, 0x04);
    writeUint16LE(bytes, delayCs);
    bytes.push(0x00, 0x00);

    // Image Descriptor
    bytes.push(0x2c);
    writeUint16LE(bytes, 0);
    writeUint16LE(bytes, 0);
    writeUint16LE(bytes, width);
    writeUint16LE(bytes, height);
    bytes.push(0x00); // No local color table

    // Image Data
    bytes.push(0x08); // LZW minimum code size = 8
    pushSubBlocks(bytes, compressed);
  }

  // 6. GIF Trailer
  bytes.push(0x3b);

  return Uint8Array.from(bytes);
}
