const MAX_TABS = 20;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2MB per tab
const FETCH_TIMEOUT_MS = 9_000;

export interface DiscoveredTab {
  gid: string;
  name: string;
}

export interface ParsedSheetInput {
  kind: 'standard' | 'published';
  id: string;
  requestedGid?: string;
}

export interface LoadedSheetPayload {
  configured: true;
  sheetUrl: string;
  sheetTitle: string;
  tabCount: number;
  tabs: Array<{
    gid: string;
    name: string;
    csv: string;
  }>;
}

export type SheetLoadOutcome =
  | { ok: true; status: 200; data: LoadedSheetPayload }
  | { ok: false; status: 400 | 403 | 502; error: string };

export function parseAllowedGoogleSheetUrl(rawInput: string): ParsedSheetInput | null {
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

  const pubMatch = parsed.pathname.match(/^\/spreadsheets\/d\/e\/(2PACX-[a-zA-Z0-9_-]{10,160})(?:\/|$)/);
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

async function fetchGoogleText(url: string): Promise<{ text: string; status: number; isPrivate: boolean }> {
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
  if (lowerHead.includes('accounts.google.com/servicelogin') || lowerHead.includes('google docs - sign in')) {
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

export async function loadAllGoogleSheetTabs(rawUrl: string): Promise<SheetLoadOutcome> {
  try {
    const sheet = parseAllowedGoogleSheetUrl(rawUrl);
    if (!sheet) {
      return {
        ok: false,
        status: 400,
        error: 'Please enter a valid Google Sheets link (https://docs.google.com/spreadsheets/d/...).',
      };
    }

    const htmlUrl =
      sheet.kind === 'standard'
        ? `https://docs.google.com/spreadsheets/d/${sheet.id}/htmlview`
        : `https://docs.google.com/spreadsheets/d/e/${sheet.id}/pubhtml`;

    const htmlResult = await fetchGoogleText(htmlUrl);
    if (htmlResult.isPrivate) {
      return {
        ok: false,
        status: 403,
        error:
          'This Google Sheet is private. Click Share → General access → "Anyone with the link" (Viewer) and try again.',
      };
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
      return {
        ok: false,
        status: 403,
        error:
          'Could not read sheet rows. Ensure the Google Sheet is shared as "Anyone with the link → Viewer" or published to the web.',
      };
    }

    const canonicalUrl =
      sheet.kind === 'standard'
        ? `https://docs.google.com/spreadsheets/d/${sheet.id}/edit`
        : `https://docs.google.com/spreadsheets/d/e/${sheet.id}/pubhtml`;

    return {
      ok: true,
      status: 200,
      data: {
        configured: true,
        sheetUrl: canonicalUrl,
        sheetTitle,
        tabCount: results.length,
        tabs: results,
      },
    };
  } catch {
    return {
      ok: false,
      status: 502,
      error: 'Could not reach Google Sheets right now. Please try again in a moment.',
    };
  }
}
