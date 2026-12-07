import type { IncomingMessage, ServerResponse } from 'node:http';

const MAX_TABS = 20;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 9_000;

interface DiscoveredTab {
  gid: string;
  name: string;
}

interface ParsedSheetInput {
  kind: 'standard' | 'published';
  id: string;
  requestedGid?: string;
}

interface VercelReq extends IncomingMessage {
  body?: unknown;
}

interface VercelRes extends ServerResponse {
  status?: (code: number) => VercelRes;
  json?: (payload: unknown) => void;
}

function sendJson(res: VercelRes, statusCode: number, payload: unknown): void {
  res.setHeader('Cache-Control', 'no-store');
  if (typeof res.status === 'function') {
    const nextRes = res.status(statusCode);
    if (typeof nextRes.json === 'function') {
      nextRes.json(payload);
      return;
    }
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function parseAllowedGoogleSheetUrl(rawInput: string): ParsedSheetInput | null {
  let trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  if (!/^https?:\/\//i.test(trimmed) && trimmed.startsWith('docs.google.com/')) {
    trimmed = `https://${trimmed}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' || parsed.hostname !== 'docs.google.com') {
    return null;
  }

  const gidFromQuery = parsed.searchParams.get('gid');
  const gidFromHash = parsed.hash.match(/gid=(\d+)/)?.[1];
  const requestedGid =
    gidFromQuery && /^\d+$/.test(gidFromQuery)
      ? gidFromQuery
      : gidFromHash && /^\d+$/.test(gidFromHash)
      ? gidFromHash
      : undefined;

  const pubMatch = parsed.pathname.match(
    /^\/spreadsheets\/d\/e\/(2PACX-[a-zA-Z0-9_-]{10,160})(?:\/|$)/
  );
  if (pubMatch) {
    return { kind: 'published', id: pubMatch[1], requestedGid };
  }

  const stdMatch = parsed.pathname.match(/^\/spreadsheets\/d\/([a-zA-Z0-9_-]{10,120})(?:\/|$)/);
  if (stdMatch && stdMatch[1] !== 'e') {
    return { kind: 'standard', id: stdMatch[1], requestedGid };
  }

  return null;
}

function isAllowedGoogleFinalUrl(finalUrl: string): { ok: boolean; isLoginRedirect: boolean } {
  try {
    const u = new URL(finalUrl);
    if (u.protocol !== 'https:') return { ok: false, isLoginRedirect: false };
    if (u.hostname === 'accounts.google.com') {
      return { ok: false, isLoginRedirect: true };
    }
    const allowed =
      u.hostname === 'docs.google.com' ||
      u.hostname.endsWith('.googleusercontent.com') ||
      u.hostname.endsWith('.google.com');
    return { ok: allowed, isLoginRedirect: false };
  } catch {
    return { ok: false, isLoginRedirect: false };
  }
}

async function fetchGoogleText(
  url: string
): Promise<{ text: string; status: number; isPrivate: boolean }> {
  const res = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; LokaMusicSheetReader/1.0)',
      Accept: 'text/csv,text/html,text/plain;q=0.9,*/*;q=0.8',
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });

  const check = isAllowedGoogleFinalUrl(res.url);
  if (check.isLoginRedirect) {
    return { text: '', status: 403, isPrivate: true };
  }
  if (!check.ok) {
    throw new Error('Blocked unexpected redirect destination');
  }
  if (!res.ok) {
    return { text: '', status: res.status, isPrivate: res.status === 401 || res.status === 403 };
  }

  const text = await res.text();
  if (text.length > MAX_RESPONSE_BYTES) {
    return { text: text.slice(0, MAX_RESPONSE_BYTES), status: res.status, isPrivate: false };
  }

  const lowerHead = text.slice(0, 600).toLowerCase();
  if (
    lowerHead.includes('accounts.google.com/servicelogin') ||
    lowerHead.includes('google docs - sign in')
  ) {
    return { text: '', status: 403, isPrivate: true };
  }

  return { text, status: res.status, isPrivate: false };
}

function decodeJsAndHtmlString(input: string): string {
  return input
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\x([0-9a-fA-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\(["'\\/])/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTabsFromHtml(html: string): { title: string; tabs: DiscoveredTab[] } {
  const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
  const title = titleMatch
    ? decodeJsAndHtmlString(titleMatch[1]).replace(/\s*-\s*Google Sheets$/i, '').trim()
    : 'Google Sheet';

  const tabs: DiscoveredTab[] = [];
  const seen = new Set<string>();

  const pushTab = (gid: string, name: string) => {
    const cleanGid = gid.trim();
    if (!/^\d+$/.test(cleanGid) || seen.has(cleanGid)) return;
    seen.add(cleanGid);
    tabs.push({
      gid: cleanGid,
      name: decodeJsAndHtmlString(name) || `Sheet ${tabs.length + 1}`,
    });
  };

  const pushRegex = /items\.push\(\s*\{([\s\S]*?)\}\s*\)/g;
  let match: RegExpExecArray | null;
  while ((match = pushRegex.exec(html)) !== null) {
    const block = match[1];
    const nameMatch = block.match(/name\s*:\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)')/);
    const gidMatch = block.match(/gid\s*:\s*["']?(\d+)["']?/);
    if (gidMatch) {
      const rawName = nameMatch?.[1] ?? nameMatch?.[2] ?? '';
      pushTab(gidMatch[1], rawName);
    }
  }

  if (tabs.length === 0) {
    const liRegex = /id=["']sheet-button-(\d+)["'][^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/gi;
    while ((match = liRegex.exec(html)) !== null) {
      const cleanLabel = match[2].replace(/<[^>]+>/g, '');
      pushTab(match[1], cleanLabel);
    }
  }

  return { title, tabs: tabs.slice(0, MAX_TABS) };
}

function looksLikeHtml(text: string): boolean {
  const t = text.trimStart().slice(0, 80).toLowerCase();
  return t.startsWith('<!doctype html') || t.startsWith('<html');
}

async function fetchTabCsv(
  sheet: ParsedSheetInput,
  tab: DiscoveredTab,
  isSingleTab: boolean
): Promise<string> {
  if (sheet.kind === 'standard') {
    const exportUrl = `https://docs.google.com/spreadsheets/d/${sheet.id}/export?format=csv&gid=${tab.gid}`;
    const exp = await fetchGoogleText(exportUrl);
    if (!exp.isPrivate && exp.status === 200 && exp.text.trim() && !looksLikeHtml(exp.text)) {
      return exp.text;
    }

    const gvizUrl = `https://docs.google.com/spreadsheets/d/${sheet.id}/gviz/tq?tqx=out:csv&headers=0&gid=${tab.gid}`;
    const gviz = await fetchGoogleText(gvizUrl);
    if (!gviz.isPrivate && gviz.status === 200 && gviz.text.trim() && !looksLikeHtml(gviz.text)) {
      return gviz.text;
    }
    return '';
  }

  const pubTabUrl = `https://docs.google.com/spreadsheets/d/e/${sheet.id}/pub?output=csv&gid=${tab.gid}&single=true`;
  const pubTab = await fetchGoogleText(pubTabUrl);
  if (!pubTab.isPrivate && pubTab.status === 200 && pubTab.text.trim() && !looksLikeHtml(pubTab.text)) {
    return pubTab.text;
  }

  if (isSingleTab) {
    const pubDefaultUrl = `https://docs.google.com/spreadsheets/d/e/${sheet.id}/pub?output=csv`;
    const pubDefault = await fetchGoogleText(pubDefaultUrl);
    if (
      !pubDefault.isPrivate &&
      pubDefault.status === 200 &&
      pubDefault.text.trim() &&
      !looksLikeHtml(pubDefault.text)
    ) {
      return pubDefault.text;
    }
  }

  return '';
}

async function readBodyUrl(req: VercelReq): Promise<string> {
  if (req.body && typeof req.body === 'object' && 'url' in req.body) {
    const val = (req.body as Record<string, unknown>).url;
    return typeof val === 'string' ? val : '';
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body) as { url?: unknown };
      return typeof parsed.url === 'string' ? parsed.url : '';
    } catch {
      return '';
    }
  }

  return await new Promise<string>((resolve) => {
    let raw = '';
    req.on('data', (chunk: Buffer | string) => {
      raw += chunk.toString();
      if (raw.length > 32 * 1024) {
        req.destroy();
        resolve('');
      }
    });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(raw) as { url?: unknown };
        resolve(typeof parsed.url === 'string' ? parsed.url : '');
      } catch {
        resolve('');
      }
    });
    req.on('error', () => resolve(''));
  });
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  const method = req.method ?? 'GET';
  if (method !== 'GET' && method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const envDefaultUrl = (
    process.env.GOOGLE_SHEET_URL ||
    process.env.VITE_GOOGLE_SHEET_URL ||
    ''
  ).trim();

  const requestedUrl = method === 'POST' ? (await readBodyUrl(req)).trim() : '';
  const targetUrl = requestedUrl || envDefaultUrl;

  if (!targetUrl) {
    if (method === 'GET') {
      sendJson(res, 200, { configured: false, tabs: [] });
      return;
    }
    sendJson(res, 400, {
      error: 'Please enter a valid Google Sheets link (https://docs.google.com/spreadsheets/d/...).',
    });
    return;
  }

  try {
    const sheet = parseAllowedGoogleSheetUrl(targetUrl);
    if (!sheet) {
      sendJson(res, 400, {
        error: 'Please enter a valid Google Sheets link (https://docs.google.com/spreadsheets/d/...).',
      });
      return;
    }

    const htmlUrl =
      sheet.kind === 'standard'
        ? `https://docs.google.com/spreadsheets/d/${sheet.id}/htmlview`
        : `https://docs.google.com/spreadsheets/d/e/${sheet.id}/pubhtml`;

    const htmlResult = await fetchGoogleText(htmlUrl);
    if (htmlResult.isPrivate) {
      sendJson(res, 403, {
        error:
          'This Google Sheet is private. Click Share → General access → "Anyone with the link" (Viewer) and try again.',
      });
      return;
    }

    let sheetTitle = 'Google Sheet';
    let tabs: DiscoveredTab[] = [];

    if (htmlResult.status === 200 && htmlResult.text) {
      const extracted = extractTabsFromHtml(htmlResult.text);
      sheetTitle = extracted.title;
      tabs = extracted.tabs;
    }

    if (tabs.length === 0) {
      tabs = [{ gid: sheet.requestedGid ?? '0', name: sheetTitle || 'Sheet 1' }];
    }

    const isSingleTab = tabs.length === 1;
    const results = await Promise.all(
      tabs.map(async (tab) => {
        const csv = await fetchTabCsv(sheet, tab, isSingleTab);
        return {
          gid: tab.gid,
          name: tab.name,
          csv,
        };
      })
    );

    const nonEmptyTabs = results.filter((t) => t.csv.trim().length > 0);
    if (nonEmptyTabs.length === 0) {
      sendJson(res, 403, {
        error:
          'Could not read sheet rows. Ensure the Google Sheet is shared as "Anyone with the link → Viewer" or published to the web.',
      });
      return;
    }

    const canonicalUrl =
      sheet.kind === 'standard'
        ? `https://docs.google.com/spreadsheets/d/${sheet.id}/edit`
        : `https://docs.google.com/spreadsheets/d/e/${sheet.id}/pubhtml`;

    sendJson(res, 200, {
      configured: true,
      sheetUrl: canonicalUrl,
      sheetTitle,
      tabCount: results.length,
      tabs: results,
    });
  } catch {
    sendJson(res, 502, {
      error: 'Could not reach Google Sheets right now. Please try again in a moment.',
    });
  }
}
