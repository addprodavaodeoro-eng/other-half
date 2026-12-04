import type { BoothConfig, SongPack, ThemePreset } from '../types/photobooth';
import { computeSizedCanvasGeometry, formatStripDate } from './boothLogic';
import { encodeAnimatedGif, type GifFrameInput } from './gifEncoder';

const CAPTURE_WIDTH = 480;
const CAPTURE_HEIGHT = 600;

export function captureVideoFrameToDataUrl(
  video: HTMLVideoElement,
  mirrored: boolean
): string {
  const canvas = document.createElement('canvas');
  canvas.width = CAPTURE_WIDTH;
  canvas.height = CAPTURE_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize capture canvas');
  }

  const vw = video.videoWidth || CAPTURE_WIDTH;
  const vh = video.videoHeight || CAPTURE_HEIGHT;
  const targetRatio = CAPTURE_WIDTH / CAPTURE_HEIGHT;
  const sourceRatio = vw / vh;

  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;

  if (sourceRatio > targetRatio) {
    sw = vh * targetRatio;
    sx = (vw - sw) / 2;
  } else {
    sh = vw / targetRatio;
    sy = (vh - sh) / 2;
  }

  ctx.save();
  if (mirrored) {
    ctx.translate(CAPTURE_WIDTH, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, CAPTURE_WIDTH, CAPTURE_HEIGHT);
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.82);
}

export function captureLiveRelayFrame(
  video: HTMLVideoElement,
  mirrored: boolean
): string | null {
  if (!video.videoWidth || !video.videoHeight) return null;
  const relayW = 240;
  const relayH = 300;
  const canvas = document.createElement('canvas');
  canvas.width = relayW;
  canvas.height = relayH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const targetRatio = relayW / relayH;
  const sourceRatio = vw / vh;

  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;
  if (sourceRatio > targetRatio) {
    sw = vh * targetRatio;
    sx = (vw - sw) / 2;
  } else {
    sh = vw / targetRatio;
    sy = (vh - sh) / 2;
  }

  ctx.save();
  if (mirrored) {
    ctx.translate(relayW, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, relayW, relayH);
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.55);
}

export function resizeImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read selected image'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('Invalid image file'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode image'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = CAPTURE_WIDTH;
        canvas.height = CAPTURE_HEIGHT;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not initialize canvas'));
          return;
        }
        const targetRatio = CAPTURE_WIDTH / CAPTURE_HEIGHT;
        const sourceRatio = img.width / img.height;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;

        if (sourceRatio > targetRatio) {
          sw = img.height * targetRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / targetRatio;
          sy = (img.height - sh) / 2;
        }

        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, CAPTURE_WIDTH, CAPTURE_HEIGHT);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load frame image'));
    img.src = src;
  });
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerRadius: number,
  color: string
): void {
  const innerRadius = outerRadius * 0.24;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export async function renderCompletedStripCanvas(options: {
  config: BoothConfig;
  theme: ThemePreset;
  song: SongPack;
  partner1Frames: (string | null)[];
  partner2Frames: (string | null)[];
  createdAt?: string;
}): Promise<string> {
  const { config, theme, song, partner1Frames, partner2Frames, createdAt } = options;
  const note = config.dedicationNote.trim();
  const hasDedication = note.length > 0;
  const templateId = config.templateId ?? 'split';
  const sizeId = config.sizeId ?? 'classic-2x6';

  const geo = computeSizedCanvasGeometry({
    templateId,
    sizeId,
    poseCount: config.poseCount,
    hasDedication,
  });

  const isFilmstrip = templateId === 'filmstrip';
  const isPolaroid = templateId === 'polaroid';
  const isPostcard = templateId === 'postcard';

  const bgColor = isFilmstrip ? '#161518' : theme.background;
  const inkColor = isFilmstrip ? '#F4EFE6' : theme.ink;
  const mutedColor = isFilmstrip ? 'rgba(244, 239, 230, 0.68)' : theme.mutedInk;
  const borderColor = isFilmstrip ? 'rgba(244, 239, 230, 0.22)' : theme.border;
  const cellBg = isFilmstrip ? '#242228' : theme.surface;

  const canvas = document.createElement('canvas');
  canvas.width = geo.canvasWidth;
  canvas.height = geo.canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  // Background paper or 35mm carrier
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, geo.canvasWidth, geo.canvasHeight);

  // Outer editorial frame border
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, geo.canvasWidth - 28, geo.canvasHeight - 28);

  // Filmstrip sprocket cutouts
  if (isFilmstrip) {
    const holeW = 20;
    const holeH = 28;
    const count = Math.max(10, Math.floor(geo.canvasHeight / 78));
    const step = (geo.canvasHeight - 80) / (count - 1);
    ctx.fillStyle = '#FAF8F4';
    for (let i = 0; i < count; i += 1) {
      const hy = Math.round(40 + i * step - holeH / 2);
      ctx.fillRect(22, hy, holeW, holeH);
      ctx.fillRect(geo.canvasWidth - 22 - holeW, hy, holeW, holeH);
    }
  }

  // Header brand title & stamp/star
  ctx.fillStyle = inkColor;
  ctx.font = '700 44px "Antonio", "Arial Narrow", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(config.brandTitle.toUpperCase(), geo.paddingX, 56);

  if (isPostcard) {
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(geo.canvasWidth - geo.paddingX - 54, 28, 54, 54);
    ctx.restore();
    drawStar(ctx, geo.canvasWidth - geo.paddingX - 27, 55, 13, inkColor);
  } else {
    drawStar(ctx, geo.canvasWidth - geo.paddingX - 14, 54, 15, inkColor);
  }

  // Partner column names (or filmstrip metadata)
  const p1Label = (config.partner1Name.trim() || 'Partner 1').toUpperCase();
  const p2Label = (config.partner2Name.trim() || 'Partner 2').toUpperCase();
  ctx.fillStyle = mutedColor;
  ctx.font = '500 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(
    isFilmstrip ? `35MM · ${p1Label} & ${p2Label}` : p1Label,
    geo.paddingX,
    108
  );
  ctx.textAlign = 'right';
  ctx.fillText(
    isFilmstrip ? `${config.poseCount} EXP` : p2Label,
    geo.canvasWidth - geo.paddingX,
    108
  );

  // Polaroid pair backing cards if active
  if (isPolaroid) {
    for (let poseIdx = 0; poseIdx < config.poseCount; poseIdx += 1) {
      const leftSlot = geo.slotRects.find(
        (s) => s.poseIndex === poseIdx && s.partner === 1
      );
      const rightSlot = geo.slotRects.find(
        (s) => s.poseIndex === poseIdx && s.partner === 2
      );
      if (leftSlot && rightSlot) {
        const cardX = leftSlot.x - 8;
        const cardY = leftSlot.y - 8;
        const cardW = rightSlot.x + rightSlot.width - leftSlot.x + 16;
        const cardH = leftSlot.height + 24;
        ctx.fillStyle = theme.isDark ? '#27252B' : '#FAF8F4';
        ctx.fillRect(cardX, cardY, cardW, cardH);
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cardX, cardY, cardW, cardH);
      }
    }
  }

  // Draw all frame slots
  for (const rect of geo.slotRects) {
    const src =
      rect.partner === 1
        ? partner1Frames[rect.poseIndex]
        : partner2Frames[rect.poseIndex];

    ctx.fillStyle = cellBg;
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height);

    if (src) {
      try {
        const img = await loadImage(src);
        ctx.save();
        ctx.beginPath();
        ctx.rect(rect.x, rect.y, rect.width, rect.height);
        ctx.clip();

        if ('filter' in ctx) {
          ctx.filter = theme.photoFilter;
        }

        const targetRatio = rect.width / rect.height;
        const imgRatio = img.width / img.height;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        if (imgRatio > targetRatio) {
          sw = img.height * targetRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / targetRatio;
          sy = (img.height - sh) / 2;
        }

        ctx.drawImage(
          img,
          sx,
          sy,
          sw,
          sh,
          rect.x,
          rect.y,
          rect.width,
          rect.height
        );
        ctx.restore();
      } catch {
        // Styled fallback cell background
      }
    }

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
  }

  // Footer dedication, song & date stamp
  const footerBaseY = geo.canvasHeight - geo.footerHeight;
  let offsetY = footerBaseY + 22;

  if (hasDedication) {
    ctx.fillStyle = inkColor;
    ctx.font = 'italic 400 20px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`"${note}"`, geo.canvasWidth / 2, offsetY + 14);
    offsetY += 42;
  }

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(geo.paddingX, offsetY);
  ctx.lineTo(geo.canvasWidth - geo.paddingX, offsetY);
  ctx.stroke();

  ctx.fillStyle = inkColor;
  ctx.font = '700 26px "Antonio", "Arial Narrow", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(song.title.toUpperCase(), geo.paddingX, offsetY + 36);

  ctx.fillStyle = mutedColor;
  ctx.font = '500 13px "DM Sans", sans-serif';
  ctx.fillText(song.artist.toUpperCase(), geo.paddingX, offsetY + 68);

  ctx.textAlign = 'right';
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.fillText(
    formatStripDate(createdAt, config.dateLabel),
    geo.canvasWidth - geo.paddingX,
    offsetY + 36
  );

  return canvas.toDataURL('image/png', 0.95);
}

export async function renderCompletedStripGif(options: {
  config: BoothConfig;
  theme: ThemePreset;
  song: SongPack;
  partner1Frames: (string | null)[];
  partner2Frames: (string | null)[];
  createdAt?: string;
}): Promise<Blob> {
  const { config, theme, song, partner1Frames, partner2Frames, createdAt } = options;
  const templateId = config.templateId ?? 'split';
  const isFilmstrip = templateId === 'filmstrip';

  const frameW = 480;
  const frameH = 540;
  const canvas = document.createElement('canvas');
  canvas.width = frameW;
  canvas.height = frameH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  const bgColor = isFilmstrip ? '#161518' : theme.background;
  const cardBg = isFilmstrip ? '#242228' : theme.surface;
  const inkColor = isFilmstrip ? '#F4EFE6' : theme.ink;
  const mutedColor = isFilmstrip ? 'rgba(244, 239, 230, 0.72)' : theme.mutedInk;
  const borderColor = isFilmstrip ? 'rgba(244, 239, 230, 0.22)' : theme.border;

  const p1Label = (config.partner1Name.trim() || 'Partner 1').toUpperCase();
  const p2Label = (config.partner2Name.trim() || 'Partner 2').toUpperCase();
  const dateText = formatStripDate(createdAt, config.dateLabel);

  const gifFrames: GifFrameInput[] = [];

  for (let poseIdx = 0; poseIdx < config.poseCount; poseIdx += 1) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, frameW, frameH);

    // Outer frame border
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, frameW - 28, frameH - 28);

    // Header
    ctx.fillStyle = inkColor;
    ctx.font = '700 26px "Antonio", "Arial Narrow", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(config.brandTitle.toUpperCase(), 32, 46);

    ctx.fillStyle = mutedColor;
    ctx.font = '500 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      `${String(poseIdx + 1).padStart(2, '0')} / ${String(config.poseCount).padStart(2, '0')}`,
      frameW - 32,
      46
    );

    // Partner names row
    ctx.textAlign = 'left';
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.fillText(p1Label, 32, 78);
    ctx.textAlign = 'right';
    ctx.fillText(p2Label, frameW - 32, 78);

    // Dual photo slots (side-by-side)
    const gap = 12;
    const cellW = Math.floor((frameW - 64 - gap) / 2);
    const cellH = Math.round(cellW * 1.25);
    const slotY = 96;

    const pair = [partner1Frames[poseIdx], partner2Frames[poseIdx]];
    for (let col = 0; col < 2; col += 1) {
      const slotX = 32 + col * (cellW + gap);
      ctx.fillStyle = cardBg;
      ctx.fillRect(slotX, slotY, cellW, cellH);

      const src = pair[col];
      if (src) {
        try {
          const img = await loadImage(src);
          ctx.save();
          ctx.beginPath();
          ctx.rect(slotX, slotY, cellW, cellH);
          ctx.clip();
          if ('filter' in ctx) {
            ctx.filter = theme.photoFilter;
          }
          const targetRatio = cellW / cellH;
          const imgRatio = img.width / img.height;
          let sx = 0;
          let sy = 0;
          let sw = img.width;
          let sh = img.height;
          if (imgRatio > targetRatio) {
            sw = img.height * targetRatio;
            sx = (img.width - sw) / 2;
          } else {
            sh = img.width / targetRatio;
            sy = (img.height - sh) / 2;
          }
          ctx.drawImage(img, sx, sy, sw, sh, slotX, slotY, cellW, cellH);
          ctx.restore();
        } catch {
          // fallback background remains
        }
      }

      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(slotX, slotY, cellW, cellH);
    }

    // Lyric cue line under photos
    const lyricLine = (
      song.lines[poseIdx] ??
      song.title ??
      'TOGETHER IN FRAME'
    ).toUpperCase();
    ctx.fillStyle = inkColor;
    ctx.font = '700 22px "Antonio", "Arial Narrow", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lyricLine, frameW / 2, slotY + cellH + 46, frameW - 64);

    // Song & date footer
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(32, frameH - 64);
    ctx.lineTo(frameW - 32, frameH - 64);
    ctx.stroke();

    ctx.fillStyle = mutedColor;
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${song.title.toUpperCase()} · ${song.artist.toUpperCase()}`, 32, frameH - 38, frameW - 180);
    ctx.textAlign = 'right';
    ctx.fillText(dateText, frameW - 32, frameH - 38);

    const imgData = ctx.getImageData(0, 0, frameW, frameH);
    gifFrames.push({
      width: frameW,
      height: frameH,
      rgba: imgData.data,
      delayMs: 850,
    });
  }

  // Final full-strip reveal card frame
  try {
    const stripDataUrl = await renderCompletedStripCanvas({
      config,
      theme,
      song,
      partner1Frames,
      partner2Frames,
      createdAt,
    });
    const stripImg = await loadImage(stripDataUrl);
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, frameW, frameH);

    const pad = 20;
    const scale = Math.min(
      (frameW - pad * 2) / stripImg.width,
      (frameH - pad * 2) / stripImg.height
    );
    const drawW = Math.round(stripImg.width * scale);
    const drawH = Math.round(stripImg.height * scale);
    const drawX = Math.round((frameW - drawW) / 2);
    const drawY = Math.round((frameH - drawH) / 2);
    ctx.drawImage(stripImg, drawX, drawY, drawW, drawH);

    const endData = ctx.getImageData(0, 0, frameW, frameH);
    gifFrames.push({
      width: frameW,
      height: frameH,
      rgba: endData.data,
      delayMs: 1700,
    });
  } catch {
    // skip summary frame if full strip failed to draw
  }

  const gifBytes = encodeAnimatedGif(gifFrames, 0);
  const copy = new Uint8Array(gifBytes.byteLength);
  copy.set(gifBytes);
  return new Blob([copy.buffer], { type: 'image/gif' });
}


