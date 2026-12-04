import React, { useEffect, useState } from 'react';
import { Download, Film, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { SIZE_DEFINITIONS } from '../data/presets';
import type { BoothConfig, SongPack, ThemePreset } from '../types/photobooth';
import {
  formatStripDate,
  getGlassTokens,
  getGridLayoutDescriptor,
} from '../utils/boothLogic';
import {
  renderCompletedStripCanvas,
  renderCompletedStripGif,
} from '../utils/canvasRenderer';
import { StarMark } from './StarMark';

interface DispenserRevealProps {
  config: BoothConfig;
  theme: ThemePreset;
  song: SongPack;
  partner1Frames: (string | null)[];
  partner2Frames: (string | null)[];
  createdAt?: string;
  onCreateAnother: () => void;
}

export const DispenserReveal: React.FC<DispenserRevealProps> = ({
  config,
  theme,
  song,
  partner1Frames,
  partner2Frames,
  createdAt,
  onCreateAnother,
}) => {
  const [renderedPngUrl, setRenderedPngUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(true);
  const [renderingGif, setRenderingGif] = useState(false);
  const [ejected, setEjected] = useState(false);
  const hasEjectedRef = React.useRef(false);

  const glass = getGlassTokens(theme);
  const templateId = config.templateId ?? 'split';
  const sizeId = config.sizeId ?? 'classic-2x6';
  const layout = getGridLayoutDescriptor(sizeId, config.poseCount);
  const sizeDef =
    SIZE_DEFINITIONS.find((s) => s.id === sizeId) ?? SIZE_DEFINITIONS[0];

  const isFilmstrip = templateId === 'filmstrip';
  const isPolaroid = templateId === 'polaroid';
  const isPostcard = templateId === 'postcard';

  useEffect(() => {
    let active = true;
    setRendering(true);

    void renderCompletedStripCanvas({
      config,
      theme,
      song,
      partner1Frames,
      partner2Frames,
      createdAt,
    })
      .then((dataUrl) => {
        if (!active) return;
        setRenderedPngUrl(dataUrl);
        setRendering(false);
        if (!hasEjectedRef.current) {
          hasEjectedRef.current = true;
          window.setTimeout(() => {
            if (active) setEjected(true);
          }, 120);
        } else {
          setEjected(true);
        }
      })
      .catch(() => {
        if (!active) return;
        setRendering(false);
        hasEjectedRef.current = true;
        setEjected(true);
      });

    return () => {
      active = false;
    };
  }, [config, theme, song, partner1Frames, partner2Frames, createdAt]);

  const buildSlug = () =>
    config.brandTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'other-half';

  const handleDownload = () => {
    if (!renderedPngUrl) return;
    const link = document.createElement('a');
    link.download = `${buildSlug()}-${templateId}-${sizeId}.png`;
    link.href = renderedPngUrl;
    link.click();
  };

  const handleDownloadGif = async () => {
    if (renderingGif) return;
    setRenderingGif(true);
    try {
      const gifBlob = await renderCompletedStripGif({
        config,
        theme,
        song,
        partner1Frames,
        partner2Frames,
        createdAt,
      });
      const url = URL.createObjectURL(gifBlob);
      const link = document.createElement('a');
      link.download = `${buildSlug()}-${templateId}-recap.gif`;
      link.href = url;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } finally {
      setRenderingGif(false);
    }
  };

  const p1Label = (config.partner1Name.trim() || 'Partner 1').toUpperCase();
  const p2Label = (config.partner2Name.trim() || 'Partner 2').toUpperCase();
  const dedication = config.dedicationNote.trim();

  const cardBg = isFilmstrip ? '#161518' : glass.panelStrongBg;
  const cardInk = isFilmstrip ? '#F4EFE6' : theme.ink;
  const cardMuted = isFilmstrip ? 'rgba(244,239,230,0.72)' : theme.mutedInk;
  const cardBorder = isFilmstrip ? 'rgba(244,239,230,0.22)' : glass.border;

  return (
    <section
      aria-label="Completed photobooth strip dispenser"
      className="w-full flex flex-col items-center gap-4"
    >
      {/* Tactile Silver Metallic Dispenser Frame */}
      <div className={`w-full ${layout.previewMaxWidthClass}`}>
        <div
          className="dispenser-metal rounded-t-2xl px-5 pt-3.5 pb-4 border border-black/20"
          aria-hidden="true"
        >
          <div className="dispenser-slot-mouth h-4 rounded-full w-full" />
        </div>

        <div className="overflow-hidden px-3 sm:px-4 pt-0 pb-3 -mt-1">
          <motion.div
            data-testid="dispenser-strip-slide"
            data-template={templateId}
            data-size={sizeId}
            initial={{ y: '-88%', opacity: 0.4 }}
            animate={ejected ? { y: '0%', opacity: 1 } : { y: '-88%', opacity: 0.4 }}
            transition={{
              duration: 1.15,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="rounded-b-2xl border backdrop-blur-md p-4"
            style={{
              backgroundColor: cardBg,
              borderColor: cardBorder,
              boxShadow: glass.shadow,
              color: cardInk,
            }}
          >
            {/* Strip Header */}
            <div className="flex items-center justify-between gap-2 pb-2">
              <h2 className="font-display text-2xl uppercase tracking-tight leading-none">
                {config.brandTitle}
              </h2>
              {isPostcard ? (
                <div
                  className="w-8 h-8 rounded-lg border border-dashed flex items-center justify-center shrink-0"
                  style={{ borderColor: cardInk }}
                  aria-hidden="true"
                >
                  <StarMark size={12} />
                </div>
              ) : (
                <StarMark size={15} />
              )}
            </div>

            <div
              className="grid grid-cols-2 gap-2 text-[10px] font-mono uppercase tracking-[0.14em] pb-2"
              style={{ color: cardMuted }}
            >
              <span className="truncate">
                {isFilmstrip ? `35MM · ${p1Label} & ${p2Label}` : p1Label}
              </span>
              <span className="text-right truncate">
                {isFilmstrip ? `${config.poseCount} EXP` : p2Label}
              </span>
            </div>

            {/* Completed Pose Grid with Template Framing */}
            <div className={isFilmstrip ? 'flex items-stretch gap-2' : ''}>
              {isFilmstrip && (
                <div
                  aria-hidden="true"
                  className="w-3 shrink-0 flex flex-col justify-between py-1 items-center"
                >
                  {Array.from({ length: 10 }).map((_, idx) => (
                    <span
                      key={idx}
                      className="w-2 h-2.5 rounded-[2px] bg-[#FAF8F4]/85 block"
                    />
                  ))}
                </div>
              )}

              <div
                className={`flex-1 ${
                  layout.pairsPerRow === 2
                    ? 'grid grid-cols-2 gap-2.5'
                    : 'space-y-2'
                }`}
              >
                {Array.from({ length: config.poseCount }).map((_, rowIdx) => (
                  <div
                    key={rowIdx}
                    className={
                      isPolaroid
                        ? 'p-1.5 pb-3 rounded-xl border grid grid-cols-2 gap-1.5'
                        : 'grid grid-cols-2 gap-2'
                    }
                    style={
                      isPolaroid
                        ? {
                            backgroundColor: theme.isDark ? '#27252B' : '#FAF8F4',
                            borderColor: cardBorder,
                          }
                        : undefined
                    }
                  >
                    {[partner1Frames[rowIdx], partner2Frames[rowIdx]].map(
                      (src, colIdx) => (
                        <div
                          key={`${rowIdx}-${colIdx}`}
                          className="aspect-[4/5] w-full overflow-hidden rounded-xl border"
                          style={{
                            borderColor: cardBorder,
                            backgroundColor: isFilmstrip ? '#242228' : theme.surface,
                          }}
                        >
                          {src && (
                            <img
                              src={src}
                              alt={`${colIdx === 0 ? p1Label : p2Label} pose ${
                                rowIdx + 1
                              }`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover block"
                              style={{ filter: theme.photoFilter }}
                            />
                          )}
                        </div>
                      )
                    )}
                  </div>
                ))}
              </div>

              {isFilmstrip && (
                <div
                  aria-hidden="true"
                  className="w-3 shrink-0 flex flex-col justify-between py-1 items-center"
                >
                  {Array.from({ length: 10 }).map((_, idx) => (
                    <span
                      key={idx}
                      className="w-2 h-2.5 rounded-[2px] bg-[#FAF8F4]/85 block"
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Dedication Note */}
            {dedication && (
              <p className="mt-3 text-center text-xs italic leading-snug">
                &ldquo;{dedication}&rdquo;
              </p>
            )}

            {/* Strip Song & Date Stamp */}
            <div
              className="mt-3 pt-2.5 border-t flex items-end justify-between gap-3"
              style={{ borderColor: cardBorder }}
            >
              <div className="min-w-0">
                <p className="font-display text-lg uppercase leading-none truncate">
                  {song.title}
                </p>
                <p
                  className="text-[10px] font-mono uppercase tracking-[0.12em] mt-1 truncate"
                  style={{ color: cardMuted }}
                >
                  {song.artist}
                </p>
              </div>
              <span
                className="text-[10px] font-mono tabular-nums shrink-0"
                style={{ color: cardMuted }}
              >
                {formatStripDate(createdAt, config.dateLabel)}
              </span>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Export Actions (PNG + Animated GIF Recap + New Strip) */}
      <div
        className={`w-full ${
          layout.pairsPerRow === 2
            ? layout.previewMaxWidthClass
            : 'max-w-[380px]'
        } space-y-2`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            disabled={rendering || !renderedPngUrl}
            onClick={handleDownload}
            className="min-h-[48px] rounded-xl inline-flex items-center justify-center gap-2 px-4 text-xs font-semibold uppercase tracking-[0.14em] disabled:opacity-50 whitespace-nowrap cursor-pointer shadow-sm"
            style={{
              backgroundColor: theme.ink,
              color: theme.background,
            }}
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>
              {rendering ? 'Rendering...' : `Download ${sizeDef.shortLabel}`}
            </span>
          </button>

          <button
            type="button"
            disabled={renderingGif}
            onClick={() => void handleDownloadGif()}
            data-testid="export-gif-recap-btn"
            className="min-h-[48px] rounded-xl backdrop-blur-md inline-flex items-center justify-center gap-2 px-4 text-xs font-semibold uppercase tracking-[0.14em] border disabled:opacity-50 whitespace-nowrap cursor-pointer"
            style={{
              borderColor: glass.border,
              backgroundColor: glass.panelBg,
              color: theme.ink,
            }}
          >
            <Film className="w-4 h-4" aria-hidden="true" />
            <span>{renderingGif ? 'Creating GIF...' : 'Export GIF Recap'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onCreateAnother}
          className="w-full min-h-[44px] rounded-xl backdrop-blur-md inline-flex items-center justify-center gap-2 px-5 text-xs font-medium uppercase tracking-[0.14em] border cursor-pointer"
          style={{
            borderColor: glass.border,
            backgroundColor: glass.softBg,
            color: theme.ink,
          }}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>New Strip</span>
        </button>
      </div>
    </section>
  );
};
