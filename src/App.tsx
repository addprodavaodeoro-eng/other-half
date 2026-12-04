import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CustomizeModal, type SettingsTab } from './components/CustomizeModal';
import { DispenserReveal } from './components/DispenserReveal';
import { HandoffPanel } from './components/HandoffPanel';
import { LeftEditorialColumn } from './components/LeftEditorialColumn';
import { MobileLyricsBar } from './components/MobileLyricsBar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PhotoboothStrip } from './components/PhotoboothStrip';
import { RightLyricsColumn } from './components/RightLyricsColumn';
import { SongPickerModal } from './components/SongPickerModal';
import { StudioQuickBar } from './components/StudioQuickBar';
import { TopBar } from './components/TopBar';
import { DEFAULT_CONFIG, THEME_PRESETS } from './data/presets';
import { useLiveBoothSync } from './hooks/useLiveBoothSync';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
import type {
  BoothConfig,
  BoothStage,
  SelectedTrack,
  SongPackId,
} from './types/photobooth';
import { BoothAudioEngine } from './utils/audioEngine';
import {
  createEmptyFrames,
  deriveStageFromSession,
  getActiveSongPack,
  getGridLayoutDescriptor,
  getNextSlotIndex,
  isPartnerComplete,
  resizeFramesArray,
  resolveBoothTheme,
} from './utils/boothLogic';
import {
  captureVideoFrameToDataUrl,
  resizeImageFileToDataUrl,
} from './utils/canvasRenderer';
import type { LiveRole } from './utils/liveProtocol';
import {
  createShareableSession,
  loadSharedSession,
  updatePartner2Session,
} from './utils/storageAdapter';

export default function App() {
  const [config, setConfig] = useState<BoothConfig>(DEFAULT_CONFIG);
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [partner1Frames, setPartner1Frames] = useState<(string | null)[]>(() =>
    createEmptyFrames(DEFAULT_CONFIG.poseCount)
  );
  const [partner2Frames, setPartner2Frames] = useState<(string | null)[]>(() =>
    createEmptyFrames(DEFAULT_CONFIG.poseCount)
  );
  const [isSharedEntry, setIsSharedEntry] = useState<boolean>(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionCreatedAt, setSessionCreatedAt] = useState<string | undefined>(
    undefined
  );
  const [shareUrl, setShareUrl] = useState<string>('');

  // Camera & capture state
  const [mirrored, setMirrored] = useState<boolean>(true);
  const [cameraReady, setCameraReady] = useState<boolean>(false);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [shutterFlash, setShutterFlash] = useState<boolean>(false);

  // Audio state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);

  // Modals & PWA
  const [customizeOpen, setCustomizeOpen] = useState<boolean>(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('couple');
  const [songPickerOpen, setSongPickerOpen] = useState<boolean>(false);
  const pwa = usePWAInstall();
  const isOnline = useOnlineStatus();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioEngineRef = useRef<BoothAudioEngine | null>(null);
  const countdownTimerRef = useRef<number | null>(null);

  const activeTheme = useMemo(
    () => resolveBoothTheme(config, darkMode),
    [config, darkMode]
  );
  const baseThemeFilter = useMemo(() => {
    if (config.themeId === 'custom') {
      return config.customTheme.photoFilter.trim() || 'grayscale(100%) contrast(1.22)';
    }
    return (THEME_PRESETS[config.themeId] ?? THEME_PRESETS['warm-paper']).photoFilter;
  }, [config.themeId, config.customTheme.photoFilter]);
  const stripLayout = useMemo(
    () => getGridLayoutDescriptor(config.sizeId ?? 'classic-2x6', config.poseCount),
    [config.sizeId, config.poseCount]
  );
  const activeSong = useMemo(() => getActiveSongPack(config), [config]);

  const stage: BoothStage = useMemo(
    () =>
      deriveStageFromSession(
        partner1Frames,
        partner2Frames,
        config.poseCount,
        isSharedEntry
      ),
    [partner1Frames, partner2Frames, config.poseCount, isSharedEntry]
  );

  const activePoseIndex = useMemo(() => {
    const frames =
      stage === 'partner2' || stage === 'handoff'
        ? partner2Frames
        : partner1Frames;
    const nextIdx = getNextSlotIndex(frames);
    return nextIdx === -1 ? config.poseCount - 1 : nextIdx;
  }, [stage, partner1Frames, partner2Frames, config.poseCount]);

  const liveRole: LiveRole | null = useMemo(() => {
    if (!sessionId) return null;
    if (stage === 'handoff') return 'partner1';
    if (stage === 'partner2') return 'partner2';
    return null;
  }, [sessionId, stage]);

  const handleRemoteFramesUpdate = useCallback(
    (frames: (string | null)[]) => {
      setPartner2Frames(resizeFramesArray(frames, config.poseCount));
    },
    [config.poseCount]
  );

  const liveSync = useLiveBoothSync({
    sessionId,
    role: liveRole,
    localStream,
    localVideoRef: videoRef,
    mirrored,
    onRemoteFramesUpdate: handleRemoteFramesUpdate,
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    if (stage === 'completed') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [stage]);

  useEffect(() => {
    const engine = new BoothAudioEngine();
    engine.setTimeListener((time, dur) => {
      setCurrentTime(time);
      setDuration(dur);
    });
    audioEngineRef.current = engine;
    return () => {
      engine.dispose();
      audioEngineRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioEngineRef.current?.updateTrackIfPlaying(
      activeSong.synth,
      activeSong.audioUrl
    );
  }, [activeSong]);

  useEffect(() => {
    let active = true;
    void loadSharedSession(window.location.search, window.location.hash).then(
      (loaded) => {
        if (!active || !loaded) return;
        setConfig(loaded.config);
        setDarkMode(loaded.config.themeId === 'midnight-kilig');
        setPartner1Frames(loaded.partner1Frames);
        setPartner2Frames(loaded.partner2Frames);
        setSessionId(loaded.id);
        setSessionCreatedAt(loaded.createdAt);
        setIsSharedEntry(true);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setLocalStream(null);
    setCameraReady(false);
  }, []);

  const requestCamera = useCallback(async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraReady(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 900 } },
        audio: false,
      });
      streamRef.current = stream;
      setLocalStream(stream);
      setCameraReady(true);
    } catch {
      setLocalStream(null);
      setCameraReady(false);
    }
  }, []);

  useEffect(() => {
    if (
      cameraReady &&
      streamRef.current &&
      videoRef.current &&
      (stage === 'partner1' || stage === 'partner2')
    ) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
    }
  }, [cameraReady, stage, activePoseIndex]);

  useEffect(() => {
    if (stage === 'partner1' || stage === 'partner2') {
      void requestCamera();
    } else {
      stopCamera();
    }
  }, [stage, requestCamera, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
      if (countdownTimerRef.current !== null) {
        window.clearTimeout(countdownTimerRef.current);
      }
    };
  }, [stopCamera]);

  useEffect(() => {
    if (
      stage === 'handoff' &&
      !shareUrl &&
      isPartnerComplete(partner1Frames, config.poseCount)
    ) {
      void createShareableSession(config, partner1Frames, partner2Frames).then(
        (res) => {
          setSessionId(res.session.id);
          setSessionCreatedAt(res.session.createdAt);
          setShareUrl(res.shareUrl);
        }
      );
    }
  }, [stage, shareUrl, config, partner1Frames, partner2Frames]);

  useEffect(() => {
    if (
      stage === 'completed' &&
      sessionId &&
      isSharedEntry &&
      isPartnerComplete(partner2Frames, config.poseCount)
    ) {
      void updatePartner2Session(sessionId, partner2Frames);
    }
  }, [stage, sessionId, isSharedEntry, partner2Frames, config.poseCount]);

  const commitFrameAtSlot = useCallback(
    (dataUrl: string) => {
      audioEngineRef.current?.playShutterClick();
      setShutterFlash(true);
      window.setTimeout(() => setShutterFlash(false), 180);

      if (stage === 'partner1') {
        setPartner1Frames((prev) => {
          const next = [...prev];
          const targetIdx = getNextSlotIndex(next);
          if (targetIdx !== -1) next[targetIdx] = dataUrl;
          return next;
        });
      } else if (stage === 'partner2') {
        liveSync.emitFlash();
        setPartner2Frames((prev) => {
          const next = [...prev];
          const targetIdx = getNextSlotIndex(next);
          if (targetIdx !== -1) next[targetIdx] = dataUrl;
          liveSync.emitPartner2Frames(next);
          return next;
        });
      }
    },
    [stage, liveSync]
  );

  const startCountdown = useCallback(() => {
    if (countdown !== null) return;
    if (stage !== 'partner1' && stage !== 'partner2') return;
    if (!cameraReady || !videoRef.current) return;

    let step: number = config.timerSeconds || 3;
    setCountdown(step);
    if (stage === 'partner2') liveSync.emitCountdown(step);
    audioEngineRef.current?.playCountdownTick(step === 1);

    const tick = () => {
      step -= 1;
      if (step > 0) {
        setCountdown(step);
        if (stage === 'partner2') liveSync.emitCountdown(step);
        audioEngineRef.current?.playCountdownTick(step === 1);
        countdownTimerRef.current = window.setTimeout(tick, 850);
      } else {
        setCountdown(null);
        if (stage === 'partner2') liveSync.emitCountdown(null);
        if (videoRef.current) {
          try {
            const dataUrl = captureVideoFrameToDataUrl(
              videoRef.current,
              mirrored
            );
            commitFrameAtSlot(dataUrl);
          } catch {
            // ignore
          }
        }
      }
    };

    countdownTimerRef.current = window.setTimeout(tick, 850);
  }, [
    countdown,
    stage,
    cameraReady,
    config.timerSeconds,
    mirrored,
    commitFrameAtSlot,
    liveSync,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (customizeOpen || songPickerOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.code === 'Space' && (stage === 'partner1' || stage === 'partner2')) {
        e.preventDefault();
        if (cameraReady) {
          startCountdown();
        } else {
          fileInputRef.current?.click();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [customizeOpen, songPickerOpen, stage, cameraReady, startCountdown]);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeImageFileToDataUrl(file);
      commitFrameAtSlot(dataUrl);
    } catch {
      // ignore invalid image
    }
  };

  const handleUndoLastPose = () => {
    if (stage === 'partner2') {
      setPartner2Frames((prev) => {
        const next = [...prev];
        for (let i = next.length - 1; i >= 0; i -= 1) {
          if (next[i]) {
            next[i] = null;
            break;
          }
        }
        liveSync.emitPartner2Frames(next);
        return next;
      });
    } else {
      setPartner1Frames((prev) => {
        const next = [...prev];
        for (let i = next.length - 1; i >= 0; i -= 1) {
          if (next[i]) {
            next[i] = null;
            break;
          }
        }
        return next;
      });
    }
  };

  const handleRetakeSlot = (partner: 1 | 2, index: number) => {
    if (partner === 1 && stage === 'partner1') {
      setPartner1Frames((prev) => {
        const next = [...prev];
        next[index] = null;
        return next;
      });
    } else if (partner === 2 && stage === 'partner2') {
      setPartner2Frames((prev) => {
        const next = [...prev];
        next[index] = null;
        liveSync.emitPartner2Frames(next);
        return next;
      });
    }
  };

  const handleRetakeHalf = () => {
    setShareUrl('');
    setSessionId(null);
    setPartner1Frames(createEmptyFrames(config.poseCount));
    setPartner2Frames(createEmptyFrames(config.poseCount));
    setIsSharedEntry(false);
  };

  const handleResetSession = () => {
    if (window.location.search || window.location.hash) {
      window.history.replaceState({}, '', '/');
    }
    setShareUrl('');
    setSessionId(null);
    setSessionCreatedAt(undefined);
    setIsSharedEntry(false);
    setPartner1Frames(createEmptyFrames(config.poseCount));
    setPartner2Frames(createEmptyFrames(config.poseCount));
  };

  const handleApplyCustomize = (nextConfig: BoothConfig) => {
    setConfig(nextConfig);
    if (nextConfig.themeId === 'midnight-kilig') {
      setDarkMode(true);
    } else if (
      nextConfig.themeId === 'warm-paper' ||
      nextConfig.themeId === 'opm-harana'
    ) {
      setDarkMode(false);
    }

    if (nextConfig.poseCount !== config.poseCount) {
      setPartner1Frames((prev) => resizeFramesArray(prev, nextConfig.poseCount));
      setPartner2Frames((prev) => resizeFramesArray(prev, nextConfig.poseCount));
      setShareUrl('');
    }
  };

  const handleSelectTrack = (
    track: SelectedTrack | null,
    packId?: SongPackId
  ) => {
    const nextConfig: BoothConfig = {
      ...config,
      selectedTrack: track,
      songPackId: packId ?? config.songPackId,
    };
    setConfig(nextConfig);
    const nextSong = getActiveSongPack(nextConfig);
    audioEngineRef.current?.start(nextSong.synth, nextSong.audioUrl);
    setIsPlaying(true);
  };

  const handleTogglePlay = () => {
    const engine = audioEngineRef.current;
    if (!engine) return;
    if (isPlaying) {
      engine.stop();
      setIsPlaying(false);
    } else {
      engine.start(activeSong.synth, activeSong.audioUrl);
      setIsPlaying(true);
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    audioEngineRef.current?.setMuted(nextMuted);
  };

  const handleSeek = (seconds: number) => {
    audioEngineRef.current?.seek(seconds);
  };

  return (
    <div
      data-stage={stage}
      className="min-h-screen flex flex-col editorial-glass-ambient transition-colors duration-200"
      style={{
        backgroundColor: activeTheme.background,
        color: activeTheme.ink,
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        aria-label="Upload pose photo"
        onChange={(e) => void handleFileSelected(e)}
        className="sr-only"
      />

      <TopBar
        brandTitle={config.brandTitle}
        theme={activeTheme}
        darkMode={darkMode}
        showInstallAction={!pwa.isInstalled}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        onOpenSongPicker={() => setSongPickerOpen(true)}
        onOpenSettings={() => {
          setSettingsTab('couple');
          setCustomizeOpen(true);
        }}
        onOpenInstall={() => {
          if (pwa.isInstallable) {
            void pwa.install();
          } else {
            setSettingsTab('install');
            setCustomizeOpen(true);
          }
        }}
        onResetSession={handleResetSession}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-8 py-3 sm:py-5 lg:py-6">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(220px,1fr)_minmax(360px,460px)_minmax(240px,1fr)] gap-4 lg:gap-8 xl:gap-10 items-start">
          {/* Desktop Left Column */}
          <LeftEditorialColumn
            brandTitle={config.brandTitle}
            partner1Name={config.partner1Name}
            partner2Name={config.partner2Name}
            dedicationNote={config.dedicationNote}
            vibeTag={activeSong.vibeTag}
            poseCount={config.poseCount}
            templateId={config.templateId ?? 'split'}
            sizeId={config.sizeId ?? 'classic-2x6'}
            statPairLabel={config.statPairLabel}
            stage={stage}
            theme={activeTheme}
          />

          {/* Center Studio Column */}
          <div className="flex flex-col items-center gap-3.5 sm:gap-4 w-full">
            <MobileLyricsBar
              song={activeSong}
              activePoseIndex={activePoseIndex}
              stage={stage}
              theme={activeTheme}
              isPlaying={isPlaying}
              isMuted={isMuted}
              currentTime={currentTime}
              duration={duration}
              onTogglePlay={handleTogglePlay}
              onToggleMute={handleToggleMute}
              onOpenSongPicker={() => setSongPickerOpen(true)}
            />

            {stage === 'completed' ? (
              <>
                <DispenserReveal
                  config={config}
                  theme={activeTheme}
                  song={activeSong}
                  partner1Frames={partner1Frames}
                  partner2Frames={partner2Frames}
                  createdAt={sessionCreatedAt}
                  onCreateAnother={handleResetSession}
                />
                <StudioQuickBar
                  templateId={config.templateId ?? 'split'}
                  sizeId={config.sizeId ?? 'classic-2x6'}
                  filterId={config.filterId ?? 'theme'}
                  timerSeconds={config.timerSeconds ?? 3}
                  theme={activeTheme}
                  baseThemeFilter={baseThemeFilter}
                  showTimerTab={false}
                  maxWidthClass={
                    stripLayout.pairsPerRow === 2
                      ? stripLayout.previewMaxWidthClass
                      : 'max-w-[360px]'
                  }
                  onChangeTemplate={(templateId) =>
                    setConfig((prev) => ({ ...prev, templateId }))
                  }
                  onChangeSize={(sizeId) =>
                    setConfig((prev) => ({ ...prev, sizeId }))
                  }
                  onChangeFilter={(filterId) =>
                    setConfig((prev) => ({ ...prev, filterId }))
                  }
                  onChangeTimer={(timerSeconds) =>
                    setConfig((prev) => ({ ...prev, timerSeconds }))
                  }
                />
              </>
            ) : (
              <>
                <PhotoboothStrip
                  poseCount={config.poseCount}
                  templateId={config.templateId ?? 'split'}
                  sizeId={config.sizeId ?? 'classic-2x6'}
                  timerSeconds={config.timerSeconds ?? 3}
                  partner1Name={config.partner1Name}
                  partner2Name={config.partner2Name}
                  partner1Frames={partner1Frames}
                  partner2Frames={partner2Frames}
                  stage={stage}
                  activePoseIndex={activePoseIndex}
                  countdown={countdown}
                  shutterFlash={shutterFlash}
                  theme={activeTheme}
                  mirrored={mirrored}
                  cameraReady={cameraReady}
                  hasCapturedAny={
                    stage === 'partner2'
                      ? partner2Frames.some(Boolean)
                      : partner1Frames.some(Boolean)
                  }
                  videoRef={videoRef}
                  partner2Online={liveSync.partner2Online}
                  remoteStream={liveSync.remoteStream}
                  remoteFallbackFrame={liveSync.remoteFallbackFrame}
                  remoteCountdown={liveSync.remoteCountdown}
                  remoteFlash={liveSync.remoteFlash}
                  onStartCountdown={startCountdown}
                  onRequestCamera={() => void requestCamera()}
                  onTriggerUpload={() => fileInputRef.current?.click()}
                  onToggleMirror={() => setMirrored((prev) => !prev)}
                  onUndoLastPose={handleUndoLastPose}
                  onRetakeSlot={handleRetakeSlot}
                />

                {(stage === 'partner1' || stage === 'partner2') && (
                  <StudioQuickBar
                    templateId={config.templateId ?? 'split'}
                    sizeId={config.sizeId ?? 'classic-2x6'}
                    filterId={config.filterId ?? 'theme'}
                    timerSeconds={config.timerSeconds ?? 3}
                    theme={activeTheme}
                    baseThemeFilter={baseThemeFilter}
                    showTimerTab
                    maxWidthClass={
                      stripLayout.pairsPerRow === 2
                        ? stripLayout.previewMaxWidthClass
                        : 'max-w-[360px]'
                    }
                    onChangeTemplate={(templateId) =>
                      setConfig((prev) => ({ ...prev, templateId }))
                    }
                    onChangeSize={(sizeId) =>
                      setConfig((prev) => ({ ...prev, sizeId }))
                    }
                    onChangeFilter={(filterId) =>
                      setConfig((prev) => ({ ...prev, filterId }))
                    }
                    onChangeTimer={(timerSeconds) =>
                      setConfig((prev) => ({ ...prev, timerSeconds }))
                    }
                  />
                )}

                {stage === 'handoff' && (
                  <HandoffPanel
                    shareUrl={shareUrl || window.location.href}
                    theme={activeTheme}
                    onRetake={handleRetakeHalf}
                    onOpenPartner2Here={() => setIsSharedEntry(true)}
                  />
                )}
              </>
            )}
          </div>

          {/* Desktop Right Column */}
          <RightLyricsColumn
            song={activeSong}
            activePoseIndex={activePoseIndex}
            stage={stage}
            theme={activeTheme}
            isPlaying={isPlaying}
            isMuted={isMuted}
            currentTime={currentTime}
            duration={duration}
            onTogglePlay={handleTogglePlay}
            onToggleMute={handleToggleMute}
            onSeek={handleSeek}
            onOpenSongPicker={() => setSongPickerOpen(true)}
          />
        </div>
      </main>

      <CustomizeModal
        open={customizeOpen}
        initialTab={settingsTab}
        config={config}
        theme={activeTheme}
        pwaState={{
          isInstallable: pwa.isInstallable,
          isInstalled: pwa.isInstalled,
          isIOS: pwa.isIOS,
          isOnline,
          onInstall: pwa.install,
        }}
        onClose={() => setCustomizeOpen(false)}
        onApply={handleApplyCustomize}
        onOpenSongPicker={() => setSongPickerOpen(true)}
      />

      <SongPickerModal
        open={songPickerOpen}
        config={config}
        theme={activeTheme}
        onClose={() => setSongPickerOpen(false)}
        onSelectTrack={handleSelectTrack}
      />

      <OfflineIndicator theme={activeTheme} />
    </div>
  );
}
