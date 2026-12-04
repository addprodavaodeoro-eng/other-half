import React from 'react';
import { Disc3, Music2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { BoothStage, SongPack, ThemePreset } from '../types/photobooth';
import { getActiveSyncedLyricIndex, getGlassTokens } from '../utils/boothLogic';

interface MobileLyricsBarProps {
  song: SongPack;
  activePoseIndex: number;
  stage: BoothStage;
  theme: ThemePreset;
  isPlaying: boolean;
  isMuted: boolean;
  currentTime: number;
  duration: number;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onOpenSongPicker: () => void;
}

export const MobileLyricsBar: React.FC<MobileLyricsBarProps> = ({
  song,
  activePoseIndex,
  stage,
  theme,
  isPlaying,
  isMuted,
  currentTime,
  duration,
  onTogglePlay,
  onToggleMute,
  onOpenSongPicker,
}) => {
  const glass = getGlassTokens(theme);
  const syncedLines = song.syncedLyrics ?? [];
  const activeSyncedIdx =
    syncedLines.length > 0 && isPlaying
      ? getActiveSyncedLyricIndex(syncedLines, currentTime)
      : -1;

  const currentLyricText =
    activeSyncedIdx >= 0
      ? syncedLines[activeSyncedIdx]?.text
      : syncedLines.length > 0
        ? syncedLines[0]?.text
        : stage === 'partner1' || stage === 'partner2' || stage === 'handoff'
          ? song.lines[activePoseIndex] ?? song.lines[0]
          : song.lines[0];

  const progressPct =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <section
      aria-label="Song and lyrics bar"
      data-testid="mobile-lyrics-bar"
      className="lg:hidden w-full max-w-[380px] mx-auto rounded-2xl border backdrop-blur-md overflow-hidden"
      style={{
        backgroundColor: glass.panelBg,
        borderColor: glass.border,
        boxShadow: glass.shadow,
      }}
    >
      <div className="flex items-center gap-2.5 p-2.5">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause song' : 'Play song'}
          className="relative w-11 h-11 rounded-xl shrink-0 flex items-center justify-center overflow-hidden cursor-pointer"
          style={{
            backgroundColor: theme.ink,
            color: theme.background,
          }}
        >
          {song.artworkUrl ? (
            <>
              <img
                src={song.artworkUrl}
                alt={song.title}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-55"
              />
              <span className="relative z-10 text-white drop-shadow">
                {isPlaying ? (
                  <Pause className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4" aria-hidden="true" />
                )}
              </span>
            </>
          ) : isPlaying ? (
            <Pause className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Play className="w-4 h-4" aria-hidden="true" />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className="font-display text-base uppercase tracking-tight truncate min-w-0">
              {song.title}
            </span>
            <span
              className="hidden sm:inline text-[11px] truncate shrink max-w-[110px]"
              style={{ color: theme.mutedInk }}
            >
              {song.artist}
            </span>
          </div>
          <p className="text-xs font-medium truncate mt-0.5 leading-snug">
            {currentLyricText}
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
          className="w-11 h-11 rounded-xl shrink-0 inline-flex items-center justify-center border cursor-pointer"
          style={{ borderColor: glass.border, backgroundColor: glass.softBg }}
        >
          {isMuted ? (
            <VolumeX className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Volume2 className="w-4 h-4" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSongPicker}
          aria-label="Choose song"
          className="h-11 px-3 rounded-xl shrink-0 inline-flex items-center gap-1.5 border text-xs font-medium uppercase tracking-wider cursor-pointer"
          style={{ borderColor: glass.border, backgroundColor: glass.softBg }}
        >
          {song.artworkUrl ? (
            <Music2 className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Disc3 className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>Song</span>
        </button>
      </div>

      {/* Subtle thin progress bar */}
      <div
        className="h-[2px] w-full overflow-hidden"
        style={{ backgroundColor: glass.border }}
      >
        <div
          className="h-full transition-[width] duration-200"
          style={{
            width: `${progressPct}%`,
            backgroundColor: theme.ink,
          }}
        />
      </div>
    </section>
  );
};
