import type { BoothConfig, BoothSession } from '../types/photobooth';
import { decodeSessionFromHash, encodeSessionForHash } from './boothLogic';

const LOCAL_STORAGE_PREFIX = 'other-half:session:';

function generateLocalId(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0'))
    .join('')
    .slice(0, 10);
}

export interface SaveSessionResult {
  session: BoothSession;
  shareUrl: string;
  storageMode: 'server' | 'hash';
}

export async function createShareableSession(
  config: BoothConfig,
  partner1Frames: (string | null)[],
  partner2Frames: (string | null)[]
): Promise<SaveSessionResult> {
  const origin = window.location.origin;
  const shareableConfig: BoothConfig = {
    ...config,
    selectedTrack: config.selectedTrack
      ? {
          ...config.selectedTrack,
          audioUrl: config.selectedTrack.isLocalBlob
            ? ''
            : config.selectedTrack.audioUrl,
          isLocalBlob: false,
        }
      : null,
  };

  // Attempt cross-device API storage first
  try {
    const response = await fetch('/api/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        config: shareableConfig,
        partner1Frames,
        partner2Frames,
      }),
    });
    if (response.ok) {
      const saved = (await response.json()) as BoothSession;
      try {
        localStorage.setItem(`${LOCAL_STORAGE_PREFIX}${saved.id}`, JSON.stringify(saved));
      } catch {
        // Ignore quota warnings on localStorage
      }
      const shareUrl = `${origin}/?s=${encodeURIComponent(saved.id)}`;
      return { session: saved, shareUrl, storageMode: 'server' };
    }
  } catch {
    // Fall back to local/URL hash mode for static deployments (Vercel/Netlify)
  }

  const localSession: BoothSession = {
    id: generateLocalId(),
    createdAt: new Date().toISOString(),
    config: shareableConfig,
    partner1Frames,
    partner2Frames,
  };

  try {
    localStorage.setItem(
      `${LOCAL_STORAGE_PREFIX}${localSession.id}`,
      JSON.stringify(localSession)
    );
  } catch {
    // Ignore storage quota errors
  }

  const encoded = encodeSessionForHash(localSession);
  const shareUrl = `${origin}/#d=${encoded}`;
  return { session: localSession, shareUrl, storageMode: 'hash' };
}

export async function loadSharedSession(
  search: string,
  hash: string
): Promise<BoothSession | null> {
  const params = new URLSearchParams(search);
  const sessionId = params.get('s');

  if (sessionId && /^[A-Za-z0-9_-]{6,32}$/.test(sessionId)) {
    try {
      const response = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`);
      if (response.ok) {
        return (await response.json()) as BoothSession;
      }
    } catch {
      // Try localStorage cache next
    }

    try {
      const cached = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}${sessionId}`);
      if (cached) {
        return JSON.parse(cached) as BoothSession;
      }
    } catch {
      // Ignore parse errors
    }
  }

  if (hash.startsWith('#d=')) {
    const encoded = hash.slice(3);
    return decodeSessionFromHash(encoded);
  }

  return null;
}

export async function updatePartner2Session(
  sessionId: string,
  partner2Frames: (string | null)[]
): Promise<void> {
  try {
    const cached = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}${sessionId}`);
    if (cached) {
      const parsed = JSON.parse(cached) as BoothSession;
      localStorage.setItem(
        `${LOCAL_STORAGE_PREFIX}${sessionId}`,
        JSON.stringify({ ...parsed, partner2Frames })
      );
    }
  } catch {
    // Ignore localStorage failures
  }

  try {
    await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ partner2Frames }),
    });
  } catch {
    // Non-blocking if running purely on static host
  }
}
