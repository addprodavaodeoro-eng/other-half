export type LiveRole = 'partner1' | 'partner2';

export interface RtcSessionDescriptionPayload {
  type: 'offer' | 'answer';
  sdp: string;
}

export interface RtcIceCandidatePayload {
  candidate: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
}

export type ClientLiveMessage =
  | { type: 'rtc:offer'; sdp: RtcSessionDescriptionPayload }
  | { type: 'rtc:answer'; sdp: RtcSessionDescriptionPayload }
  | { type: 'rtc:ice'; candidate: RtcIceCandidatePayload }
  | { type: 'live:frame'; frameDataUrl: string }
  | { type: 'pose:countdown'; value: number | null }
  | { type: 'pose:flash' }
  | { type: 'pose:sync'; partner2Frames: (string | null)[] };

export type ServerLiveMessage =
  | {
      type: 'room:state';
      partner1Online: boolean;
      partner2Online: boolean;
      partner2Frames: (string | null)[];
    }
  | { type: 'peer:joined'; role: LiveRole }
  | { type: 'peer:left'; role: LiveRole }
  | { type: 'rtc:offer'; sdp: RtcSessionDescriptionPayload }
  | { type: 'rtc:answer'; sdp: RtcSessionDescriptionPayload }
  | { type: 'rtc:ice'; candidate: RtcIceCandidatePayload }
  | { type: 'live:frame'; frameDataUrl: string }
  | { type: 'pose:countdown'; value: number | null }
  | { type: 'pose:flash' }
  | { type: 'pose:updated'; partner2Frames: (string | null)[] }
  | { type: 'session:completed'; partner2Frames: (string | null)[] };

export const LIVE_SESSION_ID_RE = /^[A-Za-z0-9_-]{6,32}$/;
export const SAFE_RELAY_FRAME_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;
export const MAX_RELAY_FRAME_LENGTH = 200_000;
export const MAX_COMMIT_FRAME_LENGTH = 900_000;
export const RTC_FALLBACK_TIMEOUT_MS = 3500;

export function isValidLiveSessionId(value: unknown): value is string {
  return typeof value === 'string' && LIVE_SESSION_ID_RE.test(value);
}

export function isValidLiveRole(value: unknown): value is LiveRole {
  return value === 'partner1' || value === 'partner2';
}

export function isValidRelayFrame(dataUrl: unknown): dataUrl is string {
  return (
    typeof dataUrl === 'string' &&
    dataUrl.length <= MAX_RELAY_FRAME_LENGTH &&
    SAFE_RELAY_FRAME_RE.test(dataUrl)
  );
}

export function isValidCommittedFrame(dataUrl: unknown): dataUrl is string {
  return (
    typeof dataUrl === 'string' &&
    dataUrl.length <= MAX_COMMIT_FRAME_LENGTH &&
    SAFE_RELAY_FRAME_RE.test(dataUrl)
  );
}

export function shouldFallbackToRelay(
  rtcConnectionState: string | null,
  elapsedSinceOfferMs: number
): boolean {
  if (rtcConnectionState === 'connected') return false;
  if (
    rtcConnectionState === 'failed' ||
    rtcConnectionState === 'closed' ||
    rtcConnectionState === 'disconnected'
  ) {
    return true;
  }
  return elapsedSinceOfferMs >= RTC_FALLBACK_TIMEOUT_MS;
}

export type RemotePreviewMode = 'webrtc' | 'relay' | 'waiting';

export function resolveRemotePreviewMode(options: {
  hasRemoteStream: boolean;
  hasFallbackFrame: boolean;
  partner2Online: boolean;
}): RemotePreviewMode {
  if (options.hasRemoteStream) return 'webrtc';
  if (options.hasFallbackFrame && options.partner2Online) return 'relay';
  return 'waiting';
}

export function parseClientLiveMessage(raw: string): ClientLiveMessage | null {
  if (!raw || raw.length > 5_500_000) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const msg = parsed as Record<string, unknown>;

  switch (msg.type) {
    case 'rtc:offer':
    case 'rtc:answer': {
      const sdp = msg.sdp as Record<string, unknown> | undefined;
      if (
        !sdp ||
        (sdp.type !== 'offer' && sdp.type !== 'answer') ||
        typeof sdp.sdp !== 'string' ||
        sdp.sdp.length > 50_000
      ) {
        return null;
      }
      return {
        type: msg.type,
        sdp: { type: sdp.type, sdp: sdp.sdp },
      };
    }

    case 'rtc:ice': {
      const cand = msg.candidate as Record<string, unknown> | undefined;
      if (!cand || typeof cand.candidate !== 'string' || cand.candidate.length > 2000) {
        return null;
      }
      return {
        type: 'rtc:ice',
        candidate: {
          candidate: cand.candidate,
          sdpMid: typeof cand.sdpMid === 'string' ? cand.sdpMid : null,
          sdpMLineIndex:
            typeof cand.sdpMLineIndex === 'number' ? cand.sdpMLineIndex : null,
        },
      };
    }

    case 'live:frame': {
      if (!isValidRelayFrame(msg.frameDataUrl)) return null;
      return { type: 'live:frame', frameDataUrl: msg.frameDataUrl };
    }

    case 'pose:countdown': {
      const val = msg.value;
      if (
        val !== null &&
        (typeof val !== 'number' || !Number.isInteger(val) || val < 1 || val > 10)
      ) {
        return null;
      }
      return { type: 'pose:countdown', value: val };
    }

    case 'pose:flash': {
      return { type: 'pose:flash' };
    }

    case 'pose:sync': {
      if (!Array.isArray(msg.partner2Frames) || msg.partner2Frames.length > 6) {
        return null;
      }
      const frames: (string | null)[] = [];
      for (const item of msg.partner2Frames) {
        if (item === null) {
          frames.push(null);
        } else if (isValidCommittedFrame(item)) {
          frames.push(item);
        } else {
          return null;
        }
      }
      return { type: 'pose:sync', partner2Frames: frames };
    }

    default:
      return null;
  }
}
