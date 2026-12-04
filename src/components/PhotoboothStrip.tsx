import React, { useEffect, useRef } from 'react';
import { Camera, FlipHorizontal2, RotateCcw, Upload } from 'lucide-react';
import type {
  BoothStage,
  PoseCount,
  StripSizeId,
  StripTemplateId,
  ThemePreset,
  TimerSeconds,
} from '../types/photobooth';
import { getGlassTokens, getGridLayoutDescriptor } from '../utils/boothLogic';
import { resolveRemotePreviewMode } from '../utils/liveProtocol';
import { StarMark } from './StarMark';

interface PhotoboothStripProps {
  poseCount: PoseCount;
  templateId: StripTemplateId;
  sizeId: StripSizeId;
  timerSeconds: TimerSeconds;
  partner1Name: string;
  partner2Name: string;
  partner1Frames: (string | null)[];
  partner2Frames: (string | null)[];
  stage: BoothStage;
  activePoseIndex: number;
  countdown: number | null;
  shutterFlash: boolean;
  theme: ThemePreset;
  mirrored: boolean;
  cameraReady: boolean;
  hasCapturedAny: boolean;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  partner2Online?: boolean;
  remoteStream?: MediaStream | null;
  remoteFallbackFrame?: string | null;
  remoteCountdown?: number | null;
  remoteFlash?: boolean;
  onStartCountdown: () => void;
  onRequestCamera: () => void;
  onTriggerUpload: () => void;
  onToggleMirror: () => void;
  onUndoLastPose: () => void;
  onRetakeSlot: (partner: 1 | 2, index: number) => void;
}

const SprocketRail: React.FC = () => (
  <div
    aria-hidden="true"
    className="w-3 sm:w-3.5 shrink-0 flex flex-col justify-between py-1.5 items-center"
  >
    {Array.from({ length: 12 }).map((_, idx) => (
      <span
        key={idx}
        className="w-2 h-3 rounded-[1px] bg-[#FAF8F4]/85 block"
      />
    ))}
  </div>
);

export const PhotoboothStrip: React.FC<PhotoboothStripProps> = ({
  poseCount,
  templateId,
  sizeId,
  timerSeconds,
  partner1Name,
  partner2Name,
  partner1Frames,
  partner2Frames,
  stage,
  activePoseIndex,
  countdown,
  shutterFlash,
  theme,
  mirrored,
  cameraReady,
  hasCapturedAny,
  videoRef,
  partner2Online = false,
  remoteStream = null,
  remoteFallbackFrame = null,
  remoteCountdown = null,
  remoteFlash = false,
  onStartCountdown,
  onRequestCamera,
  onTriggerUpload,
  onToggleMirror,
  onUndoLastPose,
  onRetakeSlot,
}) => {
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const activeCol = stage === 'partner1' ? 0 : stage === 'partner2' ? 1 : -1;
  const p1Display = (partner1Name.trim() || 'Partner 1').toUpperCase();
  const p2Display = (partner2Name.trim() || 'Partner 2').toUpperCase();

  const layout = getGridLayoutDescriptor(sizeId, poseCount);
  const isFilmstrip = templateId === 'filmstrip';
  const isPolaroid = templateId === 'polaroid';
  const isPostcard = templateId === 'postcard';

  const remoteNextIdx = partner2Frames.findIndex((f) => f === null);
  const remoteActiveSlotIndex =
    stage === 'handoff' && remoteNextIdx !== -1 ? remoteNextIdx : -1;

  const remotePreviewMode = resolveRemotePreviewMode({
    hasRemoteStream: Boolean(remoteStream),
    hasFallbackFrame: Boolean(remoteFallbackFrame),
    partner2Online,
  });

  useEffect(() => {
    if (
      remoteVideoRef.current &&
      remoteStream &&
      remoteVideoRef.current.srcObject !== remoteStream
    ) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, remoteActiveSlotIndex, stage]);

  const glass = getGlassTokens(theme);
  const frameSurfaceBg = isFilmstrip ? '#161518' : glass.panelBg;
  const frameSurfaceBorder = isFilmstrip ? 'rgba(255,255,255,0.18)' : glass.border;
  const headerMutedColor = isFilmstrip ? 'rgba(244,239,230,0.72)' : theme.mutedInk;

  return (
    <section
      aria-label="Photobooth strip"
      className="flex flex-col items-center gap-2.5 w-full"
    >
      {/* Column names */}
      <div
        className={`w-full ${layout.previewMaxWidthClass} grid grid-cols-2 gap-3 text-[11px] font-mono tracking-[0.14em] uppercase`}
        style={{ color: theme.mutedInk }}
      >
        <div className="truncate">{p1Display}</div>
        <div className="text-right truncate">
          {stage === 'handoff' && partner2Online
            ? `${p2Display} · LIVE`
            : p2Display}
        </div>
      </div>

      {/* Main Split Strip Frame */}
      <div
        data-testid="photobooth-strip"
        data-template={templateId}
        data-size={sizeId}
        className={`relative w-full ${layout.previewMaxWidthClass} p-2.5 rounded-2xl border backdrop-blur-md transition-colors duration-200`}
        style={{
          backgroundColor: frameSurfaceBg,
          borderColor: frameSurfaceBorder,
          boxShadow: glass.shadow,
          color: isFilmstrip ? '#F4EFE6' : theme.ink,
        }}
      >
        {(shutterFlash || remoteFlash) && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30 bg-white opacity-90 transition-opacity duration-150"
          />
        )}

        {isPostcard && (
          <div
            className="mb-2.5 pb-2 border-b flex items-center justify-between gap-2"
            style={{ borderColor: theme.border }}
          >
            <span
              className="text-[10px] font-mono uppercase tracking-[0.16em]"
              style={{ color: theme.mutedInk }}
            >
              POSTCARD EDITION
            </span>
            <div
              className="w-7 h-7 border border-dashed flex items-center justify-center shrink-0"
              style={{ borderColor: theme.ink }}
              aria-hidden="true"
            >
              <StarMark size={11} />
            </div>
          </div>
        )}

        {isFilmstrip && (
          <div
            className="mb-2 flex items-center justify-between text-[9px] font-mono uppercase tracking-[0.18em]"
            style={{ color: headerMutedColor }}
          >
            <span>35MM FILM</span>
            <span>{poseCount} EXP</span>
          </div>
        )}

        <div className={isFilmstrip ? 'flex items-stretch gap-2' : ''}>
          {isFilmstrip && <SprocketRail />}

          <div
            className={`flex-1 ${
              layout.pairsPerRow === 2
                ? 'grid grid-cols-2 gap-2.5'
                : 'space-y-1.5'
            }`}
          >
            {Array.from({ length: poseCount }).map((_, rowIdx) => {
              const p1Src = partner1Frames[rowIdx] ?? null;
              const p2Src = partner2Frames[rowIdx] ?? null;

              return (
                <div
                  key={rowIdx}
                  className={
                    isPolaroid
                      ? 'p-1.5 pb-3 rounded-xl border shadow-xs grid grid-cols-2 gap-1.5'
                      : 'grid grid-cols-2 gap-1.5'
                  }
                  style={
                    isPolaroid
                      ? {
                          backgroundColor: theme.isDark ? '#27252B' : '#FAF8F4',
                          borderColor: theme.border,
                        }
                      : undefined
                  }
                >
                  {[0, 1].map((colIdx) => {
                    const frameSrc = colIdx === 0 ? p1Src : p2Src;
                    const isActiveLocalSlot =
                      activeCol === colIdx && rowIdx === activePoseIndex;
                    const isActiveRemoteSlot =
                      stage === 'handoff' &&
                      colIdx === 1 &&
                      rowIdx === remoteActiveSlotIndex &&
                      partner2Online;
                    const canRetake =
                      Boolean(frameSrc) &&
                      ((stage === 'partner1' && colIdx === 0) ||
                        (stage === 'partner2' && colIdx === 1));

                    return (
                      <div
                        key={`${rowIdx}-${colIdx}`}
                        data-testid={`strip-slot-p${colIdx + 1}-${rowIdx}`}
                        className="relative aspect-[4/5] w-full overflow-hidden rounded-xl border"
                        style={{
                          borderColor:
                            isActiveLocalSlot || isActiveRemoteSlot
                              ? isFilmstrip
                                ? '#F4EFE6'
                                : theme.ink
                              : frameSurfaceBorder,
                          backgroundColor: isFilmstrip
                            ? '#242228'
                            : theme.background,
                        }}
                      >
                        {/* Locked Frame */}
                        {frameSrc && !isActiveLocalSlot && (
                          <>
                            <img
                              src={frameSrc}
                              alt={`${colIdx === 0 ? p1Display : p2Display} pose ${
                                rowIdx + 1
                              }`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover block"
                              style={{ filter: theme.photoFilter }}
                            />
                            {canRetake && (
                              <button
                                type="button"
                                onClick={() =>
                                  onRetakeSlot(colIdx === 0 ? 1 : 2, rowIdx)
                                }
                                aria-label={`Retake pose ${rowIdx + 1}`}
                                className="absolute bottom-1.5 right-1.5 min-h-[32px] px-2 py-1 text-[10px] font-mono uppercase tracking-wider bg-black/75 text-white hover:bg-black transition-colors cursor-pointer"
                              >
                                Retake
                              </button>
                            )}
                          </>
                        )}

                        {/* Active Local Camera Slot */}
                        {isActiveLocalSlot && (
                          <div className="relative w-full h-full">
                            {cameraReady ? (
                              <video
                                ref={videoRef}
                                autoPlay
                                playsInline
                                muted
                                className="w-full h-full object-cover block"
                                style={{
                                  filter: theme.photoFilter,
                                  transform: mirrored ? 'scaleX(-1)' : 'none',
                                }}
                              />
                            ) : (
                              <div
                                className="w-full h-full flex flex-col items-center justify-center p-2 text-center gap-1.5"
                                style={{ color: headerMutedColor }}
                              >
                                <Camera
                                  className="w-4 h-4 opacity-70"
                                  aria-hidden="true"
                                />
                                <div className="flex flex-col gap-1 w-full">
                                  <button
                                    type="button"
                                    onClick={onRequestCamera}
                                    className="w-full min-h-[32px] px-1.5 rounded-lg text-[10px] font-medium uppercase tracking-wider border cursor-pointer"
                                    style={{
                                      borderColor: isFilmstrip
                                        ? '#F4EFE6'
                                        : theme.ink,
                                      color: isFilmstrip ? '#F4EFE6' : theme.ink,
                                    }}
                                  >
                                    Camera
                                  </button>
                                  <button
                                    type="button"
                                    onClick={onTriggerUpload}
                                    className="w-full min-h-[32px] px-1.5 rounded-lg text-[10px] font-medium uppercase tracking-wider cursor-pointer"
                                    style={{
                                      backgroundColor: isFilmstrip
                                        ? '#F4EFE6'
                                        : theme.ink,
                                      color: isFilmstrip
                                        ? '#161518'
                                        : theme.background,
                                    }}
                                  >
                                    Upload
                                  </button>
                                </div>
                              </div>
                            )}

                            {countdown !== null && (
                              <div
                                aria-live="assertive"
                                className="absolute inset-0 z-20 flex items-center justify-center bg-black/35"
                              >
                                <span className="font-display text-6xl sm:text-7xl text-white tracking-tight drop-shadow">
                                  {countdown}
                                </span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Active Remote Live View Slot (Partner 1 watching Partner 2) */}
                        {!frameSrc && isActiveRemoteSlot && (
                          <div
                            data-testid="partner2-live-slot"
                            className="relative w-full h-full"
                          >
                            {remotePreviewMode === 'webrtc' ? (
                              <video
                                ref={remoteVideoRef}
                                data-testid="partner2-live-video"
                                autoPlay
                                playsInline
                                muted
                                className="w-full h-full object-cover block"
                                style={{ filter: theme.photoFilter }}
                              />
                            ) : remotePreviewMode === 'relay' &&
                              remoteFallbackFrame ? (
                              <img
                                src={remoteFallbackFrame}
                                data-testid="partner2-live-relay"
                                alt={`${p2Display} live camera`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover block"
                                style={{ filter: theme.photoFilter }}
                              />
                            ) : (
                              <div
                                className="w-full h-full flex flex-col items-center justify-center p-2 text-center gap-1"
                                style={{ color: headerMutedColor }}
                              >
                                <span className="font-mono text-[10px] uppercase tracking-widest">
                                  LIVE
                                </span>
                              </div>
                            )}

                            {remoteCountdown !== null && (
                              <div
                                aria-live="assertive"
                                className="absolute inset-0 z-20 flex items-center justify-center bg-black/35"
                              >
                                <span className="font-display text-6xl sm:text-7xl text-white tracking-tight drop-shadow">
                                  {remoteCountdown}
                                </span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Empty Waiting Slot */}
                        {!frameSrc &&
                          !isActiveLocalSlot &&
                          !isActiveRemoteSlot && (
                            <div
                              className="w-full h-full flex items-center justify-center"
                              style={{ color: headerMutedColor }}
                            >
                              <span className="font-mono text-xs tabular-nums opacity-45">
                                {String(rowIdx + 1).padStart(2, '0')}
                              </span>
                            </div>
                          )}

                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1.5 left-1.5 text-[10px] font-mono tabular-nums px-1 bg-black/45 text-white"
                        >
                          {String(rowIdx + 1).padStart(2, '0')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {isFilmstrip && <SprocketRail />}
        </div>
      </div>

      {/* Unified Primary Capture & Quick Action Row (Desktop + Mobile) */}
      {(stage === 'partner1' || stage === 'partner2') && (
        <div
          className={`w-full ${
            layout.pairsPerRow === 2
              ? layout.previewMaxWidthClass
              : 'max-w-[360px]'
          } space-y-2`}
        >
          <button
            type="button"
            disabled={countdown !== null}
            onClick={cameraReady ? onStartCountdown : onTriggerUpload}
            className="w-full min-h-[48px] rounded-xl inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-semibold uppercase tracking-[0.16em] transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer shadow-sm"
            style={{
              backgroundColor: theme.ink,
              color: theme.background,
            }}
          >
            {cameraReady ? (
              <>
                <Camera className="w-4 h-4" aria-hidden="true" />
                <span>
                  {countdown !== null
                    ? `${countdown}...`
                    : `Capture ${activePoseIndex + 1} / ${poseCount} · ${timerSeconds}s`}
                </span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>
                  Upload {activePoseIndex + 1} / {poseCount}
                </span>
              </>
            )}
          </button>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onToggleMirror}
              aria-pressed={mirrored}
              className="min-h-[44px] rounded-xl backdrop-blur-md inline-flex items-center justify-center gap-1.5 px-2 text-xs font-medium uppercase tracking-wider border cursor-pointer hover:opacity-80 transition-opacity"
              style={{ borderColor: glass.border, backgroundColor: glass.panelBg }}
            >
              <FlipHorizontal2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{mirrored ? 'Mirrored' : 'Normal'}</span>
            </button>

            <button
              type="button"
              onClick={onTriggerUpload}
              className="min-h-[44px] rounded-xl backdrop-blur-md inline-flex items-center justify-center gap-1.5 px-2 text-xs font-medium uppercase tracking-wider border cursor-pointer hover:opacity-80 transition-opacity"
              style={{ borderColor: glass.border, backgroundColor: glass.panelBg }}
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Upload</span>
            </button>

            <button
              type="button"
              disabled={!hasCapturedAny}
              onClick={onUndoLastPose}
              className="min-h-[44px] rounded-xl backdrop-blur-md inline-flex items-center justify-center gap-1.5 px-2 text-xs font-medium uppercase tracking-wider border disabled:opacity-35 cursor-pointer hover:opacity-80 transition-opacity"
              style={{ borderColor: glass.border, backgroundColor: glass.panelBg }}
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Undo</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

