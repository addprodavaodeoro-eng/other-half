import React, { useState } from 'react';
import { LayoutGrid, Maximize2, Sparkles, Timer } from 'lucide-react';
import {
  FILTER_OPTIONS,
  SIZE_DEFINITIONS,
  TEMPLATE_DEFINITIONS,
} from '../data/presets';
import type {
  FilterPresetId,
  StripSizeId,
  StripTemplateId,
  ThemePreset,
  TimerSeconds,
} from '../types/photobooth';
import { getGlassTokens, VALID_TIMER_SECONDS } from '../utils/boothLogic';

type StudioTab = 'template' | 'size' | 'filter' | 'timer';

interface StudioQuickBarProps {
  templateId: StripTemplateId;
  sizeId: StripSizeId;
  filterId: FilterPresetId;
  timerSeconds: TimerSeconds;
  theme: ThemePreset;
  baseThemeFilter: string;
  showTimerTab?: boolean;
  maxWidthClass?: string;
  onChangeTemplate: (templateId: StripTemplateId) => void;
  onChangeSize: (sizeId: StripSizeId) => void;
  onChangeFilter: (filterId: FilterPresetId) => void;
  onChangeTimer: (seconds: TimerSeconds) => void;
}

const TemplateGlyph: React.FC<{ id: StripTemplateId }> = ({ id }) => {
  if (id === 'filmstrip') {
    return (
      <svg width="22" height="26" viewBox="0 0 22 26" fill="none" aria-hidden="true">
        <rect x="1" y="1" width="20" height="24" stroke="currentColor" strokeWidth="1.4" />
        <line x1="4.5" y1="1" x2="4.5" y2="25" stroke="currentColor" strokeWidth="1" />
        <line x1="17.5" y1="1" x2="17.5" y2="25" stroke="currentColor" strokeWidth="1" />
        <rect x="6.5" y="4" width="9" height="4.5" fill="currentColor" opacity="0.28" />
        <rect x="6.5" y="10.75" width="9" height="4.5" fill="currentColor" opacity="0.28" />
        <rect x="6.5" y="17.5" width="9" height="4.5" fill="currentColor" opacity="0.28" />
      </svg>
    );
  }
  if (id === 'polaroid') {
    return (
      <svg width="22" height="26" viewBox="0 0 22 26" fill="none" aria-hidden="true">
        <rect x="1.5" y="1.5" width="8.5" height="10.5" stroke="currentColor" strokeWidth="1.3" />
        <rect x="3" y="3" width="5.5" height="5.5" fill="currentColor" opacity="0.3" />
        <rect x="12" y="1.5" width="8.5" height="10.5" stroke="currentColor" strokeWidth="1.3" />
        <rect x="13.5" y="3" width="5.5" height="5.5" fill="currentColor" opacity="0.3" />
        <rect x="1.5" y="14" width="8.5" height="10.5" stroke="currentColor" strokeWidth="1.3" />
        <rect x="3" y="15.5" width="5.5" height="5.5" fill="currentColor" opacity="0.3" />
        <rect x="12" y="14" width="8.5" height="10.5" stroke="currentColor" strokeWidth="1.3" />
        <rect x="13.5" y="15.5" width="5.5" height="5.5" fill="currentColor" opacity="0.3" />
      </svg>
    );
  }
  if (id === 'postcard') {
    return (
      <svg width="22" height="26" viewBox="0 0 22 26" fill="none" aria-hidden="true">
        <rect x="1" y="2.5" width="20" height="21" stroke="currentColor" strokeWidth="1.4" />
        <rect x="15" y="4.5" width="4" height="4" stroke="currentColor" strokeWidth="1" strokeDasharray="1.2 1.2" />
        <rect x="3.5" y="10" width="6.5" height="8" fill="currentColor" opacity="0.28" />
        <rect x="12" y="10" width="6.5" height="8" fill="currentColor" opacity="0.28" />
        <line x1="3.5" y1="20.5" x2="18.5" y2="20.5" stroke="currentColor" strokeWidth="1" />
      </svg>
    );
  }
  return (
    <svg width="22" height="26" viewBox="0 0 22 26" fill="none" aria-hidden="true">
      <rect x="2" y="1" width="18" height="24" stroke="currentColor" strokeWidth="1.4" />
      <rect x="4" y="4" width="6" height="5" fill="currentColor" opacity="0.28" />
      <rect x="12" y="4" width="6" height="5" fill="currentColor" opacity="0.28" />
      <rect x="4" y="10.5" width="6" height="5" fill="currentColor" opacity="0.28" />
      <rect x="12" y="10.5" width="6" height="5" fill="currentColor" opacity="0.28" />
      <rect x="4" y="17" width="6" height="5" fill="currentColor" opacity="0.28" />
      <rect x="12" y="17" width="6" height="5" fill="currentColor" opacity="0.28" />
    </svg>
  );
};

export const StudioQuickBar: React.FC<StudioQuickBarProps> = ({
  templateId,
  sizeId,
  filterId,
  timerSeconds,
  theme,
  baseThemeFilter,
  showTimerTab = true,
  maxWidthClass = 'max-w-[380px]',
  onChangeTemplate,
  onChangeSize,
  onChangeFilter,
  onChangeTimer,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('template');

  const effectiveTab: StudioTab =
    !showTimerTab && activeTab === 'timer' ? 'template' : activeTab;

  const tabs: { id: StudioTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'template',
      label: 'Template',
      icon: <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />,
    },
    {
      id: 'size',
      label: 'Size',
      icon: <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />,
    },
    {
      id: 'filter',
      label: 'Filter',
      icon: <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />,
    },
    ...(showTimerTab
      ? [
          {
            id: 'timer' as const,
            label: `${timerSeconds}s`,
            icon: <Timer className="w-3.5 h-3.5" aria-hidden="true" />,
          },
        ]
      : []),
  ];

  const glass = getGlassTokens(theme);

  return (
    <section
      aria-label="Studio quick controls"
      data-testid="studio-quick-bar"
      className={`w-full ${maxWidthClass} rounded-2xl border backdrop-blur-md overflow-hidden`}
      style={{
        backgroundColor: glass.panelBg,
        borderColor: glass.border,
        boxShadow: glass.shadow,
      }}
    >
      {/* Tab Strip */}
      <div
        role="tablist"
        aria-label="Studio control categories"
        className={`grid ${showTimerTab ? 'grid-cols-4' : 'grid-cols-3'} border-b`}
        style={{ borderColor: glass.border }}
      >
        {tabs.map((tab) => {
          const isSelected = effectiveTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className="min-h-[44px] px-2 inline-flex items-center justify-center gap-1.5 text-[11px] font-medium uppercase tracking-wider whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: isSelected ? theme.ink : 'transparent',
                color: isSelected ? theme.background : theme.ink,
              }}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Control Row */}
      <div className="p-2.5">
        {effectiveTab === 'template' && (
          <div className="grid grid-cols-4 gap-1.5">
            {TEMPLATE_DEFINITIONS.map((tpl) => {
              const selected = templateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  data-testid={`quick-template-${tpl.id}`}
                  aria-pressed={selected}
                  onClick={() => onChangeTemplate(tpl.id)}
                  className="min-h-[60px] px-1.5 py-2 rounded-xl border flex flex-col items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    borderColor: selected ? theme.ink : glass.border,
                    backgroundColor: selected ? theme.ink : glass.softBg,
                    color: selected ? theme.background : theme.ink,
                  }}
                >
                  <TemplateGlyph id={tpl.id} />
                  <span className="text-[10px] font-medium uppercase tracking-wider whitespace-nowrap">
                    {tpl.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {effectiveTab === 'size' && (
          <div className="grid grid-cols-4 gap-1.5">
            {SIZE_DEFINITIONS.map((sz) => {
              const selected = sizeId === sz.id;
              return (
                <button
                  key={sz.id}
                  type="button"
                  data-testid={`quick-size-${sz.id}`}
                  aria-pressed={selected}
                  onClick={() => onChangeSize(sz.id)}
                  className="min-h-[56px] px-1.5 py-2 rounded-xl border flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                  style={{
                    borderColor: selected ? theme.ink : glass.border,
                    backgroundColor: selected ? theme.ink : glass.softBg,
                    color: selected ? theme.background : theme.ink,
                  }}
                >
                  <span className="text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap">
                    {sz.shortLabel}
                  </span>
                  <span className="text-[9px] font-mono tabular-nums opacity-75">
                    {sz.dimensionsLabel}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {effectiveTab === 'filter' && (
          <div className="flex items-stretch gap-1.5 overflow-x-auto pb-0.5">
            {FILTER_OPTIONS.map((opt) => {
              const selected = filterId === opt.id;
              const previewCss = opt.cssFilter || baseThemeFilter;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`quick-filter-${opt.id}`}
                  aria-pressed={selected}
                  onClick={() => onChangeFilter(opt.id)}
                  className="min-w-[62px] min-h-[60px] px-1.5 py-1.5 rounded-xl border shrink-0 flex flex-col items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    borderColor: selected ? theme.ink : glass.border,
                    backgroundColor: selected ? theme.ink : glass.softBg,
                    color: selected ? theme.background : theme.ink,
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="w-7 h-5 rounded-md block border border-black/15"
                    style={{
                      background:
                        'linear-gradient(135deg, #d9825b 0%, #e7c593 48%, #4d6a88 100%)',
                      filter: previewCss,
                    }}
                  />
                  <span className="text-[10px] font-medium uppercase tracking-wider whitespace-nowrap">
                    {opt.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {effectiveTab === 'timer' && showTimerTab && (
          <div className="grid grid-cols-3 gap-2">
            {VALID_TIMER_SECONDS.map((sec) => {
              const selected = timerSeconds === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  data-testid={`quick-timer-${sec}`}
                  aria-pressed={selected}
                  onClick={() => onChangeTimer(sec)}
                  className="min-h-[48px] px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-mono font-semibold uppercase tracking-wider tabular-nums cursor-pointer"
                  style={{
                    borderColor: selected ? theme.ink : glass.border,
                    backgroundColor: selected ? theme.ink : glass.softBg,
                    color: selected ? theme.background : theme.ink,
                  }}
                >
                  <span>{sec}s</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
