import React from 'react';
import { Download, Moon, Music2, SlidersHorizontal, Sun } from 'lucide-react';
import type { ThemePreset } from '../types/photobooth';
import { getGlassTokens } from '../utils/boothLogic';
import { StarMark } from './StarMark';

interface TopBarProps {
  brandTitle: string;
  theme: ThemePreset;
  darkMode: boolean;
  showInstallAction?: boolean;
  onToggleDarkMode: () => void;
  onOpenSongPicker: () => void;
  onOpenSettings: () => void;
  onOpenInstall: () => void;
  onResetSession: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  brandTitle,
  theme,
  darkMode,
  showInstallAction = true,
  onToggleDarkMode,
  onOpenSongPicker,
  onOpenSettings,
  onOpenInstall,
  onResetSession,
}) => {
  const glass = getGlassTokens(theme);

  return (
    <header
      className="sticky top-0 z-30 w-full border-b backdrop-blur-md px-3 sm:px-8 py-2 transition-colors duration-200"
      style={{
        backgroundColor: glass.headerBg,
        borderColor: glass.border,
        color: theme.ink,
      }}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-1.5 sm:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={onResetSession}
          className="min-h-[44px] flex items-center gap-1.5 sm:gap-2 text-left whitespace-nowrap shrink-0 cursor-pointer"
          aria-label="Reset booth"
        >
          <StarMark size={14} />
          <span className="font-display text-lg sm:text-2xl tracking-tight uppercase leading-none">
            {brandTitle}
          </span>
        </button>

        {/* Zone 2: Music, Settings & Install */}
        <nav
          aria-label="Booth controls"
          className="flex items-center gap-1 sm:gap-6 text-[11px] sm:text-sm font-medium min-w-0"
        >
          <button
            type="button"
            onClick={onOpenSongPicker}
            className="min-h-[44px] inline-flex items-center gap-1 sm:gap-1.5 hover:opacity-70 transition-opacity whitespace-nowrap shrink-0 px-1 sm:px-1.5 cursor-pointer"
          >
            <Music2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Music</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[44px] inline-flex items-center gap-1 sm:gap-1.5 hover:opacity-70 transition-opacity whitespace-nowrap shrink-0 px-1 sm:px-1.5 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Settings</span>
          </button>
          {showInstallAction && (
            <button
              type="button"
              onClick={onOpenInstall}
              aria-label="Install app on phone or tablet"
              className="min-h-[44px] inline-flex items-center gap-1 sm:gap-1.5 hover:opacity-70 transition-opacity whitespace-nowrap shrink-0 px-1 sm:px-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Install</span>
            </button>
          )}
        </nav>

        {/* Zone 3: Theme Appearance */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={darkMode}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-medium tracking-wide uppercase border transition-opacity hover:opacity-80 whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              borderColor: glass.border,
              backgroundColor: glass.softBg,
              color: theme.ink,
            }}
          >
            {darkMode ? (
              <>
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
