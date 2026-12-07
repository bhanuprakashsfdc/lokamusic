import { Playlist, ThemeId, Track } from '../types/music';

export interface LokaThemeConfig {
  id: ThemeId;
  name: string;
  subtitle: string;
  brandPrimary: string;
  brandHover: string;
  canvas: string;
  surface: string;
  elevated: string;
  borderSubtle: string;
}

export const LOKA_THEMES: LokaThemeConfig[] = [
  {
    id: 'amber-studio',
    name: 'Amber Studio',
    subtitle: 'Signature warm studio charcoal & amber',
    brandPrimary: '#F26419',
    brandHover: '#FF772E',
    canvas: '#0D0E11',
    surface: '#171A21',
    elevated: '#1F232D',
    borderSubtle: '#262A34',
  },
  {
    id: 'midnight-oled',
    name: 'Midnight OLED',
    subtitle: 'True deep black with electric cyan accent',
    brandPrimary: '#38BDF8',
    brandHover: '#7DD3FC',
    canvas: '#000000',
    surface: '#0B0E14',
    elevated: '#141923',
    borderSubtle: '#1E2533',
  },
  {
    id: 'emerald-vinyl',
    name: 'Emerald Vinyl',
    subtitle: 'Lush studio emerald & slate turntable tones',
    brandPrimary: '#10B981',
    brandHover: '#34D399',
    canvas: '#0A0F0D',
    surface: '#111A16',
    elevated: '#192620',
    borderSubtle: '#23362E',
  },
  {
    id: 'sunset-warm',
    name: 'Sunset Warm',
    subtitle: 'Velvet plum night with warm rose gold',
    brandPrimary: '#FB7185',
    brandHover: '#FDA4AF',
    canvas: '#120C12',
    surface: '#1D141D',
    elevated: '#291D29',
    borderSubtle: '#3A283A',
  },
];

export function applyLokaTheme(themeId: ThemeId): void {
  if (typeof document === 'undefined') return;
  const theme = LOKA_THEMES.find((t) => t.id === themeId) ?? LOKA_THEMES[0];
  const root = document.documentElement;
  root.style.setProperty('--color-brand-primary', theme.brandPrimary);
  root.style.setProperty('--color-brand-hover', theme.brandHover);
  root.style.setProperty('--color-canvas', theme.canvas);
  root.style.setProperty('--color-surface', theme.surface);
  root.style.setProperty('--color-elevated', theme.elevated);
  root.style.setProperty('--color-border-subtle', theme.borderSubtle);
  document.body.style.backgroundColor = theme.canvas;

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme.canvas);
  }
}

/**
 * Derives rich harmonic ambient cinema glow colors deterministically from a track
 * (zero CORS canvas errors with cross-origin YouTube thumbnails).
 */
export function getAmbientColorsForTrack(track: Track): {
  primary: string;
  secondary: string;
  accent: string;
} {
  const seedStr = `${track.id}-${track.genre}-${track.moods.join('-')}`;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }

  const palettes = [
    { primary: 'rgba(242, 100, 25, 0.34)', secondary: 'rgba(245, 158, 11, 0.22)', accent: 'rgba(239, 68, 68, 0.18)' },
    { primary: 'rgba(56, 189, 248, 0.30)', secondary: 'rgba(99, 102, 241, 0.24)', accent: 'rgba(16, 185, 129, 0.16)' },
    { primary: 'rgba(16, 185, 129, 0.30)', secondary: 'rgba(20, 184, 166, 0.22)', accent: 'rgba(242, 100, 25, 0.16)' },
    { primary: 'rgba(251, 113, 133, 0.32)', secondary: 'rgba(192, 132, 252, 0.22)', accent: 'rgba(245, 158, 11, 0.18)' },
    { primary: 'rgba(234, 179, 8, 0.30)', secondary: 'rgba(249, 115, 22, 0.24)', accent: 'rgba(56, 189, 248, 0.14)' },
  ];

  return palettes[hash % palettes.length];
}

/**
 * Generates a real deep-link URL containing the active sheet URL, track ID, and exact second.
 */
export function buildDeepLinkUrl(params: {
  sheetUrl?: string;
  trackId: string;
  timeSec?: number;
}): string {
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://loka.music/';
  const url = new URL(base);
  if (params.sheetUrl?.trim()) {
    url.searchParams.set('sheet', params.sheetUrl.trim());
  }
  url.searchParams.set('track', params.trackId);
  if (params.timeSec && params.timeSec >= 2) {
    url.searchParams.set('t', String(Math.floor(params.timeSec)));
  }
  return url.toString();
}

export interface SharedPlaylistPayload {
  t: string; // title
  d?: string; // description
  s?: string; // optional sheetUrl
  ids: string[]; // track ids or youtube video ids
}

export function encodePlaylistShareCode(playlist: Playlist, sheetUrl?: string): string {
  const payload: SharedPlaylistPayload = {
    t: playlist.title.slice(0, 60),
    d: playlist.description?.slice(0, 120),
    s: sheetUrl?.trim() || undefined,
    ids: playlist.trackIds.slice(0, 60),
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodePlaylistShareCode(raw: string): SharedPlaylistPayload | null {
  try {
    let code = raw.trim();
    if (code.includes('#share-pl=')) {
      code = code.split('#share-pl=')[1].split('&')[0];
    } else if (code.includes('pl=')) {
      const u = new URL(code);
      code = u.searchParams.get('pl') ?? code;
    }
    const base64 = code.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<SharedPlaylistPayload>;
    if (!parsed.t || !Array.isArray(parsed.ids)) return null;
    return {
      t: String(parsed.t),
      d: parsed.d ? String(parsed.d) : undefined,
      s: parsed.s ? String(parsed.s) : undefined,
      ids: parsed.ids.map(String),
    };
  } catch {
    return null;
  }
}

export function buildPlaylistShareUrl(playlist: Playlist, sheetUrl?: string): string {
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://loka.music/';
  const code = encodePlaylistShareCode(playlist, sheetUrl);
  return `${base}#share-pl=${code}`;
}

/**
 * Generates a deterministic 21x21 visual share code matrix for playlist sharing cards.
 */
export function buildVisualShareMatrix(seed: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const edge = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = edge || inner;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder =
        (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
      if (inFinder) continue;
      h ^= (r * 37 + c * 17) & 0xff;
      h = Math.imul(h, 16777619);
      grid[r][c] = (h >>> 31) === 1;
    }
  }
  return grid;
}

/**
 * Soft studio bell chime via Web Audio API for Pomodoro focus / break transitions.
 */
export function playPomodoroChime(): void {
  if (typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.7);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.75);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 1500);
  } catch {
    // ignore audio context restriction
  }
}

export function parseTimestampToSeconds(raw: string): number | undefined {
  const clean = raw.trim();
  if (!clean) return undefined;
  if (/^\d+$/.test(clean)) {
    const n = Number(clean);
    return n >= 0 ? n : undefined;
  }
  const mmss = clean.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (mmss) {
    if (mmss[3] !== undefined) {
      return Number(mmss[1]) * 3600 + Number(mmss[2]) * 60 + Number(mmss[3]);
    }
    return Number(mmss[1]) * 60 + Number(mmss[2]);
  }
  return undefined;
}
