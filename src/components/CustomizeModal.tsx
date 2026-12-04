import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Heart,
  LayoutGrid,
  Music2,
  Palette,
  Smartphone,
  X,
} from 'lucide-react';
import {
  FILTER_OPTIONS,
  FILTER_PRESETS,
  SIZE_DEFINITIONS,
  TEMPLATE_DEFINITIONS,
  THEME_PRESETS,
} from '../data/presets';
import type {
  BoothConfig,
  PoseCount,
  StatPairLabel,
  ThemePreset,
} from '../types/photobooth';
import {
  getGlassTokens,
  VALID_POSE_COUNTS,
  VALID_TIMER_SECONDS,
} from '../utils/boothLogic';

export type SettingsTab = 'couple' | 'strip' | 'theme' | 'install';

interface CustomizeModalProps {
  open: boolean;
  initialTab?: SettingsTab;
  config: BoothConfig;
  theme: ThemePreset;
  pwaState: {
    isInstallable: boolean;
    isInstalled: boolean;
    isIOS: boolean;
    isOnline: boolean;
    onInstall: () => Promise<boolean>;
  };
  onClose: () => void;
  onApply: (nextConfig: BoothConfig) => void;
  onOpenSongPicker: () => void;
}

const APK_BUILD_COMMANDS = `npm install
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android && npx cap sync android
cd android && ./gradlew assembleDebug`;

export const CustomizeModal: React.FC<CustomizeModalProps> = ({
  open,
  initialTab = 'couple',
  config,
  theme,
  pwaState,
  onClose,
  onApply,
  onOpenSongPicker,
}) => {
  const [draft, setDraft] = useState<BoothConfig>(config);
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [copiedApk, setCopiedApk] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(config);
      setActiveTab(initialTab);
    }
  }, [open, config, initialTab]);

  if (!open) return null;

  const updatePoseCount = (poseCount: PoseCount) => {
    setDraft((prev) => {
      const nextLines = [...prev.customSong.lines];
      while (nextLines.length < poseCount) {
        nextLines.push(`POSE ${nextLines.length + 1}`);
      }
      return {
        ...prev,
        poseCount,
        customSong: {
          ...prev.customSong,
          lines: nextLines,
        },
      };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onApply(draft);
    onClose();
  };

  const handleCopyApkCommands = async () => {
    try {
      await navigator.clipboard.writeText(APK_BUILD_COMMANDS);
      setCopiedApk(true);
      window.setTimeout(() => setCopiedApk(false), 2200);
    } catch {
      // ignore clipboard restriction
    }
  };

  const glass = getGlassTokens(theme);
  const modalBg = glass.panelStrongBg;
  const modalInk = theme.ink;
  const modalBorder = glass.border;
  const modalMuted = theme.mutedInk;

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'couple',
      label: 'Couple',
      icon: <Heart className="w-3.5 h-3.5" aria-hidden="true" />,
    },
    {
      id: 'strip',
      label: 'Strip',
      icon: <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />,
    },
    {
      id: 'theme',
      label: 'Theme',
      icon: <Palette className="w-3.5 h-3.5" aria-hidden="true" />,
    },
    {
      id: 'install',
      label: 'App & APK',
      icon: <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customize-modal-title"
    >
      <div
        className="w-full max-w-xl h-full overflow-y-auto p-5 sm:p-7 border backdrop-blur-xl rounded-t-3xl sm:rounded-3xl flex flex-col justify-between gap-6"
        style={{
          backgroundColor: modalBg,
          color: modalInk,
          borderColor: modalBorder,
          boxShadow: glass.shadow,
        }}
      >
        <form onSubmit={handleSubmit} className="space-y-6 flex-1 flex flex-col">
          {/* Header */}
          <div
            className="flex items-center justify-between gap-4 pb-4 border-b"
            style={{ borderColor: modalBorder }}
          >
            <div>
              <h2
                id="customize-modal-title"
                className="font-display text-3xl uppercase tracking-tight leading-none"
              >
                Settings
              </h2>
              <p className="text-xs mt-1" style={{ color: modalMuted }}>
                Couple details, strip layout, visual look, and phone install
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings modal"
              className="w-11 h-11 rounded-xl inline-flex items-center justify-center border hover:opacity-75 cursor-pointer"
              style={{ borderColor: modalBorder, backgroundColor: glass.softBg }}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* 4 Organized Category Tabs */}
          <div
            role="tablist"
            aria-label="Settings categories"
            className="grid grid-cols-4 gap-1.5 p-1 rounded-2xl border"
            style={{ borderColor: modalBorder, backgroundColor: glass.softBg }}
          >
            {tabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-testid={`settings-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className="min-h-[42px] px-2 rounded-xl inline-flex items-center justify-center gap-1.5 text-[11px] font-medium uppercase tracking-wider whitespace-nowrap cursor-pointer"
                  style={{
                    backgroundColor: selected ? modalInk : 'transparent',
                    color: selected ? theme.background : modalInk,
                  }}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab Panel Content */}
          <div className="flex-1 space-y-5">
            {activeTab === 'couple' && (
              <fieldset className="space-y-4">
                <legend className="text-xs font-mono uppercase tracking-[0.16em] font-medium">
                  01. Couple & Keepsake
                </legend>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="p1-name-input" className="block text-xs">
                      Partner 1 Name
                    </label>
                    <input
                      id="p1-name-input"
                      type="text"
                      maxLength={28}
                      value={draft.partner1Name}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          partner1Name: e.target.value,
                        }))
                      }
                      className="w-full h-11 px-3 rounded-xl text-sm border bg-transparent"
                      style={{ borderColor: modalBorder }}
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="p2-name-input" className="block text-xs">
                      Partner 2 Name
                    </label>
                    <input
                      id="p2-name-input"
                      type="text"
                      maxLength={28}
                      value={draft.partner2Name}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          partner2Name: e.target.value,
                        }))
                      }
                      className="w-full h-11 px-3 rounded-xl text-sm border bg-transparent"
                      style={{ borderColor: modalBorder }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="brand-title-input" className="block text-xs">
                      Strip Title
                    </label>
                    <input
                      id="brand-title-input"
                      type="text"
                      maxLength={40}
                      value={draft.brandTitle}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          brandTitle: e.target.value,
                        }))
                      }
                      className="w-full h-11 px-3 rounded-xl text-sm border bg-transparent"
                      style={{ borderColor: modalBorder }}
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="date-label-input" className="block text-xs">
                      Date Stamp
                    </label>
                    <input
                      id="date-label-input"
                      type="text"
                      maxLength={32}
                      placeholder="Auto (Today)"
                      value={draft.dateLabel}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          dateLabel: e.target.value,
                        }))
                      }
                      className="w-full h-11 px-3 rounded-xl text-sm border bg-transparent"
                      style={{ borderColor: modalBorder }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="dedication-note-input" className="block text-xs">
                    Dedication Note
                  </label>
                  <input
                    id="dedication-note-input"
                    type="text"
                    maxLength={100}
                    placeholder="e.g. Until our next flight home"
                    value={draft.dedicationNote}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        dedicationNote: e.target.value,
                      }))
                    }
                    className="w-full h-11 px-3 rounded-xl text-sm border bg-transparent"
                    style={{ borderColor: modalBorder }}
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs" style={{ color: modalMuted }}>
                    Pair Label
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['2 CITIES', '2 HEARTS'] as StatPairLabel[]).map((label) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({ ...prev, statPairLabel: label }))
                        }
                        className="min-h-[44px] px-3 rounded-xl text-xs font-mono uppercase tracking-wider border cursor-pointer"
                        style={{
                          borderColor:
                            draft.statPairLabel === label ? modalInk : modalBorder,
                          backgroundColor:
                            draft.statPairLabel === label
                              ? modalInk
                              : glass.softBg,
                          color:
                            draft.statPairLabel === label
                              ? theme.background
                              : modalInk,
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      onApply(draft);
                      onClose();
                      onOpenSongPicker();
                    }}
                    className="w-full min-h-[48px] px-4 rounded-xl border flex items-center justify-between text-xs font-medium uppercase tracking-wider cursor-pointer"
                    style={{
                      borderColor: modalBorder,
                      backgroundColor: glass.softBg,
                      color: modalInk,
                    }}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Music2 className="w-4 h-4" aria-hidden="true" />
                      <span>Choose Song, Search Previews or Upload MP3</span>
                    </span>
                    <span style={{ color: modalMuted }}>Open</span>
                  </button>
                </div>
              </fieldset>
            )}

            {activeTab === 'strip' && (
              <fieldset className="space-y-4">
                <legend className="text-xs font-mono uppercase tracking-[0.16em] font-medium">
                  02. Poses, Layout & Timer
                </legend>

                <div className="space-y-1.5">
                  <span className="block text-xs" style={{ color: modalMuted }}>
                    Poses per Partner
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {VALID_POSE_COUNTS.map((count) => {
                      const selected = draft.poseCount === count;
                      return (
                        <button
                          key={count}
                          type="button"
                          onClick={() => updatePoseCount(count)}
                          className="min-h-[44px] rounded-xl text-xs sm:text-sm font-mono tabular-nums border cursor-pointer"
                          style={{
                            borderColor: selected ? modalInk : modalBorder,
                            backgroundColor: selected ? modalInk : glass.softBg,
                            color: selected ? theme.background : modalInk,
                          }}
                        >
                          {count}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs" style={{ color: modalMuted }}>
                    Template Style
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {TEMPLATE_DEFINITIONS.map((tpl) => {
                      const selected = draft.templateId === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({ ...prev, templateId: tpl.id }))
                          }
                          className="min-h-[44px] px-2 rounded-xl text-xs font-medium uppercase tracking-wider border cursor-pointer"
                          style={{
                            borderColor: selected ? modalInk : modalBorder,
                            backgroundColor: selected ? modalInk : glass.softBg,
                            color: selected ? theme.background : modalInk,
                          }}
                        >
                          {tpl.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs" style={{ color: modalMuted }}>
                    Output Size
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {SIZE_DEFINITIONS.map((sz) => {
                      const selected = draft.sizeId === sz.id;
                      return (
                        <button
                          key={sz.id}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({ ...prev, sizeId: sz.id }))
                          }
                          className="min-h-[50px] px-3 rounded-xl border flex items-center justify-between text-xs cursor-pointer"
                          style={{
                            borderColor: selected ? modalInk : modalBorder,
                            backgroundColor: selected ? modalInk : glass.softBg,
                            color: selected ? theme.background : modalInk,
                          }}
                        >
                          <span className="font-medium uppercase tracking-wider">
                            {sz.shortLabel}
                          </span>
                          <span className="font-mono text-[10px] opacity-75 tabular-nums">
                            {sz.dimensionsLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs" style={{ color: modalMuted }}>
                    Capture Countdown Timer
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {VALID_TIMER_SECONDS.map((sec) => {
                      const selected = draft.timerSeconds === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({ ...prev, timerSeconds: sec }))
                          }
                          className="min-h-[44px] rounded-xl text-xs font-mono tabular-nums border cursor-pointer"
                          style={{
                            borderColor: selected ? modalInk : modalBorder,
                            backgroundColor: selected ? modalInk : glass.softBg,
                            color: selected ? theme.background : modalInk,
                          }}
                        >
                          {sec}s
                        </button>
                      );
                    })}
                  </div>
                </div>
              </fieldset>
            )}

            {activeTab === 'theme' && (
              <fieldset className="space-y-4">
                <legend className="text-xs font-mono uppercase tracking-[0.16em] font-medium">
                  03. Theme & Photo Filter
                </legend>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(Object.values(THEME_PRESETS) as ThemePreset[]).map((preset) => {
                    const selected = draft.themeId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({ ...prev, themeId: preset.id }))
                        }
                        className="min-h-[56px] p-3 rounded-xl text-left border flex items-center justify-between gap-3 cursor-pointer"
                        style={{
                          borderColor: selected ? modalInk : modalBorder,
                          backgroundColor: selected ? glass.softBg : 'transparent',
                        }}
                      >
                        <div>
                          <span className="text-sm font-medium block">
                            {preset.name}
                          </span>
                          <span
                            className="text-[11px] block mt-0.5"
                            style={{ color: modalMuted }}
                          >
                            {preset.subtitle}
                          </span>
                        </div>
                        <span
                          aria-hidden="true"
                          className="w-6 h-6 rounded-lg shrink-0 border"
                          style={{
                            backgroundColor: preset.background,
                            borderColor: modalBorder,
                          }}
                        />
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, themeId: 'custom' }))
                    }
                    className="min-h-[56px] p-3 rounded-xl text-left border flex items-center justify-between gap-3 cursor-pointer"
                    style={{
                      borderColor:
                        draft.themeId === 'custom' ? modalInk : modalBorder,
                      backgroundColor:
                        draft.themeId === 'custom' ? glass.softBg : 'transparent',
                    }}
                  >
                    <div>
                      <span className="text-sm font-medium block">
                        Custom Palette
                      </span>
                      <span
                        className="text-[11px] block mt-0.5"
                        style={{ color: modalMuted }}
                      >
                        Pick paper & ink colors
                      </span>
                    </div>
                    <span
                      aria-hidden="true"
                      className="w-6 h-6 rounded-lg shrink-0 border"
                      style={{
                        backgroundColor: draft.customTheme.background,
                        borderColor: modalBorder,
                      }}
                    />
                  </button>
                </div>

                {draft.themeId === 'custom' && (
                  <div
                    className="p-4 rounded-xl border space-y-3"
                    style={{ borderColor: modalBorder, backgroundColor: glass.softBg }}
                  >
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label htmlFor="custom-bg-color" className="block text-xs">
                          Background
                        </label>
                        <input
                          id="custom-bg-color"
                          type="color"
                          value={draft.customTheme.background}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              customTheme: {
                                ...prev.customTheme,
                                background: e.target.value,
                              },
                            }))
                          }
                          className="w-full h-10 rounded-lg border cursor-pointer bg-transparent"
                          style={{ borderColor: modalBorder }}
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="custom-ink-color" className="block text-xs">
                          Ink
                        </label>
                        <input
                          id="custom-ink-color"
                          type="color"
                          value={draft.customTheme.ink}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              customTheme: {
                                ...prev.customTheme,
                                ink: e.target.value,
                              },
                            }))
                          }
                          className="w-full h-10 rounded-lg border cursor-pointer bg-transparent"
                          style={{ borderColor: modalBorder }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="custom-filter-select" className="block text-xs">
                        Base Theme Filter
                      </label>
                      <select
                        id="custom-filter-select"
                        value={draft.customTheme.photoFilter}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            customTheme: {
                              ...prev.customTheme,
                              photoFilter: e.target.value,
                            },
                          }))
                        }
                        className="w-full h-10 px-3 rounded-lg text-xs border bg-transparent"
                        style={{ borderColor: modalBorder }}
                      >
                        {FILTER_PRESETS.map((preset) => (
                          <option
                            key={preset.label}
                            value={preset.value}
                            className="text-black"
                          >
                            {preset.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <span className="block text-xs" style={{ color: modalMuted }}>
                    Photo Filter Preset
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {FILTER_OPTIONS.map((f) => {
                      const selected = draft.filterId === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({ ...prev, filterId: f.id }))
                          }
                          className="min-h-[48px] px-2.5 py-2 rounded-xl border flex items-center gap-2 text-xs cursor-pointer"
                          style={{
                            borderColor: selected ? modalInk : modalBorder,
                            backgroundColor: selected ? modalInk : glass.softBg,
                            color: selected ? theme.background : modalInk,
                          }}
                        >
                          <span
                            aria-hidden="true"
                            className="w-4 h-4 rounded-sm shrink-0 border border-black/15"
                            style={{
                              background:
                                'linear-gradient(135deg, #d9825b 0%, #e7c593 48%, #4d6a88 100%)',
                              filter: f.cssFilter || theme.photoFilter,
                            }}
                          />
                          <span className="truncate font-medium">
                            {f.shortLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </fieldset>
            )}

            {activeTab === 'install' && (
              <div className="space-y-4">
                <div className="text-xs font-mono uppercase tracking-[0.16em] font-medium">
                  04. Mobile & Tablet App + Android APK
                </div>

                {/* Direct PWA Install Card */}
                <div
                  className="p-4 rounded-2xl border space-y-3"
                  style={{ borderColor: modalBorder, backgroundColor: glass.softBg }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold">
                        Install as Standalone App (Phone & Tablet)
                      </h3>
                      <p className="text-xs mt-1 leading-relaxed" style={{ color: modalMuted }}>
                        Adds <strong>other half</strong> to your home screen with offline mode, full-screen camera, and app icon.
                      </p>
                    </div>
                    <span className="text-[11px] font-mono uppercase tracking-wider shrink-0">
                      {pwaState.isOnline ? 'Online' : 'Offline'}
                    </span>
                  </div>

                  {pwaState.isInstalled ? (
                    <div
                      className="p-3 rounded-xl border text-xs font-medium flex items-center gap-2"
                      style={{ borderColor: modalBorder }}
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>App is already installed in standalone mode.</span>
                    </div>
                  ) : pwaState.isInstallable ? (
                    <button
                      type="button"
                      onClick={() => void pwaState.onInstall()}
                      className="w-full min-h-[46px] rounded-xl inline-flex items-center justify-center gap-2 px-4 text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer"
                      style={{
                        backgroundColor: modalInk,
                        color: theme.background,
                      }}
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>Install App Now</span>
                    </button>
                  ) : pwaState.isIOS ? (
                    <ol
                      className="p-3 rounded-xl border text-xs space-y-1.5"
                      style={{ borderColor: modalBorder }}
                    >
                      <li>1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</li>
                      <li>2. Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                    </ol>
                  ) : (
                    <p className="text-xs leading-relaxed" style={{ color: modalMuted }}>
                      On Android Chrome or Edge, tap your browser menu (<strong>⋮</strong>) and choose{' '}
                      <strong>Install app</strong> or <strong>Add to Home Screen</strong>.
                    </p>
                  )}
                </div>

                {/* Android APK Packaging Guide Card */}
                <div
                  className="p-4 rounded-2xl border space-y-3"
                  style={{ borderColor: modalBorder, backgroundColor: glass.softBg }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">
                      Android .APK Build Setup (Capacitor)
                    </h3>
                    <button
                      type="button"
                      onClick={() => void handleCopyApkCommands()}
                      className="min-h-[34px] px-2.5 rounded-lg border inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider cursor-pointer"
                      style={{ borderColor: modalBorder }}
                    >
                      {copiedApk ? (
                        <>
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: modalMuted }}>
                    A pre-configured Capacitor file is included in the project. Run these commands locally with Android Studio / Gradle to compile a distributable <code>.apk</code> file:
                  </p>
                  <pre
                    className="p-3 rounded-xl border text-[11px] font-mono overflow-x-auto leading-relaxed"
                    style={{ borderColor: modalBorder }}
                  >
                    {APK_BUILD_COMMANDS}
                  </pre>
                </div>
              </div>
            )}
          </div>

          {/* Submit Footer */}
          <div
            className="pt-4 border-t flex items-center justify-end gap-3"
            style={{ borderColor: modalBorder }}
          >
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl text-xs font-medium uppercase tracking-wider border cursor-pointer"
              style={{ borderColor: modalBorder, backgroundColor: glass.softBg }}
            >
              Close
            </button>
            {activeTab !== 'install' && (
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl text-xs font-semibold uppercase tracking-[0.16em] cursor-pointer"
                style={{
                  backgroundColor: modalInk,
                  color: theme.background,
                }}
              >
                Apply Changes
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
