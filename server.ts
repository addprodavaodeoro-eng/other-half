import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  BoothConfig,
  BoothSession,
  MusicSearchResult,
  PoseCount,
  SelectedTrack,
  SyncedLyricLine,
} from './src/types/photobooth';
import {
  isValidLiveRole,
  isValidLiveSessionId,
  parseClientLiveMessage,
  type LiveRole,
  type ServerLiveMessage,
} from './src/utils/liveProtocol';

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const SESSIONS_FILE = path.resolve(DATA_DIR, 'sessions.json');
const MAX_SESSIONS = 200;
const SESSION_ID_RE = /^[A-Za-z0-9_-]{6,32}$/;
const SAFE_DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;

const sessionsMap = new Map<string, BoothSession>();

interface RoomMember {
  ws: WebSocket;
  role: LiveRole;
}

const roomsMap = new Map<string, Set<RoomMember>>();

function getRoomMembers(sessionId: string): Set<RoomMember> {
  let set = roomsMap.get(sessionId);
  if (!set) {
    set = new Set<RoomMember>();
    roomsMap.set(sessionId, set);
  }
  return set;
}

function sendWsJson(ws: WebSocket, payload: ServerLiveMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastToRoom(
  sessionId: string,
  payload: ServerLiveMessage,
  options?: { excludeWs?: WebSocket; targetRole?: LiveRole }
): void {
  const members = roomsMap.get(sessionId);
  if (!members) return;
  for (const member of members) {
    if (options?.excludeWs && member.ws === options.excludeWs) continue;
    if (options?.targetRole && member.role !== options.targetRole) continue;
    sendWsJson(member.ws, payload);
  }
}

function getPresence(sessionId: string): {
  partner1Online: boolean;
  partner2Online: boolean;
} {
  const members = roomsMap.get(sessionId);
  if (!members) return { partner1Online: false, partner2Online: false };
  let partner1Online = false;
  let partner2Online = false;
  for (const member of members) {
    if (member.ws.readyState !== WebSocket.OPEN) continue;
    if (member.role === 'partner1') partner1Online = true;
    if (member.role === 'partner2') partner2Online = true;
  }
  return { partner1Online, partner2Online };
}

function loadSessionsFromDisk(): void {
  try {
    if (!fs.existsSync(SESSIONS_FILE)) return;
    const raw = fs.readFileSync(SESSIONS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as BoothSession[];
    if (!Array.isArray(parsed)) return;
    for (const item of parsed.slice(-MAX_SESSIONS)) {
      if (item && typeof item.id === 'string' && SESSION_ID_RE.test(item.id)) {
        sessionsMap.set(item.id, item);
      }
    }
  } catch {
    // Start with an empty store if local cache is unreadable
  }
}

function persistSessionsToDisk(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const items = Array.from(sessionsMap.values()).slice(-MAX_SESSIONS);
    const tmpPath = path.resolve(DATA_DIR, 'sessions.tmp.json');
    fs.writeFileSync(tmpPath, JSON.stringify(items), 'utf8');
    fs.renameSync(tmpPath, SESSIONS_FILE);
  } catch {
    // Non-fatal in read-only environments
  }
}

function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function sanitizeFrames(raw: unknown, poseCount: PoseCount): (string | null)[] | null {
  if (!Array.isArray(raw)) return null;
  const result: (string | null)[] = [];
  for (let i = 0; i < poseCount; i += 1) {
    const val = raw[i] ?? null;
    if (val === null) {
      result.push(null);
      continue;
    }
    if (typeof val !== 'string' || val.length > 900_000 || !SAFE_DATA_IMAGE_RE.test(val)) {
      return null;
    }
    result.push(val);
  }
  return result;
}

function sanitizeSelectedTrack(raw: unknown): SelectedTrack | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Partial<SelectedTrack>;
  const title = typeof t.title === 'string' ? t.title.trim().slice(0, 80) : '';
  const artist = typeof t.artist === 'string' ? t.artist.trim().slice(0, 80) : '';
  if (!title) return null;

  const audioUrl = sanitizeHttpUrl(t.audioUrl);
  const artworkUrl = sanitizeHttpUrl(t.artworkUrl);
  const plainLyrics = typeof t.plainLyrics === 'string' ? t.plainLyrics.slice(0, 6000) : '';

  const syncedLyrics: SyncedLyricLine[] = Array.isArray(t.syncedLyrics)
    ? t.syncedLyrics
        .slice(0, 160)
        .filter(
          (item): item is SyncedLyricLine =>
            Boolean(item) &&
            typeof item.timeSec === 'number' &&
            Number.isFinite(item.timeSec) &&
            item.timeSec >= 0 &&
            typeof item.text === 'string'
        )
        .map((item) => ({
          timeSec: item.timeSec,
          text: item.text.trim().slice(0, 140),
        }))
        .filter((item) => item.text.length > 0)
    : [];

  return {
    source: t.source === 'upload' ? 'upload' : t.source === 'url' ? 'url' : 'search',
    title,
    artist: artist || 'Unknown Artist',
    artworkUrl: artworkUrl || undefined,
    audioUrl,
    isLocalBlob: false,
    syncedLyrics,
    plainLyrics,
  };
}

function sanitizeConfig(raw: unknown): BoothConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Partial<BoothConfig>;
  const poseCount = c.poseCount;
  if (poseCount !== 3 && poseCount !== 4 && poseCount !== 5 && poseCount !== 6) {
    return null;
  }
  const brandTitle =
    typeof c.brandTitle === 'string' ? c.brandTitle.trim().slice(0, 48) || 'other half' : 'other half';
  const partner1Name =
    typeof c.partner1Name === 'string' ? c.partner1Name.trim().slice(0, 28) || 'Partner 1' : 'Partner 1';
  const partner2Name =
    typeof c.partner2Name === 'string' ? c.partner2Name.trim().slice(0, 28) || 'Partner 2' : 'Partner 2';
  const dateLabel = typeof c.dateLabel === 'string' ? c.dateLabel.trim().slice(0, 32) : '';
  const dedicationNote =
    typeof c.dedicationNote === 'string' ? c.dedicationNote.trim().slice(0, 100) : '';
  const statPairLabel = c.statPairLabel === '2 HEARTS' ? '2 HEARTS' : '2 CITIES';

  const validTemplates = new Set(['split', 'filmstrip', 'polaroid', 'postcard']);
  const templateId =
    typeof c.templateId === 'string' && validTemplates.has(c.templateId)
      ? c.templateId
      : 'split';

  const validSizes = new Set(['classic-2x6', 'story-9-16', 'print-4x6', 'square-1-1']);
  const sizeId =
    typeof c.sizeId === 'string' && validSizes.has(c.sizeId)
      ? c.sizeId
      : 'classic-2x6';

  const validFilters = new Set([
    'theme',
    'classic-bw',
    'warm-film',
    'moody-night',
    'soft-natural',
    'vivid-editorial',
    'sepia-harana',
    'original',
  ]);
  const filterId =
    typeof c.filterId === 'string' && validFilters.has(c.filterId)
      ? c.filterId
      : 'theme';

  const timerSeconds =
    c.timerSeconds === 5 || c.timerSeconds === 10 ? c.timerSeconds : 3;

  const validThemes = new Set(['warm-paper', 'opm-harana', 'midnight-kilig', 'custom']);
  const themeId = typeof c.themeId === 'string' && validThemes.has(c.themeId) ? c.themeId : 'warm-paper';

  const validPacks = new Set([
    'opm-kilig',
    'opm-indie',
    'slow-rnb',
    'acoustic-couple',
    'classic-love',
    'custom',
  ]);
  const songPackId =
    typeof c.songPackId === 'string' && validPacks.has(c.songPackId) ? c.songPackId : 'opm-kilig';

  const customTheme = {
    background:
      typeof c.customTheme?.background === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.customTheme.background)
        ? c.customTheme.background
        : '#F2EFE9',
    ink:
      typeof c.customTheme?.ink === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.customTheme.ink)
        ? c.customTheme.ink
        : '#141414',
    photoFilter:
      typeof c.customTheme?.photoFilter === 'string'
        ? c.customTheme.photoFilter.replace(/[;{}<>]/g, '').slice(0, 120)
        : 'grayscale(100%) contrast(1.22)',
  };

  const safeAudioUrl = sanitizeHttpUrl(c.customSong?.audioUrl);
  const rawLines = Array.isArray(c.customSong?.lines) ? c.customSong.lines : [];
  const customLines = rawLines
    .slice(0, 6)
    .map((line) => (typeof line === 'string' ? line.trim().slice(0, 80) : ''))
    .filter(Boolean);

  return {
    brandTitle,
    partner1Name,
    partner2Name,
    dateLabel,
    dedicationNote,
    statPairLabel,
    poseCount,
    templateId: templateId as BoothConfig['templateId'],
    sizeId: sizeId as BoothConfig['sizeId'],
    filterId: filterId as BoothConfig['filterId'],
    timerSeconds,
    themeId: themeId as BoothConfig['themeId'],
    customTheme,
    songPackId: songPackId as BoothConfig['songPackId'],
    customSong: {
      title: typeof c.customSong?.title === 'string' ? c.customSong.title.trim().slice(0, 64) : 'Our Song',
      artist: typeof c.customSong?.artist === 'string' ? c.customSong.artist.trim().slice(0, 64) : 'You & Me',
      vibeTag:
        typeof c.customSong?.vibeTag === 'string'
          ? c.customSong.vibeTag.trim().slice(0, 40)
          : 'OUR SONG',
      audioUrl: safeAudioUrl,
      lines: customLines.length > 0 ? customLines : ['YOUR SMILE HERE'],
    },
    selectedTrack: sanitizeSelectedTrack(c.selectedTrack),
  };
}

function applyAuthoritativePartner2Frames(
  sessionId: string,
  nextFramesRaw: unknown
): BoothSession | null {
  const existing = sessionsMap.get(sessionId);
  if (!existing) return null;
  const sanitized = sanitizeFrames(nextFramesRaw, existing.config.poseCount);
  if (!sanitized) return null;

  const updated: BoothSession = {
    ...existing,
    partner2Frames: sanitized,
  };
  sessionsMap.set(sessionId, updated);
  persistSessionsToDisk();

  const isDone = sanitized.every((f) => f !== null);
  broadcastToRoom(sessionId, {
    type: isDone ? 'session:completed' : 'pose:updated',
    partner2Frames: sanitized,
  });

  return updated;
}

async function startServer() {
  loadSessionsFromDisk();

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/music/search', async (req: Request, res: Response) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
    if (!query) {
      res.status(400).json({ error: 'Search query required', results: [] });
      return;
    }

    try {
      const upstream = new URL('https://itunes.apple.com/search');
      upstream.searchParams.set('term', query);
      upstream.searchParams.set('entity', 'song');
      upstream.searchParams.set('limit', '10');

      const response = await fetch(upstream.toString(), {
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) {
        res.status(502).json({ error: 'Music search unavailable', results: [] });
        return;
      }

      const data = (await response.json()) as {
        results?: Array<{
          trackId?: number;
          trackName?: string;
          artistName?: string;
          collectionName?: string;
          previewUrl?: string;
          artworkUrl100?: string;
        }>;
      };

      const results: MusicSearchResult[] = (data.results ?? [])
        .filter((item) => item.trackName && item.artistName && item.previewUrl)
        .map((item) => ({
          trackId: String(item.trackId ?? crypto.randomUUID()),
          trackName: String(item.trackName),
          artistName: String(item.artistName),
          albumName: String(item.collectionName ?? ''),
          previewUrl: sanitizeHttpUrl(item.previewUrl),
          artworkUrl: sanitizeHttpUrl(
            typeof item.artworkUrl100 === 'string'
              ? item.artworkUrl100.replace('100x100bb', '300x300bb')
              : ''
          ),
        }))
        .filter((item) => item.previewUrl.length > 0);

      res.json({ results });
    } catch {
      res.status(502).json({ error: 'Music search timed out', results: [] });
    }
  });

  app.get('/api/music/lyrics', async (req: Request, res: Response) => {
    const track = typeof req.query.track === 'string' ? req.query.track.trim().slice(0, 80) : '';
    const artist = typeof req.query.artist === 'string' ? req.query.artist.trim().slice(0, 80) : '';
    if (!track) {
      res.status(400).json({ error: 'Track title required' });
      return;
    }

    try {
      const upstream = new URL('https://lrclib.net/api/search');
      upstream.searchParams.set('track_name', track);
      if (artist) {
        upstream.searchParams.set('artist_name', artist);
      }

      const response = await fetch(upstream.toString(), {
        headers: {
          'User-Agent': 'OtherHalfPhotobooth/1.0 (https://other-half.app)',
        },
        signal: AbortSignal.timeout(6000),
      });

      if (!response.ok) {
        res.json({ syncedLyrics: '', plainLyrics: '' });
        return;
      }

      const items = (await response.json()) as Array<{
        syncedLyrics?: string | null;
        plainLyrics?: string | null;
      }>;

      const best =
        items.find((item) => item.syncedLyrics && item.syncedLyrics.trim()) ??
        items.find((item) => item.plainLyrics && item.plainLyrics.trim());

      res.json({
        syncedLyrics: best?.syncedLyrics?.trim() ?? '',
        plainLyrics: best?.plainLyrics?.trim() ?? '',
      });
    } catch {
      res.json({ syncedLyrics: '', plainLyrics: '' });
    }
  });

  app.post('/api/sessions', (req: Request, res: Response) => {
    const body = req.body as {
      config?: unknown;
      partner1Frames?: unknown;
      partner2Frames?: unknown;
    };

    const config = sanitizeConfig(body?.config);
    if (!config) {
      res.status(400).json({ error: 'Invalid booth configuration' });
      return;
    }

    const partner1Frames = sanitizeFrames(body?.partner1Frames, config.poseCount);
    if (!partner1Frames || partner1Frames.some((f) => f === null)) {
      res.status(400).json({ error: 'All Partner 1 frames must be valid image captures' });
      return;
    }

    const partner2Frames = body?.partner2Frames
      ? sanitizeFrames(body.partner2Frames, config.poseCount)
      : Array.from({ length: config.poseCount }, () => null);

    if (!partner2Frames) {
      res.status(400).json({ error: 'Invalid Partner 2 frames' });
      return;
    }

    const id = crypto.randomBytes(6).toString('base64url');
    const session: BoothSession = {
      id,
      createdAt: new Date().toISOString(),
      config,
      partner1Frames,
      partner2Frames,
    };

    if (sessionsMap.size >= MAX_SESSIONS) {
      const oldestKey = sessionsMap.keys().next().value;
      if (oldestKey) sessionsMap.delete(oldestKey);
    }
    sessionsMap.set(id, session);
    persistSessionsToDisk();

    res.status(201).json(session);
  });

  app.get('/api/sessions/:id', (req: Request, res: Response) => {
    const id = req.params.id;
    if (typeof id !== 'string' || !SESSION_ID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid session ID' });
      return;
    }
    const session = sessionsMap.get(id);
    if (!session) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    res.json(session);
  });

  app.patch('/api/sessions/:id', (req: Request, res: Response) => {
    const id = req.params.id;
    if (typeof id !== 'string' || !SESSION_ID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid session ID' });
      return;
    }
    const existing = sessionsMap.get(id);
    if (!existing) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }

    const body = req.body as { partner2Frames?: unknown };
    const updated = applyAuthoritativePartner2Frames(id, body?.partner2Frames);
    if (!updated) {
      res.status(400).json({ error: 'Invalid Partner 2 frames' });
      return;
    }

    res.json(updated);
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: {
          server: httpServer,
          path: '/__vite_hmr',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 2_500_000,
  });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const url = new URL(request.url ?? '', `http://${request.headers.host ?? 'localhost'}`);
      if (url.pathname !== '/ws') {
        const wsProto = request.headers['sec-websocket-protocol'];
        const isViteHmr =
          url.pathname === '/__vite_hmr' ||
          (typeof wsProto === 'string' && wsProto.includes('vite-hmr'));
        if (!isViteHmr) {
          socket.destroy();
        }
        return;
      }

      const sessionId = url.searchParams.get('s');
      const role = url.searchParams.get('role');
      if (!isValidLiveSessionId(sessionId) || !isValidLiveRole(role)) {
        socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
        socket.destroy();
        return;
      }

      if (!sessionsMap.has(sessionId)) {
        socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, sessionId, role);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws: WebSocket, sessionId: string, role: LiveRole) => {
    const room = getRoomMembers(sessionId);
    const member: RoomMember = { ws, role };
    room.add(member);

    const session = sessionsMap.get(sessionId);
    const presence = getPresence(sessionId);

    // Send initial authoritative room state to newly connected client
    sendWsJson(ws, {
      type: 'room:state',
      partner1Online: presence.partner1Online,
      partner2Online: presence.partner2Online,
      partner2Frames: session?.partner2Frames ?? [],
    });

    // Notify existing peer in room
    broadcastToRoom(
      sessionId,
      { type: 'peer:joined', role },
      { excludeWs: ws }
    );

    ws.on('message', (data) => {
      const rawText = typeof data === 'string' ? data : data.toString('utf8');
      const msg = parseClientLiveMessage(rawText);
      if (!msg) return;

      const targetRole: LiveRole = role === 'partner1' ? 'partner2' : 'partner1';

      switch (msg.type) {
        case 'rtc:offer':
        case 'rtc:answer':
        case 'rtc:ice':
          broadcastToRoom(sessionId, msg, { targetRole });
          break;

        case 'live:frame':
        case 'pose:countdown':
        case 'pose:flash':
          if (role === 'partner2') {
            broadcastToRoom(sessionId, msg, { targetRole: 'partner1' });
          }
          break;

        case 'pose:sync':
          if (role === 'partner2') {
            applyAuthoritativePartner2Frames(sessionId, msg.partner2Frames);
          }
          break;
      }
    });

    ws.on('close', () => {
      room.delete(member);
      if (room.size === 0) {
        roomsMap.delete(sessionId);
      } else {
        const presenceAfter = getPresence(sessionId);
        const stillOnline =
          role === 'partner1' ? presenceAfter.partner1Online : presenceAfter.partner2Online;
        if (!stillOnline) {
          broadcastToRoom(sessionId, { type: 'peer:left', role });
        }
      }
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`other half photobooth listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
