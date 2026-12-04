import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { ThemePreset } from '../types/photobooth';

interface OfflineIndicatorProps {
  theme: ThemePreset;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ theme }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-40 rounded-2xl px-3.5 py-2 border backdrop-blur-md shadow-lg flex items-center gap-2 text-xs font-medium"
      style={{
        backgroundColor: theme.isDark
          ? 'rgba(30, 28, 34, 0.88)'
          : 'rgba(250, 248, 244, 0.9)',
        borderColor: theme.border,
        color: theme.ink,
      }}
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Offline mode — Studio ready</span>
    </div>
  );
};
