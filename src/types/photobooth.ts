export type PoseCount = 3 | 4 | 5 | 6;

export type StripTemplateId = 'split' | 'filmstrip' | 'polaroid' | 'postcard';

export type StripSizeId = 'classic-2x6' | 'story-9-16' | 'print-4x6' | 'square-1-1';

export type FilterPresetId =
  | 'theme'
  | 'classic-bw'
  | 'warm-film'
  | 'moody-night'
  | 'soft-natural'
  | 'vivid-editorial'
  | 'sepia-harana'
  | 'original';

export type TimerSeconds = 3 | 5 | 10;

export type ThemeId = 'warm-paper' | 'opm-harana' | 'midnight-kilig' | 'custom';

export type SongPackId =
  | 'opm-kilig'
  | 'opm-indie'
  | 'slow-rnb'
  | 'acoustic-couple'
  | 'classic-love'
  | 'custom';

export type BoothStage = 'partner1' | 'handoff' | 'partner2' | 'completed';

export type StatPairLabel = '2 CITIES' | '2 HEARTS';

export interface TemplateDefinition {
  id: StripTemplateId;
  name: string;
  shortLabel: string;
  subtitle: string;
}

export interface SizeDefinition {
  id: StripSizeId;
  name: string;
  shortLabel: string;
  dimensionsLabel: string;
  canvasWidth: number;
  canvasHeight: number;
}

export interface FilterOption {
  id: FilterPresetId;
  name: string;
  shortLabel: string;
  cssFilter: string;
}

export interface SyncedLyricLine {
  timeSec: number;
  text: string;
}

export interface MusicSearchResult {
  trackId: string;
  trackName: string;
  artistName: string;
  albumName: string;
  previewUrl: string;
  artworkUrl: string;
}

export interface SelectedTrack {
  source: 'search' | 'upload' | 'url';
  title: string;
  artist: string;
  artworkUrl?: string;
  audioUrl: string;
  isLocalBlob?: boolean;
  syncedLyrics: SyncedLyricLine[];
  plainLyrics: string;
}

export interface ThemePreset {
  id: ThemeId;
  name: string;
  subtitle: string;
  background: string;
  ink: string;
  surface: string;
  border: string;
  mutedInk: string;
  photoFilter: string;
  isDark: boolean;
}

export interface CustomThemeValues {
  background: string;
  ink: string;
  photoFilter: string;
}

export interface SynthTrackConfig {
  bpm: number;
  progression: number[][];
  waveform: OscillatorType;
  warmthHz: number;
}

export interface SongPack {
  id: SongPackId;
  genreLabel: string;
  title: string;
  artist: string;
  vibeTag: string;
  lines: string[];
  audioUrl?: string;
  artworkUrl?: string;
  syncedLyrics?: SyncedLyricLine[];
  synth: SynthTrackConfig;
}

export interface CustomSongValues {
  title: string;
  artist: string;
  vibeTag: string;
  audioUrl: string;
  lines: string[];
}

export interface BoothConfig {
  brandTitle: string;
  partner1Name: string;
  partner2Name: string;
  dateLabel: string;
  dedicationNote: string;
  statPairLabel: StatPairLabel;
  poseCount: PoseCount;
  templateId: StripTemplateId;
  sizeId: StripSizeId;
  filterId: FilterPresetId;
  timerSeconds: TimerSeconds;
  themeId: ThemeId;
  customTheme: CustomThemeValues;
  songPackId: SongPackId;
  customSong: CustomSongValues;
  selectedTrack: SelectedTrack | null;
}

export interface BoothSession {
  id: string;
  createdAt: string;
  config: BoothConfig;
  partner1Frames: (string | null)[];
  partner2Frames: (string | null)[];
}
