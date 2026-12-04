import React, { useState } from 'react';
import { Check, Copy, ExternalLink, RotateCcw, Send } from 'lucide-react';
import type { ThemePreset } from '../types/photobooth';
import { getGlassTokens } from '../utils/boothLogic';

interface HandoffPanelProps {
  shareUrl: string;
  theme: ThemePreset;
  onRetake: () => void;
  onOpenPartner2Here: () => void;
}

export const HandoffPanel: React.FC<HandoffPanelProps> = ({
  shareUrl,
  theme,
  onRetake,
  onOpenPartner2Here,
}) => {
  const [copied, setCopied] = useState(false);
  const glass = getGlassTokens(theme);

  const handleCopyOrShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'other half',
          url: shareUrl,
        });
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2600);
        return;
      }
    } catch {
      // Fall back to clipboard
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      const input = document.getElementById('share-link-input') as HTMLInputElement | null;
      if (input) {
        input.select();
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2600);
      }
    }
  };

  return (
    <section
      aria-label="Share your half"
      className="w-full max-w-[380px] lg:max-w-[360px] p-5 rounded-2xl border backdrop-blur-md space-y-4"
      style={{
        backgroundColor: glass.panelBg,
        borderColor: glass.border,
        boxShadow: glass.shadow,
      }}
    >
      <h2 className="font-display text-2xl sm:text-3xl uppercase tracking-tight leading-none">
        YOUR HALF IS READY
      </h2>

      <div className="flex items-stretch gap-2">
        <input
          id="share-link-input"
          type="text"
          readOnly
          aria-label="Session link"
          value={shareUrl}
          onFocus={(e) => e.currentTarget.select()}
          className="flex-1 min-w-0 h-11 px-3 rounded-xl text-xs font-mono border focus:outline-none"
          style={{
            backgroundColor: glass.softBg,
            borderColor: glass.border,
            color: theme.ink,
          }}
        />
        <button
          type="button"
          onClick={() => void handleCopyOrShare()}
          aria-label="Copy session link"
          className="h-11 px-3 rounded-xl border inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider shrink-0 cursor-pointer"
          style={{
            borderColor: glass.border,
            backgroundColor: glass.softBg,
          }}
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>COPIED</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void handleCopyOrShare()}
          className="flex-1 min-h-[44px] rounded-xl inline-flex items-center justify-center gap-2 px-4 text-xs font-semibold uppercase tracking-[0.16em] cursor-pointer"
          style={{
            backgroundColor: theme.ink,
            color: theme.background,
          }}
        >
          {copied ? (
            <>
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>COPIED</span>
            </>
          ) : (
            <>
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>SEND THE LINK</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onRetake}
          className="min-h-[44px] rounded-xl inline-flex items-center justify-center gap-1.5 px-3.5 text-xs font-medium uppercase tracking-[0.14em] border cursor-pointer"
          style={{
            borderColor: glass.border,
            backgroundColor: glass.softBg,
            color: theme.ink,
          }}
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>RETAKE</span>
        </button>
      </div>

      <button
        type="button"
        onClick={onOpenPartner2Here}
        className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 text-xs font-medium underline underline-offset-4 hover:opacity-75 cursor-pointer"
        style={{ color: theme.ink }}
      >
        <span>Partner 2 · Shoot Here</span>
        <ExternalLink className="w-3 h-3" aria-hidden="true" />
      </button>
    </section>
  );
};
