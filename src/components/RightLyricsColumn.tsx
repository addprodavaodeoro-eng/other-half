import React from 'react';
import { Music2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { BoothStage, SongPack, ThemePreset } from '../types/photobooth';
import {
  formatPlaybackTime,
  getActiveSyncedLyricIndex,
  getGlassTokens,
} from '../utils/boothLogic';

interface RightLyricsColumnProps {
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
  onSeek: (seconds: number) => void;
  onOpenSongPicker: () => void;
}

export const RightLyricsColumn: React.FC<RightLyricsColumnProps> = ({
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
  onSeek,
  onOpenSongPicker,
}) => {
  const glass = getGlassTokens(theme);
  const isInteractiveCapture =
    stage === 'partner1' || stage === 'partner2' || stage === 'handoff';
  const syncedLines = song.syncedLyrics ?? [];
  const hasSynced = syncedLines.length > 0;
  const activeSyncedIdx = hasSynced
    ? getActiveSyncedLyricIndex(syncedLines, currentTime)
    : -1;

  return (
    <aside
      className="hidden lg:flex flex-col justify-between gap-6 p-6 rounded-2xl border backdrop-blur-md"
      style={{
        backgroundColor: glass.panelBg,
        borderColor: glass.border,
        boxShadow: glass.shadow,
      }}
    >
      {/* Song Header + Audio Controls */}
      <div className="space-y-4">
        <div
          className="pb-4 border-b flex items-center gap-3.5"
          style={{ borderColor: glass.border }}
        >
          {song.artworkUrl ? (
            <img
              src={song.artworkUrl}
              alt={song.title}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl object-cover shrink-0 border"
              style={{ borderColor: glass.border }}
            />
          ) : (
            <div
              className="w-12 h-12 rounded-xl shrink-0 flex items-center justify-center border"
              style={{ borderColor: glass.border, backgroundColor: glass.softBg }}
            >
              <Music2 className="w-5 h-5" aria-hidden="true" />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <h2 className="font-display text-2xl xl:text-3xl uppercase tracking-tight leading-none truncate">
              {song.title}
            </h2>
            <p
              className="text-sm font-medium truncate mt-1"
              style={{ color: theme.mutedInk }}
            >
              {song.artist}
            </p>
          </div>
        </div>

        {/* Play / Mute / Choose Song */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause song' : 'Play song'}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium uppercase tracking-wider transition-opacity hover:opacity-85 whitespace-nowrap cursor-pointer"
            style={{
              backgroundColor: theme.ink,
              color: theme.background,
            }}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Play</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            aria-pressed={isMuted}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium uppercase tracking-wider border transition-opacity hover:opacity-75 whitespace-nowrap cursor-pointer"
            style={{ borderColor: glass.border, backgroundColor: glass.softBg }}
          >
            {isMuted ? (
              <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{isMuted ? 'Muted' : 'Sound'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSongPicker}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium uppercase tracking-wider border transition-opacity hover:opacity-75 whitespace-nowrap cursor-pointer"
            style={{ borderColor: glass.border, backgroundColor: glass.softBg }}
          >
            <span>Change Song</span>
          </button>
        </div>

        {/* Interactive Scrubber */}
        {duration > 0 && (
          <div className="space-y-1">
            <input
              type="range"
              aria-label="Song progress"
              min={0}
              max={Math.floor(duration)}
              value={Math.min(Math.floor(duration), Math.floor(currentTime))}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="w-full accent-current cursor-pointer h-1.5"
            />
            <div
              className="flex items-center justify-between text-[11px] font-mono tabular-nums"
              style={{ color: theme.mutedInk }}
            >
              <span>{formatPlaybackTime(currentTime)}</span>
              <span>{formatPlaybackTime(duration)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Synced Lyrics OR Pose Cue Lines */}
      <div className="space-y-2">
        {hasSynced ? (
          <div
            className="max-h-[360px] overflow-y-auto space-y-2.5 pr-1"
            aria-label="Synced lyrics"
          >
            {syncedLines.map((line, index) => {
              const isActive = isPlaying
                ? index === activeSyncedIdx
                : index === 0;
              return (
                <button
                  key={`${line.timeSec}-${index}`}
                  type="button"
                  onClick={() => onSeek(line.timeSec)}
                  className="w-full text-left block py-0.5 transition-opacity duration-150 cursor-pointer"
                  style={{
                    opacity: isActive ? 1 : 0.42,
                  }}
                >
                  <span
                    className={`font-display uppercase tracking-tight leading-tight block ${
                      isActive ? 'text-2xl' : 'text-lg'
                    }`}
                  >
                    {line.text}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <ol className="space-y-3" aria-label="Song pose cues">
            {song.lines.map((line, index) => {
              const isActive = isInteractiveCapture && index === activePoseIndex;
              const isDone =
                stage === 'completed' ||
                (isInteractiveCapture && index < activePoseIndex);

              return (
                <li
                  key={`${index}-${line}`}
                  className="flex items-baseline gap-3 py-0.5 transition-opacity duration-150"
                  style={{
                    opacity: isActive ? 1 : isDone ? 0.4 : 0.55,
                  }}
                >
                  <span className="font-mono text-xs tabular-nums shrink-0">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span
                    className={`font-display uppercase tracking-tight leading-tight ${
                      isActive ? 'text-2xl xl:text-[26px]' : 'text-lg xl:text-xl'
                    }`}
                  >
                    {line}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </aside>
  );
};
