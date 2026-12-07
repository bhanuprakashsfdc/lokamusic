import { LyricLine, Track } from '../types/music';
import { parseTimestampToSeconds } from './clientFeatures';

export const YOUTUBE_GENRES = [
  'Pop',
  'Rock',
  'Hip-Hop',
  'Electronic',
  'Indie / Alt',
  'Lo-Fi / Chill',
  'Hindi / Bollywood',
  'Telugu / Tamil',
  'Punjabi',
];

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Raw 11-char YouTube video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = url.hostname.replace(/^www\./, '').replace(/^m\./, '');

    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }

    if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;

      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
        const id = parts[1];
        return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
      }
    }
  } catch {
    // Fallback regex for messy strings or HYPERLINK formulas
    const match = trimmed.match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([a-zA-Z0-9_-]{11})/);
    if (match) return match[1];
  }

  const looseMatch = trimmed.match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([a-zA-Z0-9_-]{11})/);
  return looseMatch ? looseMatch[1] : null;
}

export function getYouTubeThumbnail(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export function extractDirectAudioUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) return null;
  if (/\.(mp3|m4a|aac|ogg|opus|wav|flac)(\?.*|#.*)?$/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export interface GoogleSheetDescriptor {
  kind: 'standard' | 'published' | 'direct';
  sheetId?: string;
  publishedId?: string;
  gid?: string;
  originalUrl: string;
}

/**
 * Inspects any pasted Google Sheets URL (standard share link, published-to-web link,
 * or direct CSV URL) without mistaking `/d/e/2PACX-...` for a sheet ID named "e".
 */
export function inspectSheetUrl(input: string): GoogleSheetDescriptor {
  let trimmed = input.trim();
  if (trimmed && !/^https?:\/\//i.test(trimmed) && trimmed.includes('docs.google.com')) {
    trimmed = `https://${trimmed}`;
  }

  const gidMatch = trimmed.match(/[?#&]gid=(\d+)/);
  const gid = gidMatch ? gidMatch[1] : undefined;

  // Published-to-web URL: https://docs.google.com/spreadsheets/d/e/2PACX-.../pubhtml
  const pubMatch = trimmed.match(/docs\.google\.com\/spreadsheets\/d\/e\/([a-zA-Z0-9-_]+)/);
  if (pubMatch) {
    return {
      kind: 'published',
      publishedId: pubMatch[1],
      gid,
      originalUrl: trimmed,
    };
  }

  // Standard Google Sheets URL: https://docs.google.com/spreadsheets/d/<ID>/edit...
  const stdMatch = trimmed.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (stdMatch && stdMatch[1] !== 'e') {
    return {
      kind: 'standard',
      sheetId: stdMatch[1],
      gid,
      originalUrl: trimmed,
    };
  }

  return {
    kind: 'direct',
    originalUrl: trimmed,
  };
}

export function normalizeSheetCsvUrl(input: string): string {
  const info = inspectSheetUrl(input);
  if (info.kind === 'published' && info.publishedId) {
    const gidParam = info.gid ? `&gid=${info.gid}&single=true` : '';
    return `https://docs.google.com/spreadsheets/d/e/${info.publishedId}/pub?output=csv${gidParam}`;
  }
  if (info.kind === 'standard' && info.sheetId) {
    const gidParam = info.gid ? `&gid=${info.gid}` : '';
    return `https://docs.google.com/spreadsheets/d/${info.sheetId}/gviz/tq?tqx=out:csv&headers=0${gidParam}`;
  }
  return info.originalUrl;
}

interface GvizCell {
  v?: string | number | boolean | null;
  f?: string | null;
}

interface GvizResponse {
  status?: string;
  table?: {
    cols?: Array<{ label?: string; id?: string }>;
    rows?: Array<{ c?: Array<GvizCell | null> }>;
  };
}

function gvizTableToRows(payload: GvizResponse): string[][] {
  const rows: string[][] = [];
  const cols = payload.table?.cols ?? [];
  const colLabels = cols.map((c) => (c?.label ?? '').trim());
  if (colLabels.some((l) => l.length > 0)) {
    rows.push(colLabels);
  }

  for (const r of payload.table?.rows ?? []) {
    const cells = (r?.c ?? []).map((cell) => {
      if (!cell) return '';
      if (typeof cell.v === 'boolean') return cell.v ? 'TRUE' : 'FALSE';
      if (cell.v !== null && cell.v !== undefined && String(cell.v).trim() !== '') {
        return String(cell.v).trim();
      }
      if (cell.f !== null && cell.f !== undefined) {
        return String(cell.f).trim();
      }
      return '';
    });
    rows.push(cells);
  }

  return rows;
}

/**
 * Loads a standard Google Sheet via JSONP (`gviz/tq`) using a `<script>` tag.
 * Works directly in any browser with ZERO CORS restrictions and ZERO API keys
 * as long as the sheet is shared as "Anyone with the link can view".
 */
function fetchGoogleSheetViaJsonp(sheetId: string, gid?: string): Promise<string[][]> {
  return new Promise((resolve, reject) => {
    const cbName = `__lokaSheetCb_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const win = window as unknown as Record<string, unknown>;
    const script = document.createElement('script');
    let settled = false;

    const cleanup = () => {
      try {
        delete win[cbName];
      } catch {
        win[cbName] = undefined;
      }
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }
    };

    const timeout = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Google Sheet request timed out'));
    }, 10000);

    win[cbName] = (payload: GvizResponse) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      cleanup();
      if (!payload || payload.status === 'error' || !payload.table) {
        reject(new Error('Sheet returned an error or is private'));
        return;
      }
      resolve(gvizTableToRows(payload));
    };

    script.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      cleanup();
      reject(new Error('Failed to load Google Sheet script'));
    };

    const gidParam = gid ? `&gid=${gid}` : '';
    script.src = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json;responseHandler:${cbName}&headers=0${gidParam}`;
    script.async = true;
    document.head.appendChild(script);
  });
}

async function fetchCsvTextDirect(url: string): Promise<string[][]> {
  const sep = url.includes('?') ? '&' : '?';
  const cacheBusted = `${url}${sep}_ts=${Date.now()}`;
  const res = await fetch(cacheBusted, { mode: 'cors', credentials: 'omit' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const text = await res.text();
  const trimmed = text.trim();
  if (!trimmed || trimmed.startsWith('<!DOCTYPE html') || trimmed.startsWith('<html')) {
    throw new Error('Sheet returned an HTML login/error page instead of CSV data');
  }
  return parseCsvRows(text);
}

/**
 * Fetches rows from any Google Sheet URL or CSV URL using multiple zero-API strategies:
 * 1. For standard Google Sheets (`/d/<ID>/...`): tries CORS-free JSONP first,
 *    then `gviz/tq?tqx=out:csv&headers=0`, then `/export?format=csv`.
 * 2. For published Google Sheets (`/d/e/2PACX-.../pub...`): converts to `/pub?output=csv`
 *    and fetches directly.
 * 3. For any direct CSV link: fetches directly.
 */
export async function fetchRowsFromSheetLink(rawUrl: string): Promise<string[][]> {
  const info = inspectSheetUrl(rawUrl);

  if (!info.originalUrl) {
    throw new Error('Please enter a Google Sheets link.');
  }

  if (info.kind === 'standard' && info.sheetId) {
    // Strategy 1: CORS-free JSONP (most reliable in browsers & iframes!)
    try {
      const jsonpRows = await fetchGoogleSheetViaJsonp(info.sheetId, info.gid);
      if (jsonpRows.length > 0) return jsonpRows;
    } catch {
      // fall through to CSV fetch strategies
    }

    // Strategy 2: gviz CSV with headers=0
    const gidParam = info.gid ? `&gid=${info.gid}` : '';
    const gvizCsvUrl = `https://docs.google.com/spreadsheets/d/${info.sheetId}/gviz/tq?tqx=out:csv&headers=0${gidParam}`;
    try {
      return await fetchCsvTextDirect(gvizCsvUrl);
    } catch {
      // fall through to /export
    }

    // Strategy 3: /export?format=csv
    const exportUrl = `https://docs.google.com/spreadsheets/d/${info.sheetId}/export?format=csv${gidParam}`;
    return await fetchCsvTextDirect(exportUrl);
  }

  if (info.kind === 'published' && info.publishedId) {
    const csvUrl = normalizeSheetCsvUrl(info.originalUrl);
    return await fetchCsvTextDirect(csvUrl);
  }

  return await fetchCsvTextDirect(info.originalUrl);
}

export interface LoadedSheetTabSummary {
  gid: string;
  name: string;
  songCount: number;
}

export interface MultiSheetLoadResult {
  sheetUrl?: string;
  sheetTitle: string;
  tabs: LoadedSheetTabSummary[];
  tracks: Track[];
  favoriteIds: string[];
  headerFound: boolean;
}

interface ServerSheetsResponse {
  configured?: boolean;
  sheetUrl?: string;
  sheetTitle?: string;
  tabs?: Array<{ gid: string; name: string; csv: string }>;
  error?: string;
}

function parseServerTabsPayload(data: ServerSheetsResponse): MultiSheetLoadResult {
  const rawTabs = data.tabs ?? [];
  const tabSummaries: LoadedSheetTabSummary[] = [];
  const usedIds = new Set<string>();
  const allTracks: Track[] = [];
  const favSet = new Set<string>();
  let anyHeaderFound = false;

  for (const tab of rawTabs) {
    const parsed = parseLokaCsv(tab.csv || '', { sheetTab: tab.name });
    if (parsed.headerFound) anyHeaderFound = true;
    const rawFavSet = new Set(parsed.favoriteIds);
    const tabSlug =
      tab.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || tab.gid || 'sheet';

    let tabKeptCount = 0;
    const seenCountsInTab = new Map<string, number>();

    for (const track of parsed.tracks) {
      let finalId = track.id;
      if (usedIds.has(finalId)) {
        const nextOcc = (seenCountsInTab.get(track.id) ?? 0) + 1;
        seenCountsInTab.set(track.id, nextOcc);
        finalId = `${track.id}--${tabSlug}-${nextOcc}`;
        let guard = nextOcc + 1;
        while (usedIds.has(finalId)) {
          finalId = `${track.id}--${tabSlug}-${guard++}`;
        }
      }

      usedIds.add(finalId);
      const finalTrack = finalId === track.id ? track : { ...track, id: finalId };
      allTracks.push(finalTrack);
      tabKeptCount += 1;

      if (rawFavSet.has(track.id)) {
        favSet.add(finalId);
      }
    }

    tabSummaries.push({
      gid: tab.gid,
      name: tab.name,
      songCount: tabKeptCount,
    });
  }

  return {
    sheetUrl: data.sheetUrl,
    sheetTitle: data.sheetTitle || 'Google Sheet',
    tabs: tabSummaries,
    tracks: allTracks,
    favoriteIds: Array.from(favSet),
    headerFound: anyHeaderFound || allTracks.length > 0,
  };
}

/**
 * Loads the default Google Sheet configured via `GOOGLE_SHEET_URL` / `VITE_GOOGLE_SHEET_URL`
 * environment variable on the server (e.g., Vercel Project Settings -> Environment Variables).
 * Returns null if no default sheet URL is configured on the server.
 */
export async function fetchDefaultServerSheet(): Promise<MultiSheetLoadResult | null> {
  try {
    const res = await fetch('/api/sheets/load', { method: 'GET', cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as ServerSheetsResponse;
    if (data.configured === false || !data.tabs || data.tabs.length === 0) {
      return null;
    }
    return parseServerTabsPayload(data);
  } catch {
    return null;
  }
}

/**
 * Loads ALL tabs/sheets from a Google Sheets URL via `/api/sheets/load` (zero API keys),
 * discovering every sheet tab automatically and parsing all of them into tracks.
 * Falls back to client-side JSONP/CSV if the server route is unavailable.
 */
export async function fetchAllTabsFromSheetLink(rawUrl: string): Promise<MultiSheetLoadResult> {
  const info = inspectSheetUrl(rawUrl);
  if (!info.originalUrl) {
    throw new Error('Please enter a Google Sheets link.');
  }

  // Try server multi-tab discovery first for any Google Sheets URL
  if (info.kind === 'standard' || info.kind === 'published') {
    let serverReached = false;
    try {
      const res = await fetch('/api/sheets/load', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: info.originalUrl }),
      });
      serverReached = true;
      const contentType = res.headers.get('content-type') || '';
      const data = contentType.includes('application/json')
        ? ((await res.json()) as ServerSheetsResponse)
        : ({ error: `Server returned HTTP ${res.status}` } as ServerSheetsResponse);

      if (!res.ok) {
        if (res.status === 400 || res.status === 403) {
          throw new Error(
            data.error ||
              'This Google Sheet could not be read. Make sure it is shared as "Anyone with the link → Viewer".'
          );
        }
        throw new Error(data.error || `Server returned HTTP ${res.status}`);
      }

      return parseServerTabsPayload(data);
    } catch (err) {
      // If server explicitly told us the sheet is private or invalid URL, surface that immediately
      if (
        serverReached &&
        err instanceof Error &&
        /private|Anyone with the link|valid Google Sheets/i.test(err.message)
      ) {
        throw err;
      }
      // Otherwise fall back to client-side JSONP / direct CSV
    }
  }

  // Fallback: single-tab client-side JSONP / direct CSV
  const rows = await fetchRowsFromSheetLink(rawUrl);
  const parsed = parseLokaRows(rows, { sheetTab: 'Sheet 1' });
  return {
    sheetUrl: info.originalUrl,
    sheetTitle: 'Google Sheet',
    tabs: [
      {
        gid: info.gid ?? '0',
        name: 'Sheet 1',
        songCount: parsed.tracks.length,
      },
    ],
    tracks: parsed.tracks,
    favoriteIds: parsed.favoriteIds,
    headerFound: parsed.headerFound,
  };
}

/**
 * RFC-4180 compliant CSV/TSV parser supporting quoted fields, embedded commas,
 * tab-separated clipboard pastes from Google Sheets, and CRLF/LF newlines.
 */
export function parseCsvRows(csvText: string): string[][] {
  const firstLines = csvText.split(/\r?\n/).slice(0, 12).join('\n');
  const tabCount = (firstLines.match(/\t/g) || []).length;
  const commaCount = (firstLines.match(/,/g) || []).length;
  const delimiter = tabCount > commaCount && tabCount >= 3 ? '\t' : ',';

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentCell += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === delimiter) {
        currentRow.push(currentCell.trim());
        currentCell = '';
      } else if (char === '\r' && next === '\n') {
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
        i++;
      } else if (char === '\n' || char === '\r') {
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += char;
      }
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    rows.push(currentRow);
  }

  return rows;
}

export interface ParsedLokaCsvResult {
  tracks: Track[];
  favoriteIds: string[];
  headerFound: boolean;
  totalRowsScanned: number;
}

function parseLyricsText(rawLyrics: string | undefined, fallbackEn: string, fallbackHi: string): LyricLine[] {
  const clean = rawLyrics?.trim();
  if (!clean) {
    return [{ time: 0, en: fallbackEn, hi: fallbackHi }];
  }
  const rawLines = clean
    .split(/\r?\n|\s*\|\s*/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (rawLines.length === 0) {
    return [{ time: 0, en: fallbackEn, hi: fallbackHi }];
  }
  return rawLines.map((line, idx) => {
    const tsMatch = line.match(/^\[?(\d{1,2}:\d{2})\]?\s*(.+)$/);
    if (tsMatch) {
      return {
        time: parseTimestampToSeconds(tsMatch[1]) ?? idx * 14,
        en: tsMatch[2].trim(),
        hi: '',
      };
    }
    return {
      time: idx * 14,
      en: line,
      hi: '',
    };
  });
}

const INVALID_CREDIT_VALUES = new Set([
  '-',
  '—',
  '–',
  'n/a',
  'na',
  'none',
  'nil',
  'unknown',
  'various',
  'various artists',
  'tbd',
  'null',
]);

const BARE_LANGUAGE_NAMES = new Set([
  'english',
  'telugu',
  'hindi',
  'tamil',
  'malayalam',
  'kannada',
  'punjabi',
  'marathi',
  'bengali',
  'gujarati',
  'urdu',
]);

const CANONICAL_CREDIT_ALIASES: Record<string, string> = {
  'a.r. rahman': 'A. R. Rahman',
  'ar rahman': 'A. R. Rahman',
  'a r rahman': 'A. R. Rahman',
  'k.j. yesudas': 'K. J. Yesudas',
  'kj yesudas': 'K. J. Yesudas',
  's.p. balasubrahmanyam': 'S. P. Balasubrahmanyam',
  'sp balasubrahmanyam': 'S. P. Balasubrahmanyam',
  'spb': 'S. P. Balasubrahmanyam',
  'k.s. chithra': 'K. S. Chithra',
  'ks chithra': 'K. S. Chithra',
  'm.m. keeravaani': 'M. M. Keeravaani',
  'mm keeravaani': 'M. M. Keeravaani',
  'm. m. keeravani': 'M. M. Keeravaani',
  's. thaman': 'Thaman S',
  's thaman': 'Thaman S',
  'thaman': 'Thaman S',
  'dsp': 'Devi Sri Prasad',
  'thalapathy vijay': 'Vijay',
  'jr. ntr': 'N. T. Rama Rao Jr.',
  'jr ntr': 'N. T. Rama Rao Jr.',
  'ntr jr': 'N. T. Rama Rao Jr.',
  'ntr': 'N. T. Rama Rao Jr.',
  'allu arjun': 'Allu Arjun',
  'samantha': 'Samantha Ruth Prabhu',
};

function parseCreditList(raw: string | undefined, rejectBareLanguages = false): string[] {
  if (!raw) return [];
  const cleanedRaw = raw.replace(/\b(?:feat\.?|ft\.?|featuring)\b/gi, ',');
  const parts = cleanedRaw.split(/,|&|\/|\+|;/);
  const result: string[] = [];
  const seen = new Set<string>();

  for (const part of parts) {
    let val = part.replace(/\s+/g, ' ').trim();
    if (!val || /^#(N\/A|VALUE!|REF!|NAME\?|ERROR!)/i.test(val)) continue;
    const lower = val.toLowerCase();
    if (INVALID_CREDIT_VALUES.has(lower)) continue;
    if (rejectBareLanguages && BARE_LANGUAGE_NAMES.has(lower)) continue;

    val = CANONICAL_CREDIT_ALIASES[lower] ?? val;
    const dedupeKey = val.toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ');
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    result.push(val);
  }

  return result;
}

function cleanMovieName(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const val = raw.replace(/\s+/g, ' ').trim();
  if (!val || /^#(N\/A|VALUE!|REF!|NAME\?|ERROR!)/i.test(val)) return undefined;
  if (INVALID_CREDIT_VALUES.has(val.toLowerCase())) return undefined;
  return val;
}

export function buildYouTubeTrack(params: {
  title: string;
  artist: string;
  movie?: string;
  language?: string;
  genre?: string;
  mood?: string;
  youtubeUrl?: string;
  videoId?: string;
  audioUrl?: string;
  hookSec?: number;
  lyricsText?: string;
  notes?: string;
  singers?: string[];
  musicDirectors?: string[];
  heroes?: string[];
  heroines?: string[];
  sheetTab?: string;
  idSeed?: string;
}): Track {
  const extractedId =
    extractYouTubeVideoId(params.videoId || '') ||
    extractYouTubeVideoId(params.youtubeUrl || '') ||
    undefined;

  const directAudioUrl =
    extractDirectAudioUrl(params.audioUrl || '') ||
    extractDirectAudioUrl(params.youtubeUrl || '') ||
    undefined;

  const cleanTitle = params.title.trim() || 'Untitled Track';
  const cleanArtist = params.artist.trim() || 'Unknown Artist';
  const cleanMovie = cleanMovieName(params.movie);
  const cleanGenre = params.genre?.trim() || 'Indie / Alt';
  const cleanMood = params.mood?.trim() || 'Chill';
  const cleanLang = params.language?.trim() || undefined;
  // Preserve exact case for 11-char Base64url YouTube Video IDs so distinct videos never collide
  const slug = extractedId
    ? extractedId
    : (params.idSeed || `${cleanTitle}-${cleanArtist}-${Date.now()}`)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

  const movieSlug = cleanMovie
    ? cleanMovie
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'movie'
    : null;

  const ytUrl =
    params.youtubeUrl?.trim() ||
    (extractedId ? `https://www.youtube.com/watch?v=${extractedId}` : undefined);

  return {
    id: `yt-${slug}`,
    title: cleanTitle,
    artistId: `yt-artist-${cleanArtist.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    artistName: cleanArtist,
    albumId: movieSlug ? `sheet-album-movie-${movieSlug}` : 'midnight-echoes-album',
    albumTitle:
      cleanMovie ||
      (params.sheetTab ? `Sheet: ${params.sheetTab}` : 'Personal YouTube Library'),
    durationSec: 210,
    coverUrl: extractedId ? getYouTubeThumbnail(extractedId) : '',
    plays: 'Personal Library',
    moods: cleanMood
      .split(/[/,&]/)
      .map((m) => m.trim())
      .filter(Boolean),
    region: cleanLang || cleanGenre,
    genre: cleanGenre,
    movie: cleanMovie,
    language: cleanLang,
    singers: params.singers && params.singers.length > 0 ? params.singers : undefined,
    musicDirectors:
      params.musicDirectors && params.musicDirectors.length > 0 ? params.musicDirectors : undefined,
    heroes: params.heroes && params.heroes.length > 0 ? params.heroes : undefined,
    heroines: params.heroines && params.heroines.length > 0 ? params.heroines : undefined,
    synthScale: [220, 261.63, 329.63, 392, 440],
    synthTempoMs: 650,
    lyrics: parseLyricsText(
      params.lyricsText,
      params.notes?.trim() || `${cleanTitle} — ${cleanArtist}`,
      params.sheetTab ? `Loaded from ${params.sheetTab}` : 'Personal YouTube Library track'
    ),
    youtubeUrl: ytUrl,
    youtubeVideoId: extractedId,
    audioUrl: directAudioUrl,
    hookSec: params.hookSec,
    notes: params.notes?.trim() || undefined,
    sheetTab: params.sheetTab?.trim() || undefined,
    source: 'youtube',
  };
}

function matchHeaderColumn(cell: string): string | null {
  const c = cell.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!c) return null;

  if (c === 'song title' || c === 'title' || c === 'song' || c === 'track' || c.endsWith('song title')) {
    return 'title';
  }
  if (
    c === 'movie' ||
    c === 'movie name' ||
    c === 'movies' ||
    c === 'film' ||
    c === 'film name' ||
    c === 'cinema' ||
    c === 'album' ||
    c === 'album name' ||
    c === 'soundtrack' ||
    c === 'ost' ||
    c === 'movie / album' ||
    c === 'movie/album' ||
    c.endsWith(' movie') ||
    c.endsWith(' movie name')
  ) {
    return 'movie';
  }
  if (c === 'singer' || c === 'singers' || c === 'vocalist' || c === 'playback singer') {
    return 'singer';
  }
  if (c === 'artist' || c === 'artist name' || c === 'channel' || c.endsWith(' artist')) {
    return 'artist';
  }
  if (c === 'language' || c === 'lang') {
    return 'language';
  }
  if (
    c === 'music director' ||
    c === 'music' ||
    c === 'composer' ||
    c === 'music composer' ||
    c === 'director'
  ) {
    return 'musicDirector';
  }
  if (c === 'hero' || c === 'actor' || c === 'lead actor' || c === 'male lead') {
    return 'hero';
  }
  if (c === 'heroine' || c === 'heroin' || c === 'actress' || c === 'lead actress' || c === 'female lead') {
    return 'heroine';
  }
  if (c === 'genre' || c.endsWith(' genre')) {
    return 'genre';
  }
  if (c === 'mood' || c.endsWith(' mood')) {
    return 'mood';
  }
  if (
    c === 'youtube url' ||
    c === 'youtube link' ||
    c === 'url' ||
    c === 'link' ||
    c.includes('youtube url') ||
    c.includes('youtube link')
  ) {
    return 'url';
  }
  if (c === 'video id' || c === 'videoid' || c === 'youtube id' || c.includes('video id')) {
    return 'videoId';
  }
  if (c === 'play' || c.endsWith(' play')) {
    return 'play';
  }
  if (c === 'favorite' || c === 'favourite' || c === 'liked' || c.includes('favorite')) {
    return 'favorite';
  }
  if (c === 'audio url' || c === 'mp3 url' || c === 'audio link' || c === 'audio') {
    return 'audioUrl';
  }
  if (
    c === 'chorus_time' ||
    c === 'chorus' ||
    c === 'hook' ||
    c === 'hook_time' ||
    c === 'chapter' ||
    c === 'timestamp'
  ) {
    return 'hook';
  }
  if (c === 'lyrics' || c === 'lyric' || c.endsWith(' lyrics')) {
    return 'lyrics';
  }
  if (c === 'notes' || c === 'note' || c.endsWith(' notes')) {
    return 'notes';
  }
  return null;
}

/**
 * Parses a 2D array of spreadsheet rows into LOKA YouTube tracks.
 * Handles the LokaMusic Personal YouTube Library template (header on row 8, col B),
 * standard row-1 tables, merged gviz headers, and fallback URL scanning.
 */
export function parseLokaRows(
  rows: string[][],
  options?: { sheetTab?: string }
): ParsedLokaCsvResult {
  const sheetTab = options?.sheetTab;
  let headerRowIdx = -1;
  const colMap: Record<string, number> = {};

  for (let r = 0; r < Math.min(rows.length, 30); r++) {
    const tempMap: Record<string, number> = {};
    rows[r].forEach((rawCell, idx) => {
      const key = matchHeaderColumn(rawCell);
      if (key && tempMap[key] === undefined) {
        tempMap[key] = idx;
      }
    });

    // Require at least (title or url or videoId) AND at least 2 recognized columns
    const recognizedCount = Object.keys(tempMap).length;
    if (
      recognizedCount >= 2 &&
      (tempMap.title !== undefined || tempMap.url !== undefined || tempMap.videoId !== undefined)
    ) {
      headerRowIdx = r;
      Object.assign(colMap, tempMap);
      break;
    }
  }

  const tracks: Track[] = [];
  const favoriteIds: string[] = [];

  if (headerRowIdx !== -1) {
    for (let r = headerRowIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      const rawTitle = colMap.title !== undefined ? (row[colMap.title] ?? '') : '';
      const title = /^#(N\/A|VALUE!|REF!|NAME\?|ERROR!)/i.test(rawTitle) ? '' : rawTitle;
      const movieCell = colMap.movie !== undefined ? (row[colMap.movie] ?? '') : '';
      const artist = colMap.artist !== undefined ? (row[colMap.artist] ?? '') : '';
      const language = colMap.language !== undefined ? (row[colMap.language] ?? '') : '';
      const genre = colMap.genre !== undefined ? (row[colMap.genre] ?? '') : '';
      const mood = colMap.mood !== undefined ? (row[colMap.mood] ?? '') : '';
      const youtubeUrl = colMap.url !== undefined ? (row[colMap.url] ?? '') : '';
      const videoId = colMap.videoId !== undefined ? (row[colMap.videoId] ?? '') : '';
      const playCell = colMap.play !== undefined ? (row[colMap.play] ?? '') : '';
      const favRaw = colMap.favorite !== undefined ? (row[colMap.favorite] ?? '') : '';
      const audioUrlCell = colMap.audioUrl !== undefined ? (row[colMap.audioUrl] ?? '') : '';
      const hookCell = colMap.hook !== undefined ? (row[colMap.hook] ?? '') : '';
      const lyricsCell = colMap.lyrics !== undefined ? (row[colMap.lyrics] ?? '') : '';
      const notes = colMap.notes !== undefined ? (row[colMap.notes] ?? '') : '';
      const singerCell = colMap.singer !== undefined ? (row[colMap.singer] ?? '') : '';
      const directorCell =
        colMap.musicDirector !== undefined ? (row[colMap.musicDirector] ?? '') : '';
      const heroCell = colMap.hero !== undefined ? (row[colMap.hero] ?? '') : '';
      const heroineCell = colMap.heroine !== undefined ? (row[colMap.heroine] ?? '') : '';

      // Also scan any cell in the row for a YouTube link if url & videoId are empty
      let fallbackUrl = youtubeUrl || playCell;
      if (!extractYouTubeVideoId(fallbackUrl) && !extractYouTubeVideoId(videoId)) {
        const foundCell = row.find((cell) => /youtu\.?be/i.test(cell));
        if (foundCell) fallbackUrl = foundCell;
      }

      const directAudio =
        extractDirectAudioUrl(audioUrlCell) ||
        extractDirectAudioUrl(fallbackUrl) ||
        row.map((c) => extractDirectAudioUrl(c)).find(Boolean) ||
        '';

      // Skip empty template rows (e.g., rows containing only FALSE or side genre breakdown)
      if (!title && !extractYouTubeVideoId(fallbackUrl) && !extractYouTubeVideoId(videoId) && !directAudio) {
        continue;
      }

      const parsedSingers = parseCreditList(singerCell || artist, false);
      const parsedDirectors = parseCreditList(directorCell, true);
      const parsedHeroes = parseCreditList(heroCell, true);
      const parsedHeroines = parseCreditList(heroineCell, true);

      const track = buildYouTubeTrack({
        title: title || `YouTube Track ${tracks.length + 1}`,
        artist: artist || singerCell || 'YouTube Artist',
        movie: movieCell || undefined,
        language,
        genre,
        mood,
        youtubeUrl: fallbackUrl,
        videoId,
        audioUrl: directAudio || undefined,
        hookSec: parseTimestampToSeconds(hookCell),
        lyricsText: lyricsCell || undefined,
        notes,
        singers: parsedSingers,
        musicDirectors: parsedDirectors,
        heroes: parsedHeroes,
        heroines: parsedHeroines,
        sheetTab,
        idSeed: `${sheetTab || 'sheet'}-${r}-${title}-${videoId || fallbackUrl || directAudio}`,
      });

      tracks.push(track);

      if (['true', 'yes', '1', '★', '❤️', 'checked'].includes(favRaw.toLowerCase())) {
        favoriteIds.push(track.id);
      }
    }

    return {
      tracks,
      favoriteIds,
      headerFound: true,
      totalRowsScanned: Math.max(0, rows.length - headerRowIdx - 1),
    };
  }

  // Fallback: even if no standard header row exists, extract any row containing a YouTube URL
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    const urlCol = row.findIndex((cell) => Boolean(extractYouTubeVideoId(cell) && /youtu\.?be/i.test(cell)));
    if (urlCol === -1) continue;

    const url = row[urlCol];
    const nonUrlTexts = row.filter(
      (cell, idx) => idx !== urlCol && cell.trim().length > 0 && !/^(true|false|\d+)$/i.test(cell.trim())
    );
    const track = buildYouTubeTrack({
      title: nonUrlTexts[0] || `YouTube Track ${tracks.length + 1}`,
      artist: nonUrlTexts[1] || 'YouTube Artist',
      genre: nonUrlTexts[2] || 'Indie / Alt',
      mood: nonUrlTexts[3] || 'Chill',
      youtubeUrl: url,
      sheetTab,
      idSeed: `${sheetTab || 'sheet'}-${r}-${url}`,
    });
    tracks.push(track);
  }

  return {
    tracks,
    favoriteIds,
    headerFound: tracks.length > 0,
    totalRowsScanned: rows.length,
  };
}

export function parseLokaCsv(
  csvText: string,
  options?: { sheetTab?: string }
): ParsedLokaCsvResult {
  return parseLokaRows(parseCsvRows(csvText), options);
}

function escapeCsvCell(val: string): string {
  if (val.includes(',') || val.includes('"') || val.includes('\n')) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

/**
 * Exports the user's YouTube library back into the exact LokaMusic Google Sheets CSV format.
 */
export function exportLokaCsv(tracks: Track[], likedIds: string[]): string {
  const uniqueArtists = new Set(tracks.map((t) => t.artistName.toLowerCase())).size;
  const favCount = tracks.filter((t) => likedIds.includes(t.id)).length;
  const genreCounts: Record<string, number> = {
    Pop: 0,
    Rock: 0,
    'Hip-Hop': 0,
    Electronic: 0,
    'Indie / Alt': 0,
    'Lo-Fi / Chill': 0,
  };

  const allGenreCounts: Record<string, number> = {};
  for (const t of tracks) {
    allGenreCounts[t.genre] = (allGenreCounts[t.genre] || 0) + 1;
    if (t.genre in genreCounts) {
      genreCounts[t.genre] += 1;
    }
  }

  const topGenreEntry = Object.entries(allGenreCounts).sort((a, b) => b[1] - a[1])[0];
  const topGenre = topGenreEntry ? topGenreEntry[0] : '—';

  const lines: string[] = [
    ',,,,,,,,,,,',
    ',LokaMusic — Personal YouTube Library,,,,,,,,,,',
    ',,,,,,,,,,,',
    ',Total Songs,,Unique Artists,,Favorites,,Top Genre,,,Genre,Songs',
    `,${tracks.length},,${uniqueArtists},,${favCount},,${escapeCsvCell(topGenre)},,,Pop,${genreCounts.Pop}`,
    `,,,,,,,,,,Rock,${genreCounts.Rock}`,
    `,,,,,,,,,,Hip-Hop,${genreCounts['Hip-Hop']}`,
    `,Song Title,Artist,Genre,Mood,YouTube URL,Video ID,Play,Favorite,Notes,Electronic,${genreCounts.Electronic}`,
  ];

  const sideGenres = [
    ['Indie / Alt', genreCounts['Indie / Alt']],
    ['Lo-Fi / Chill', genreCounts['Lo-Fi / Chill']],
  ];

  const rowCount = Math.max(tracks.length, sideGenres.length);
  for (let i = 0; i < rowCount; i++) {
    const t = tracks[i];
    const side = sideGenres[i];
    const sideCols = side ? `${side[0]},${side[1]}` : ',';

    if (t) {
      const isFav = likedIds.includes(t.id) ? 'TRUE' : 'FALSE';
      const url = t.youtubeUrl || (t.youtubeVideoId ? `https://www.youtube.com/watch?v=${t.youtubeVideoId}` : '');
      const row = [
        '',
        escapeCsvCell(t.title),
        escapeCsvCell(t.artistName),
        escapeCsvCell(t.genre),
        escapeCsvCell(t.moods[0] || ''),
        escapeCsvCell(url),
        escapeCsvCell(t.youtubeVideoId || ''),
        url ? 'Play' : '',
        isFav,
        escapeCsvCell(t.notes || ''),
      ].join(',');
      lines.push(`${row},${sideCols}`);
    } else {
      lines.push(`,,,,,,,,,,${sideCols}`);
    }
  }

  return lines.join('\r\n');
}
