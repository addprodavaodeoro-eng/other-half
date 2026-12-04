import React from 'react';
import { SIZE_DEFINITIONS, TEMPLATE_DEFINITIONS } from '../data/presets';
import type {
  BoothStage,
  PoseCount,
  StatPairLabel,
  StripSizeId,
  StripTemplateId,
  ThemePreset,
} from '../types/photobooth';
import { getGlassTokens } from '../utils/boothLogic';
import { StarMark } from './StarMark';

interface LeftEditorialColumnProps {
  brandTitle: string;
  partner1Name: string;
  partner2Name: string;
  dedicationNote: string;
  vibeTag: string;
  poseCount: PoseCount;
  templateId: StripTemplateId;
  sizeId: StripSizeId;
  statPairLabel: StatPairLabel;
  stage: BoothStage;
  theme: ThemePreset;
}

export const LeftEditorialColumn: React.FC<LeftEditorialColumnProps> = ({
  brandTitle,
  partner1Name,
  partner2Name,
  dedicationNote,
  vibeTag,
  poseCount,
  templateId,
  sizeId,
  statPairLabel,
  stage,
  theme,
}) => {
  const glass = getGlassTokens(theme);

  const stageHeadline =
    stage === 'partner1'
      ? 'YOUR HALF FIRST'
      : stage === 'handoff'
        ? 'YOUR HALF IS READY'
        : stage === 'partner2'
          ? 'YOUR HALF IS WAITING'
          : 'TOGETHER IN FRAME';

  const coupleNames = `${partner1Name.trim() || 'Partner 1'} & ${
    partner2Name.trim() || 'Partner 2'
  }`;

  const tplLabel =
    TEMPLATE_DEFINITIONS.find((t) => t.id === templateId)?.shortLabel ?? 'Split';
  const szLabel =
    SIZE_DEFINITIONS.find((s) => s.id === sizeId)?.shortLabel ?? '2×6 Strip';

  return (
    <aside
      className="hidden lg:flex flex-col justify-between gap-6 p-6 rounded-2xl border backdrop-blur-md"
      style={{
        backgroundColor: glass.panelBg,
        borderColor: glass.border,
        boxShadow: glass.shadow,
      }}
    >
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <StarMark size={22} />
          <span
            className="text-xs font-medium tracking-[0.2em] uppercase"
            style={{ color: theme.mutedInk }}
          >
            {vibeTag}
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-5xl xl:text-6xl uppercase tracking-tight leading-[0.94] text-balance">
            {brandTitle}
          </h1>
          <p className="font-display text-xl xl:text-2xl uppercase tracking-wide leading-tight">
            {stageHeadline}
          </p>
          <p
            className="text-xs font-mono uppercase tracking-[0.14em]"
            style={{ color: theme.mutedInk }}
          >
            {coupleNames}
          </p>
          {dedicationNote.trim() && (
            <p className="text-sm italic pt-1" style={{ color: theme.ink }}>
              &ldquo;{dedicationNote.trim()}&rdquo;
            </p>
          )}
        </div>

        <div
          className="pt-4 border-t space-y-1.5 text-xs tracking-[0.16em] uppercase font-mono tabular-nums"
          style={{ borderColor: glass.border, color: theme.mutedInk }}
        >
          <div className="flex items-center gap-2">
            <span>{poseCount} POSES</span>
            <span aria-hidden="true">·</span>
            <span>1 SONG</span>
            <span aria-hidden="true">·</span>
            <span>{statPairLabel}</span>
          </div>
          <div className="flex items-center gap-2">
            <span>{tplLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{szLabel}</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
