import { useCallback, useEffect, useRef, useState } from 'react';
import { captureLiveRelayFrame } from '../utils/canvasRenderer';
import {
  RTC_FALLBACK_TIMEOUT_MS,
  shouldFallbackToRelay,
  type ClientLiveMessage,
  type LiveRole,
  type ServerLiveMessage,
} from '../utils/liveProtocol';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  ],
};

interface UseLiveBoothSyncOptions {
  sessionId: string | null;
  role: LiveRole | null;
  localStream: MediaStream | null;
  localVideoRef: React.RefObject<HTMLVideoElement | null>;
  mirrored: boolean;
  onRemoteFramesUpdate: (frames: (string | null)[]) => void;
}

export interface LiveBoothSyncState {
  partner1Online: boolean;
  partner2Online: boolean;
  remoteStream: MediaStream | null;
  remoteFallbackFrame: string | null;
  remoteCountdown: number | null;
  remoteFlash: boolean;
  emitCountdown: (value: number | null) => void;
  emitFlash: () => void;
  emitPartner2Frames: (frames: (string | null)[]) => void;
}

export function useLiveBoothSync({
  sessionId,
  role,
  localStream,
  localVideoRef,
  mirrored,
  onRemoteFramesUpdate,
}: UseLiveBoothSyncOptions): LiveBoothSyncState {
  const [partner1Online, setPartner1Online] = useState(false);
  const [partner2Online, setPartner2Online] = useState(false);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [remoteFallbackFrame, setRemoteFallbackFrame] = useState<string | null>(null);
  const [remoteCountdown, setRemoteCountdown] = useState<number | null>(null);
  const [remoteFlash, setRemoteFlash] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const incomingStreamRef = useRef<MediaStream | null>(null);
  const relayTimerRef = useRef<number | null>(null);
  const fallbackWatchRef = useRef<number | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const onRemoteFramesRef = useRef(onRemoteFramesUpdate);
  const localStreamRef = useRef(localStream);
  const mirroredRef = useRef(mirrored);

  onRemoteFramesRef.current = onRemoteFramesUpdate;
  localStreamRef.current = localStream;
  mirroredRef.current = mirrored;

  const sendWs = useCallback((msg: ClientLiveMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  const stopRelayLoop = useCallback(() => {
    if (relayTimerRef.current !== null) {
      window.clearInterval(relayTimerRef.current);
      relayTimerRef.current = null;
    }
  }, []);

  const startRelayLoop = useCallback(() => {
    if (relayTimerRef.current !== null) return;
    relayTimerRef.current = window.setInterval(() => {
      const video = localVideoRef.current;
      if (!video) return;
      const frame = captureLiveRelayFrame(video, mirroredRef.current);
      if (frame) {
        sendWs({ type: 'live:frame', frameDataUrl: frame });
      }
    }, 125); // ~8 fps lightweight JPEG relay
  }, [localVideoRef, sendWs]);

  const cleanupPeerConnection = useCallback(() => {
    if (fallbackWatchRef.current !== null) {
      window.clearTimeout(fallbackWatchRef.current);
      fallbackWatchRef.current = null;
    }
    stopRelayLoop();
    pendingIceRef.current = [];
    incomingStreamRef.current = null;
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.ontrack = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    setRemoteStream(null);
  }, [stopRelayLoop]);

  const startPartner2Offer = useCallback(async () => {
    const stream = localStreamRef.current;
    const ws = wsRef.current;
    if (!stream || !ws || ws.readyState !== WebSocket.OPEN) return;

    cleanupPeerConnection();

    if (typeof RTCPeerConnection === 'undefined') {
      startRelayLoop();
      return;
    }

    const offerStartedAt = Date.now();
    try {
      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;

      stream.getVideoTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          sendWs({
            type: 'rtc:ice',
            candidate: {
              candidate: e.candidate.candidate,
              sdpMid: e.candidate.sdpMid,
              sdpMLineIndex: e.candidate.sdpMLineIndex,
            },
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          if (fallbackWatchRef.current !== null) {
            window.clearTimeout(fallbackWatchRef.current);
            fallbackWatchRef.current = null;
          }
          stopRelayLoop();
        } else if (
          shouldFallbackToRelay(pc.connectionState, Date.now() - offerStartedAt)
        ) {
          startRelayLoop();
        }
      };

      fallbackWatchRef.current = window.setTimeout(() => {
        const currentState = pcRef.current?.connectionState ?? null;
        if (shouldFallbackToRelay(currentState, RTC_FALLBACK_TIMEOUT_MS)) {
          startRelayLoop();
        }
      }, RTC_FALLBACK_TIMEOUT_MS);

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      if (offer.sdp) {
        sendWs({
          type: 'rtc:offer',
          sdp: { type: 'offer', sdp: offer.sdp },
        });
      }
    } catch {
      startRelayLoop();
    }
  }, [cleanupPeerConnection, sendWs, startRelayLoop, stopRelayLoop]);

  const handleIncomingOffer = useCallback(
    async (sdp: RTCSessionDescriptionInit) => {
      cleanupPeerConnection();
      if (typeof RTCPeerConnection === 'undefined') return;

      try {
        const pc = new RTCPeerConnection(RTC_CONFIG);
        pcRef.current = pc;

        pc.ontrack = (event) => {
          const incomingStream =
            event.streams[0] ?? new MediaStream([event.track]);
          incomingStreamRef.current = incomingStream;
          if (pc.connectionState === 'connected') {
            setRemoteStream(incomingStream);
          }
        };

        pc.onicecandidate = (e) => {
          if (e.candidate) {
            sendWs({
              type: 'rtc:ice',
              candidate: {
                candidate: e.candidate.candidate,
                sdpMid: e.candidate.sdpMid,
                sdpMLineIndex: e.candidate.sdpMLineIndex,
              },
            });
          }
        };

        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'connected') {
            if (incomingStreamRef.current) {
              setRemoteStream(incomingStreamRef.current);
            }
          } else if (
            pc.connectionState === 'failed' ||
            pc.connectionState === 'closed' ||
            pc.connectionState === 'disconnected'
          ) {
            setRemoteStream(null);
          }
        };

        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        for (const cand of pendingIceRef.current) {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        }
        pendingIceRef.current = [];

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (answer.sdp) {
          sendWs({
            type: 'rtc:answer',
            sdp: { type: 'answer', sdp: answer.sdp },
          });
        }
      } catch {
        // Relay frames will still render if WebRTC fails
      }
    },
    [cleanupPeerConnection, sendWs]
  );

  // Connect WebSocket room with auto-reconnect
  useEffect(() => {
    if (!sessionId || !role) {
      cleanupPeerConnection();
      setPartner1Online(false);
      setPartner2Online(false);
      setRemoteFallbackFrame(null);
      setRemoteCountdown(null);
      setWsConnected(false);
      return;
    }

    let disposed = false;
    let attempt = 0;

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws?s=${encodeURIComponent(
        sessionId
      )}&role=${encodeURIComponent(role)}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        attempt = 0;
        setWsConnected(true);
      };

      ws.onmessage = (event) => {
        let msg: ServerLiveMessage;
        try {
          msg = JSON.parse(String(event.data)) as ServerLiveMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'room:state':
            setPartner1Online(msg.partner1Online);
            setPartner2Online(msg.partner2Online);
            if (msg.partner2Frames.length > 0 && role === 'partner1') {
              onRemoteFramesRef.current(msg.partner2Frames);
            }
            if (role === 'partner2' && msg.partner1Online && localStreamRef.current) {
              void startPartner2Offer();
            }
            break;

          case 'peer:joined':
            if (msg.role === 'partner1') {
              setPartner1Online(true);
              if (role === 'partner2' && localStreamRef.current) {
                void startPartner2Offer();
              }
            } else if (msg.role === 'partner2') {
              setPartner2Online(true);
            }
            break;

          case 'peer:left':
            if (msg.role === 'partner1') {
              setPartner1Online(false);
              cleanupPeerConnection();
            } else if (msg.role === 'partner2') {
              setPartner2Online(false);
              cleanupPeerConnection();
              setRemoteFallbackFrame(null);
              setRemoteCountdown(null);
            }
            break;

          case 'rtc:offer':
            if (role === 'partner1') {
              void handleIncomingOffer(msg.sdp);
            }
            break;

          case 'rtc:answer':
            if (role === 'partner2' && pcRef.current) {
              void pcRef.current
                .setRemoteDescription(new RTCSessionDescription(msg.sdp))
                .then(async () => {
                  for (const cand of pendingIceRef.current) {
                    await pcRef.current?.addIceCandidate(new RTCIceCandidate(cand));
                  }
                  pendingIceRef.current = [];
                })
                .catch(() => {});
            }
            break;

          case 'rtc:ice':
            if (pcRef.current && pcRef.current.remoteDescription) {
              void pcRef.current
                .addIceCandidate(new RTCIceCandidate(msg.candidate))
                .catch(() => {});
            } else {
              pendingIceRef.current.push(msg.candidate);
            }
            break;

          case 'live:frame':
            if (role === 'partner1') {
              if (pcRef.current?.connectionState !== 'connected') {
                setRemoteStream(null);
              }
              setRemoteFallbackFrame(msg.frameDataUrl);
            }
            break;

          case 'pose:countdown':
            if (role === 'partner1') {
              setRemoteCountdown(msg.value);
            }
            break;

          case 'pose:flash':
            if (role === 'partner1') {
              setRemoteFlash(true);
              window.setTimeout(() => setRemoteFlash(false), 180);
            }
            break;

          case 'pose:updated':
          case 'session:completed':
            if (role === 'partner1') {
              setRemoteCountdown(null);
              onRemoteFramesRef.current(msg.partner2Frames);
            }
            break;
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        wsRef.current = null;
        if (!disposed) {
          const delay = Math.min(4000, 1000 * Math.pow(2, attempt));
          attempt += 1;
          reconnectTimerRef.current = window.setTimeout(connect, delay);
        }
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      cleanupPeerConnection();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setWsConnected(false);
    };
  }, [sessionId, role, cleanupPeerConnection, handleIncomingOffer, startPartner2Offer]);

  // Trigger offer if Partner 2 enables camera after Partner 1 is already online
  useEffect(() => {
    if (role === 'partner2' && wsConnected && partner1Online && localStream) {
      void startPartner2Offer();
    }
  }, [role, wsConnected, partner1Online, localStream, startPartner2Offer]);

  const emitCountdown = useCallback(
    (value: number | null) => {
      if (role === 'partner2') {
        sendWs({ type: 'pose:countdown', value });
      }
    },
    [role, sendWs]
  );

  const emitFlash = useCallback(() => {
    if (role === 'partner2') {
      sendWs({ type: 'pose:flash' });
    }
  }, [role, sendWs]);

  const emitPartner2Frames = useCallback(
    (frames: (string | null)[]) => {
      if (role === 'partner2') {
        sendWs({ type: 'pose:sync', partner2Frames: frames });
      }
    },
    [role, sendWs]
  );

  return {
    partner1Online,
    partner2Online,
    remoteStream,
    remoteFallbackFrame,
    remoteCountdown,
    remoteFlash,
    emitCountdown,
    emitFlash,
    emitPartner2Frames,
  };
}
