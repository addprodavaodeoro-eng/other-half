import {
  DEFAULT_CONFIG,
  FILTER_OPTIONS,
  SIZE_DEFINITIONS,
  SONG_PACKS,
  THEME_PRESETS,
} from '../data/presets';
import type {
  BoothConfig,
  BoothSession,
  BoothStage,
  FilterPresetId,
  PoseCount,
  SizeDefinition,
  SongPack,
  StripSizeId,
  StripTemplateId,
  SyncedLyricLine,
  ThemePreset,
  TimerSeconds,
} from '../types/photobooth';

export const VALID_POSE_COUNTS: readonly PoseCount[] = [3, 4, 5, 6];
export const VALID_TIMER_SECONDS: readonly TimerSeconds[] = [3, 5, 10];

export function clampPoseCount(value: number): PoseCount {
  if (value <= 3) return 3;
  if (value === 4) return 4;
  if (value === 5) return 5;
  return 6;
}

export function createEmptyFrames(poseCount: PoseCount): (string | null)[] {
  return Array.from({ length: poseCount }, () => null);
}

export function resizeFramesArray(
  frames: (string | null)[],
  poseCount: PoseCount
): (string | null)[] {
  return Array.from({ length: poseCount }, (_, idx) => frames[idx] ?? null);
}

export function getNextSlotIndex(frames: (string | null)[]): number {
  return frames.findIndex((frame) => frame === null);
}

export function isPartnerComplete(
  frames: (string | null)[],
  poseCount: PoseCount
): boolean {
  if (frames.length < poseCount) return false;
  for (let i = 0; i < poseCount; i += 1) {
    if (!frames[i]) return false;
  }
  return true;
}

export function areBothPartnersComplete(
  partner1Frames: (string | null)[],
  partner2Frames: (string | null)[],
  poseCount: PoseCount
): boolean {
  return (
    isPartnerComplete(partner1Frames, poseCount) &&
    isPartnerComplete(partner2Frames, poseCount)
  );
}

export function deriveStageFromSession(
  partner1Frames: (string | null)[],
  partner2Frames: (string | null)[],
  poseCount: PoseCount,
  isSharedEntry: boolean
): BoothStage {
  const p1Done = isPartnerComplete(partner1Frames, poseCount);
  const p2Done = isPartnerComplete(partner2Frames, poseCount);

  if (p1Done && p2Done) return 'completed';
  if (p1Done && isSharedEntry) return 'partner2';
  if (p1Done && !isSharedEntry) return 'handoff';
  return 'partner1';
}

export function parseLrcLyrics(lrcText: string): SyncedLyricLine[] {
  if (!lrcText || typeof lrcText !== 'string') return [];
  const lines = lrcText.split(/\r?\n/);
  const parsed: SyncedLyricLine[] = [];
  const tagRe = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

  for (const rawLine of lines) {
    const matches = [...rawLine.matchAll(tagRe)];
    if (matches.length === 0) continue;
    const text = rawLine.replace(tagRe, '').trim();
    if (!text) continue;
    for (const match of matches) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      const fracRaw = match[3] ?? '0';
      const fracSec =
        fracRaw.length === 3
          ? parseInt(fracRaw, 10) / 1000
          : parseInt(fracRaw, 10) / 100;
      const timeSec = minutes * 60 + seconds + fracSec;
      parsed.push({ timeSec, text });
    }
  }

  return parsed.sort((a, b) => a.timeSec - b.timeSec);
}

export function getActiveSyncedLyricIndex(
  lines: SyncedLyricLine[],
  currentTimeSec: number
): number {
  if (!lines || lines.length === 0) return -1;
  let activeIdx = 0;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].timeSec <= currentTimeSec + 0.15) {
      activeIdx = i;
    } else {
      break;
    }
  }
  return activeIdx;
}

export function extractHighlightLinesFromLyrics(
  plainLyrics: string,
  syncedLyrics: SyncedLyricLine[],
  poseCount: PoseCount
): string[] {
  const sourceLines =
    syncedLyrics.length > 0
      ? syncedLyrics.map((l) => l.text)
      : plainLyrics
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);

  const unique = sourceLines.filter(
    (line, idx, arr) => line.length >= 3 && arr.indexOf(line) === idx
  );

  if (unique.length === 0) {
    return normalizeLinesForPoseCount([], poseCount);
  }

  if (unique.length <= poseCount) {
    return normalizeLinesForPoseCount(unique, poseCount);
  }

  // Sample evenly across the song so the strip captures a nice arc
  const result: string[] = [];
  const step = (unique.length - 1) / (poseCount - 1);
  for (let i = 0; i < poseCount; i += 1) {
    const idx = Math.min(unique.length - 1, Math.round(i * step));
    result.push(unique[idx]);
  }
  return result;
}

export function getActiveSongPack(config: BoothConfig): SongPack {
  if (config.selectedTrack) {
    const track = config.selectedTrack;
    const poseLines = extractHighlightLinesFromLyrics(
      track.plainLyrics,
      track.syncedLyrics,
      config.poseCount
    );
    return {
      id: 'custom',
      genreLabel: track.source === 'upload' ? 'Uploaded Audio' : 'Selected Song',
      title: track.title.trim() || 'Selected Track',
      artist: track.artist.trim() || 'Unknown Artist',
      vibeTag: track.source === 'upload' ? 'LOCAL AUDIO' : 'NOW PLAYING',
      lines: poseLines,
      audioUrl: sanitizeAudioUrl(track.audioUrl),
      artworkUrl: track.artworkUrl,
      syncedLyrics: track.syncedLyrics,
      synth: SONG_PACKS['opm-kilig'].synth,
    };
  }

  if (config.songPackId === 'custom') {
    return {
      id: 'custom',
      genreLabel: 'Custom Song',
      title: config.customSong.title.trim() || 'Our Custom Song',
      artist: config.customSong.artist.trim() || 'Two Hearts',
      vibeTag: config.customSong.vibeTag.trim().toUpperCase() || 'OUR SONG',
      lines: normalizeLinesForPoseCount(
        config.customSong.lines,
        config.poseCount
      ),
      audioUrl: sanitizeAudioUrl(config.customSong.audioUrl),
      synth: SONG_PACKS['opm-kilig'].synth,
    };
  }

  const preset = SONG_PACKS[config.songPackId] ?? SONG_PACKS['opm-kilig'];
  return {
    ...preset,
    lines: normalizeLinesForPoseCount(preset.lines, config.poseCount),
  };
}

export function normalizeLinesForPoseCount(
  lines: string[],
  poseCount: PoseCount
): string[] {
  const cleaned = lines.map((line) => line.trim()).filter(Boolean);
  const fallbacks = DEFAULT_CONFIG.customSong.lines;
  const result: string[] = [];
  for (let i = 0; i < poseCount; i += 1) {
    result.push(cleaned[i] ?? fallbacks[i] ?? `POSE ${i + 1}`);
  }
  return result;
}

export function sanitizeAudioUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'blob:'
    ) {
      return trimmed;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function hexToLuminance(hex: string): number {
  const normalized = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return 0.5;
  const r = parseInt(normalized.slice(0, 2), 16) / 255;
  const g = parseInt(normalized.slice(2, 4), 16) / 255;
  const b = parseInt(normalized.slice(4, 6), 16) / 255;
  const linear = [r, g, b].map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function resolveEffectivePhotoFilter(
  filterId: FilterPresetId | undefined,
  baseThemeFilter: string
): string {
  if (!filterId || filterId === 'theme') {
    return baseThemeFilter;
  }
  const found = FILTER_OPTIONS.find((opt) => opt.id === filterId);
  if (!found || !found.cssFilter) {
    return baseThemeFilter;
  }
  return found.cssFilter;
}

export function resolveBoothTheme(
  config: BoothConfig,
  darkMode: boolean
): ThemePreset {
  if (config.themeId === 'custom') {
    const bg = /^#[0-9a-fA-F]{6}$/.test(config.customTheme.background)
      ? config.customTheme.background
      : '#F2EFE9';
    const ink = /^#[0-9a-fA-F]{6}$/.test(config.customTheme.ink)
      ? config.customTheme.ink
      : '#141414';
    const isDark = hexToLuminance(bg) < 0.35;
    const baseFilter =
      config.customTheme.photoFilter.trim() || 'grayscale(100%) contrast(1.22)';
    return {
      id: 'custom',
      name: 'Custom Palette',
      subtitle: 'Personal palette & filter',
      background: bg,
      ink,
      surface: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(20,20,20,0.05)',
      border: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(20,20,20,0.14)',
      mutedInk: isDark ? 'rgba(255,255,255,0.62)' : 'rgba(20,20,20,0.58)',
      photoFilter: resolveEffectivePhotoFilter(config.filterId, baseFilter),
      isDark,
    };
  }

  const base = THEME_PRESETS[config.themeId] ?? THEME_PRESETS['warm-paper'];
  const effectiveFilter = resolveEffectivePhotoFilter(
    config.filterId,
    base.photoFilter
  );

  if (darkMode && !base.isDark) {
    const darkBg = config.themeId === 'opm-harana' ? '#191513' : '#141316';
    const darkInk = config.themeId === 'opm-harana' ? '#F4ECE1' : '#F5F2EB';
    const darkSurface = config.themeId === 'opm-harana' ? '#241E1B' : '#1E1C22';
    return {
      ...base,
      background: darkBg,
      ink: darkInk,
      surface: darkSurface,
      border: 'rgba(245, 242, 235, 0.16)',
      mutedInk: 'rgba(245, 242, 235, 0.62)',
      photoFilter: effectiveFilter,
      isDark: true,
    };
  }

  if (!darkMode && base.isDark) {
    return {
      ...base,
      background: '#F2EFE9',
      ink: '#141414',
      surface: '#EAE5DC',
      border: 'rgba(20, 20, 20, 0.14)',
      mutedInk: 'rgba(20, 20, 20, 0.58)',
      photoFilter: effectiveFilter,
      isDark: false,
    };
  }

  return {
    ...base,
    photoFilter: effectiveFilter,
  };
}

export interface GlassTokens {
  headerBg: string;
  panelBg: string;
  panelStrongBg: string;
  softBg: string;
  border: string;
  shadow: string;
}

export function getGlassTokens(theme: ThemePreset): GlassTokens {
  if (theme.isDark) {
    return {
      headerBg: 'rgba(20, 19, 22, 0.74)',
      panelBg: 'rgba(34, 32, 39, 0.62)',
      panelStrongBg: 'rgba(26, 25, 30, 0.9)',
      softBg: 'rgba(255, 255, 255, 0.06)',
      border: 'rgba(245, 242, 235, 0.14)',
      shadow: '0 14px 36px -16px rgba(0, 0, 0, 0.6)',
    };
  }
  return {
    headerBg: 'rgba(242, 239, 233, 0.78)',
    panelBg: 'rgba(255, 253, 249, 0.68)',
    panelStrongBg: 'rgba(252, 250, 246, 0.92)',
    softBg: 'rgba(255, 255, 255, 0.54)',
    border: 'rgba(20, 20, 20, 0.11)',
    shadow: '0 14px 36px -18px rgba(20, 20, 20, 0.14)',
  };
}

export interface GridLayoutDescriptor {
  pairsPerRow: 1 | 2;
  rowCount: number;
  previewMaxWidthClass: string;
}

export function getGridLayoutDescriptor(
  sizeId: StripSizeId,
  poseCount: PoseCount
): GridLayoutDescriptor {
  if (sizeId === 'square-1-1') {
    return {
      pairsPerRow: 2,
      rowCount: Math.ceil(poseCount / 2),
      previewMaxWidthClass: 'max-w-[440px]',
    };
  }
  if (sizeId === 'print-4x6') {
    if (poseCount >= 4) {
      return {
        pairsPerRow: 2,
        rowCount: Math.ceil(poseCount / 2),
        previewMaxWidthClass: 'max-w-[420px]',
      };
    }
    return {
      pairsPerRow: 1,
      rowCount: poseCount,
      previewMaxWidthClass: 'max-w-[390px]',
    };
  }
  if (sizeId === 'story-9-16') {
    if (poseCount >= 6) {
      return {
        pairsPerRow: 2,
        rowCount: 3,
        previewMaxWidthClass: 'max-w-[380px]',
      };
    }
    return {
      pairsPerRow: 1,
      rowCount: poseCount,
      previewMaxWidthClass: 'max-w-[296px]',
    };
  }
  // classic-2x6
  return {
    pairsPerRow: 1,
    rowCount: poseCount,
    previewMaxWidthClass: 'max-w-[258px]',
  };
}

export interface SizedSlotRect {
  poseIndex: number;
  partner: 1 | 2;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SizedCanvasGeometry {
  size: SizeDefinition;
  templateId: StripTemplateId;
  canvasWidth: number;
  canvasHeight: number;
  paddingX: number;
  headerHeight: number;
  footerHeight: number;
  sprocketWidth: number;
  pairsPerRow: 1 | 2;
  slotRects: SizedSlotRect[];
}

export function computeSizedCanvasGeometry(options: {
  templateId: StripTemplateId;
  sizeId: StripSizeId;
  poseCount: PoseCount;
  hasDedication: boolean;
}): SizedCanvasGeometry {
  const size =
    SIZE_DEFINITIONS.find((s) => s.id === options.sizeId) ?? SIZE_DEFINITIONS[0];
  const { canvasWidth, canvasHeight } = size;
  const sprocketWidth = options.templateId === 'filmstrip' ? 46 : 0;
  const paddingX = (options.sizeId === 'classic-2x6' ? 36 : 56) + sprocketWidth;
  const headerHeight = options.sizeId === 'classic-2x6' ? 148 : 138;
  const footerHeight = options.hasDedication ? 174 : 138;

  const descriptor = getGridLayoutDescriptor(options.sizeId, options.poseCount);
  const { pairsPerRow, rowCount } = descriptor;

  const availableW = canvasWidth - paddingX * 2;
  const availableH = canvasHeight - headerHeight - footerHeight;

  const pairGapX = pairsPerRow === 2 ? 26 : 0;
  const colGapX = options.templateId === 'polaroid' ? 18 : 14;
  const rowGapY = options.templateId === 'polaroid' ? 24 : 18;

  const maxPairW =
    pairsPerRow === 2 ? (availableW - pairGapX) / 2 : availableW;
  const rawCellW = Math.floor((maxPairW - colGapX) / 2);
  const maxCellH = Math.floor((availableH - rowGapY * (rowCount - 1)) / rowCount);
  const targetCellH = Math.min(maxCellH, Math.round(rawCellW * 1.25));
  const cellWidth = Math.min(rawCellW, Math.round(targetCellH / 0.85));
  const cellHeight = targetCellH;

  const totalPairW = cellWidth * 2 + colGapX;
  const totalGridW =
    pairsPerRow === 2 ? totalPairW * 2 + pairGapX : totalPairW;
  const totalGridH = cellHeight * rowCount + rowGapY * (rowCount - 1);

  const startX = Math.round((canvasWidth - totalGridW) / 2);
  const startY = Math.round(headerHeight + (availableH - totalGridH) / 2);

  const slotRects: SizedSlotRect[] = [];
  for (let poseIdx = 0; poseIdx < options.poseCount; poseIdx += 1) {
    const gridRow =
      pairsPerRow === 2 ? Math.floor(poseIdx / 2) : poseIdx;
    const pairCol = pairsPerRow === 2 ? poseIdx % 2 : 0;
    const pairX = startX + pairCol * (totalPairW + pairGapX);
    const y = startY + gridRow * (cellHeight + rowGapY);

    slotRects.push({
      poseIndex: poseIdx,
      partner: 1,
      x: pairX,
      y,
      width: cellWidth,
      height: cellHeight,
    });
    slotRects.push({
      poseIndex: poseIdx,
      partner: 2,
      x: pairX + cellWidth + colGapX,
      y,
      width: cellWidth,
      height: cellHeight,
    });
  }

  return {
    size,
    templateId: options.templateId,
    canvasWidth,
    canvasHeight,
    paddingX,
    headerHeight,
    footerHeight,
    sprocketWidth,
    pairsPerRow,
    slotRects,
  };
}

export interface StripCanvasMetrics {
  canvasWidth: number;
  canvasHeight: number;
  paddingX: number;
  headerHeight: number;
  footerHeight: number;
  cellWidth: number;
  cellHeight: number;
  columnGap: number;
  rowGap: number;
  poseCount: PoseCount;
}

export function computeStripLayoutMetrics(
  poseCount: PoseCount,
  hasDedication = false
): StripCanvasMetrics {
  const paddingX = 48;
  const columnGap = 16;
  const rowGap = 16;
  const cellWidth = 320;
  const cellHeight = 400;
  const headerHeight = 132;
  const footerHeight = hasDedication ? 172 : 136;

  const canvasWidth = paddingX * 2 + cellWidth * 2 + columnGap;
  const gridHeight = cellHeight * poseCount + rowGap * (poseCount - 1);
  const canvasHeight = headerHeight + gridHeight + footerHeight;

  return {
    canvasWidth,
    canvasHeight,
    paddingX,
    headerHeight,
    footerHeight,
    cellWidth,
    cellHeight,
    columnGap,
    rowGap,
    poseCount,
  };
}

export function encodeSessionForHash(session: BoothSession): string {
  const json = JSON.stringify(session);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeSessionFromHash(encoded: string): BoothSession | null {
  try {
    const padded =
      encoded.replace(/-/g, '+').replace(/_/g, '/') +
      '==='.slice((encoded.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as BoothSession;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.config ||
      !Array.isArray(parsed.partner1Frames)
    ) {
      return null;
    }
    const poseCount = clampPoseCount(parsed.config.poseCount);
    return {
      ...parsed,
      config: {
        ...DEFAULT_CONFIG,
        ...parsed.config,
        poseCount,
      },
      partner1Frames: resizeFramesArray(parsed.partner1Frames, poseCount),
      partner2Frames: resizeFramesArray(parsed.partner2Frames ?? [], poseCount),
    };
  } catch {
    return null;
  }
}

export function formatStripDate(isoDate?: string, customDateLabel?: string): string {
  if (customDateLabel && customDateLabel.trim()) {
    return customDateLabel.trim().toUpperCase();
  }
  const date = isoDate ? new Date(isoDate) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  return date
    .toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    })
    .toUpperCase();
}

export function formatPlaybackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
