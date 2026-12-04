import React, { useRef, useState } from 'react';
import { Loader2, Music2, Pause, Play, Search, Upload, X } from 'lucide-react';
import { SONG_PACKS } from '../data/presets';
import type {
  BoothConfig,
  MusicSearchResult,
  SelectedTrack,
  SongPackId,
  ThemePreset,
} from '../types/photobooth';
import { getGlassTokens, parseLrcLyrics } from '../utils/boothLogic';

interface SongPickerModalProps {
  open: boolean;
  config: BoothConfig;
  theme: ThemePreset;
  onClose: () => void;
  onSelectTrack: (track: SelectedTrack | null, packId?: SongPackId) => void;
}

const QUICK_ARTISTS = ['OPM Love', 'Ben&Ben', 'TJ Monterde', 'Moira', 'Daniel Caesar'];

export const SongPickerModal: React.FC<SongPickerModalProps> = ({
  open,
  config,
  theme,
  onClose,
  onSelectTrack,
}) => {
  const [tab, setTab] = useState<'search' | 'upload' | 'packs'>('search');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MusicSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [loadingTrackId, setLoadingTrackId] = useState<string | null>(null);

  // Quick inline preview player inside picker
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  // Local upload state
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadArtist, setUploadArtist] = useState('');
  const [uploadFileUrl, setUploadFileUrl] = useState('');
  const [uploadLyricsText, setUploadLyricsText] = useState('');
  const [findingLyrics, setFindingLyrics] = useState(false);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const stopPreview = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.src = '';
      previewAudioRef.current = null;
    }
    setPreviewUrl(null);
  };

  const handleClose = () => {
    stopPreview();
    onClose();
  };

  const runSearch = async (term: string) => {
    const trimmed = term.trim();
    if (!trimmed) return;
    setQuery(trimmed);
    setSearching(true);
    setSearchError(null);
    stopPreview();
    try {
      const res = await fetch(
        `/api/music/search?q=${encodeURIComponent(trimmed)}`
      );
      if (!res.ok) {
        setSearchError('Could not search songs right now.');
        setResults([]);
        return;
      }
      const data = (await res.json()) as { results?: MusicSearchResult[] };
      const list = data.results ?? [];
      setResults(list);
      if (list.length === 0) {
        setSearchError('No matching songs found.');
      }
    } catch {
      setSearchError('Offline or search unavailable.');
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const togglePreview = (url: string) => {
    if (previewUrl === url) {
      stopPreview();
      return;
    }
    stopPreview();
    const audio = new Audio(url);
    audio.volume = 0.7;
    previewAudioRef.current = audio;
    setPreviewUrl(url);
    audio.addEventListener('ended', () => setPreviewUrl(null));
    void audio.play().catch(() => setPreviewUrl(null));
  };

  const handleChooseSearchResult = async (item: MusicSearchResult) => {
    stopPreview();
    setLoadingTrackId(item.trackId);
    let syncedRaw = '';
    let plainRaw = '';
    try {
      const res = await fetch(
        `/api/music/lyrics?track=${encodeURIComponent(
          item.trackName
        )}&artist=${encodeURIComponent(item.artistName)}`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          syncedLyrics?: string;
          plainLyrics?: string;
        };
        syncedRaw = data.syncedLyrics ?? '';
        plainRaw = data.plainLyrics ?? '';
      }
    } catch {
      // Lyrics optional if offline
    }

    const parsedSynced = parseLrcLyrics(syncedRaw);
    onSelectTrack({
      source: 'search',
      title: item.trackName,
      artist: item.artistName,
      artworkUrl: item.artworkUrl || undefined,
      audioUrl: item.previewUrl,
      syncedLyrics: parsedSynced,
      plainLyrics: plainRaw,
    });
    setLoadingTrackId(null);
    onClose();
  };

  const handleAudioFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const blobUrl = URL.createObjectURL(file);
    setUploadFileUrl(blobUrl);
    if (!uploadTitle) {
      const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      setUploadTitle(cleanName);
    }
  };

  const handleLookupUploadLyrics = async () => {
    if (!uploadTitle.trim()) return;
    setFindingLyrics(true);
    try {
      const res = await fetch(
        `/api/music/lyrics?track=${encodeURIComponent(
          uploadTitle.trim()
        )}&artist=${encodeURIComponent(uploadArtist.trim())}`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          syncedLyrics?: string;
          plainLyrics?: string;
        };
        const chosen = data.syncedLyrics || data.plainLyrics || '';
        if (chosen) setUploadLyricsText(chosen);
      }
    } catch {
      // ignore
    } finally {
      setFindingLyrics(false);
    }
  };

  const handleSaveUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFileUrl) return;
    stopPreview();
    const parsedSynced = parseLrcLyrics(uploadLyricsText);
    onSelectTrack({
      source: 'upload',
      title: uploadTitle.trim() || 'Uploaded Song',
      artist: uploadArtist.trim() || 'Local File',
      audioUrl: uploadFileUrl,
      isLocalBlob: true,
      syncedLyrics: parsedSynced,
      plainLyrics: uploadLyricsText,
    });
    onClose();
  };

  const glass = getGlassTokens(theme);
  const modalBg = glass.panelStrongBg;
  const modalInk = theme.ink;
  const modalBorder = glass.border;
  const modalMuted = theme.mutedInk;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="song-picker-title"
    >
      <div
        className="w-full sm:max-w-xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 border backdrop-blur-xl flex flex-col gap-5 rounded-t-3xl sm:rounded-3xl"
        style={{
          backgroundColor: modalBg,
          color: modalInk,
          borderColor: modalBorder,
          boxShadow: glass.shadow,
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-4 pb-3 border-b"
          style={{ borderColor: modalBorder }}
        >
          <h2
            id="song-picker-title"
            className="font-display text-2xl sm:text-3xl uppercase tracking-tight leading-none"
          >
            Choose Music & Lyrics
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close music picker"
            className="w-11 h-11 rounded-xl inline-flex items-center justify-center border hover:opacity-75 cursor-pointer"
            style={{ borderColor: modalBorder, backgroundColor: glass.softBg }}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'search', label: 'Search Songs' },
              { id: 'upload', label: 'Upload Audio' },
              { id: 'packs', label: 'Curated Packs' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className="min-h-[44px] px-2 rounded-xl text-xs font-mono uppercase tracking-wider border whitespace-nowrap cursor-pointer"
                style={{
                  borderColor: active ? modalInk : modalBorder,
                  backgroundColor: active ? modalInk : glass.softBg,
                  color: active ? theme.background : modalInk,
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Search Real Songs */}
        {tab === 'search' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runSearch(query);
              }}
              className="flex gap-2"
            >
              <input
                type="search"
                aria-label="Search song title or artist"
                placeholder="Search song or artist (e.g. Pasilyo, Ben&Ben)..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="flex-1 min-w-0 h-11 px-3 rounded-xl text-sm border bg-transparent"
                style={{ borderColor: modalBorder }}
              />
              <button
                type="submit"
                disabled={searching}
                className="h-11 px-4 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider shrink-0 cursor-pointer"
                style={{
                  backgroundColor: modalInk,
                  color: theme.background,
                }}
              >
                {searching ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="w-4 h-4" aria-hidden="true" />
                )}
                <span>Search</span>
              </button>
            </form>

            {/* Quick search buttons */}
            <div className="flex flex-wrap gap-1.5">
              {QUICK_ARTISTS.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => void runSearch(term)}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-mono uppercase border hover:opacity-75 cursor-pointer"
                  style={{ borderColor: modalBorder, backgroundColor: glass.softBg }}
                >
                  {term}
                </button>
              ))}
            </div>

            {searchError && (
              <p className="text-xs" style={{ color: modalMuted }}>
                {searchError}
              </p>
            )}

            <div className="space-y-2 max-h-[320px] overflow-y-auto">
              {results.map((item) => {
                const isPreviewing = previewUrl === item.previewUrl;
                const isLoading = loadingTrackId === item.trackId;
                return (
                  <div
                    key={item.trackId}
                    className="p-2.5 rounded-xl border flex items-center gap-3"
                    style={{ borderColor: modalBorder, backgroundColor: glass.softBg }}
                  >
                    {item.artworkUrl ? (
                      <img
                        src={item.artworkUrl}
                        alt={item.trackName}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 object-cover shrink-0 border"
                        style={{ borderColor: modalBorder }}
                      />
                    ) : (
                      <div
                        className="w-11 h-11 shrink-0 flex items-center justify-center border"
                        style={{ borderColor: modalBorder }}
                      >
                        <Music2 className="w-4 h-4" aria-hidden="true" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {item.trackName}
                      </p>
                      <p
                        className="text-xs truncate"
                        style={{ color: modalMuted }}
                      >
                        {item.artistName}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => togglePreview(item.previewUrl)}
                      aria-label={
                        isPreviewing
                          ? `Stop preview for ${item.trackName}`
                          : `Preview ${item.trackName}`
                      }
                      className="w-11 h-11 shrink-0 inline-flex items-center justify-center border cursor-pointer"
                      style={{ borderColor: modalBorder }}
                    >
                      {isPreviewing ? (
                        <Pause className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Play className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => void handleChooseSearchResult(item)}
                      className="h-11 px-3.5 rounded-xl shrink-0 text-xs font-semibold uppercase tracking-wider cursor-pointer"
                      style={{
                        backgroundColor: modalInk,
                        color: theme.background,
                      }}
                    >
                      {isLoading ? '...' : 'Use'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: Upload Audio File */}
        {tab === 'upload' && (
          <form onSubmit={handleSaveUpload} className="space-y-4">
            <input
              ref={audioFileInputRef}
              type="file"
              accept="audio/*"
              aria-label="Select audio file from device"
              onChange={handleAudioFilePicked}
              className="sr-only"
            />

            <button
              type="button"
              onClick={() => audioFileInputRef.current?.click()}
              className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-dashed flex items-center justify-center gap-2 text-xs font-mono uppercase tracking-wider cursor-pointer"
              style={{ borderColor: modalInk, backgroundColor: glass.softBg }}
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>
                {uploadFileUrl ? 'Audio File Ready · Change File' : 'Pick MP3 / M4A / WAV From Device'}
              </span>
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="upload-song-title" className="block text-xs">
                  Song Title
                </label>
                <input
                  id="upload-song-title"
                  type="text"
                  required
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl text-sm border bg-transparent"
                  style={{ borderColor: modalBorder }}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="upload-song-artist" className="block text-xs">
                  Artist
                </label>
                <input
                  id="upload-song-artist"
                  type="text"
                  value={uploadArtist}
                  onChange={(e) => setUploadArtist(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl text-sm border bg-transparent"
                  style={{ borderColor: modalBorder }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="upload-lyrics-box" className="text-xs">
                  Lyrics (optional, LRC timestamps or plain lines)
                </label>
                <button
                  type="button"
                  disabled={!uploadTitle.trim() || findingLyrics}
                  onClick={() => void handleLookupUploadLyrics()}
                  className="text-xs underline underline-offset-4 cursor-pointer disabled:opacity-40"
                >
                  {findingLyrics ? 'Finding...' : 'Auto-find lyrics'}
                </button>
              </div>
              <textarea
                id="upload-lyrics-box"
                rows={4}
                placeholder="[00:12.00] First lyric line&#10;[00:18.50] Second lyric line"
                value={uploadLyricsText}
                onChange={(e) => setUploadLyricsText(e.target.value)}
                className="w-full p-3 rounded-xl text-xs font-mono border bg-transparent"
                style={{ borderColor: modalBorder }}
              />
            </div>

            <button
              type="submit"
              disabled={!uploadFileUrl}
              className="w-full min-h-[48px] rounded-xl text-xs font-semibold uppercase tracking-[0.16em] disabled:opacity-40 cursor-pointer"
              style={{
                backgroundColor: modalInk,
                color: theme.background,
              }}
            >
              Use Uploaded Audio
            </button>
          </form>
        )}

        {/* Tab 3: Built-in Curated Packs */}
        {tab === 'packs' && (
          <div className="space-y-2 max-h-[340px] overflow-y-auto">
            {(
              Object.values(SONG_PACKS) as (typeof SONG_PACKS)[keyof typeof SONG_PACKS][]
            ).map((pack) => {
              const selected =
                !config.selectedTrack && config.songPackId === pack.id;
              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => {
                    stopPreview();
                    onSelectTrack(null, pack.id);
                    onClose();
                  }}
                  className="w-full p-3.5 text-left rounded-xl border cursor-pointer"
                  style={{
                    borderColor: selected ? modalInk : modalBorder,
                    backgroundColor: selected ? glass.softBg : 'transparent',
                  }}
                >
                  <p className="text-sm font-medium">
                    {pack.genreLabel} — <span className="italic">{pack.title}</span>
                  </p>
                  <p className="text-xs mt-0.5" style={{ color: modalMuted }}>
                    {pack.lines.slice(0, config.poseCount).join(' · ')}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
