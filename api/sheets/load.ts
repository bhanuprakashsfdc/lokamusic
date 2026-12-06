import type { IncomingMessage, ServerResponse } from 'node:http';
import { loadAllGoogleSheetTabs } from '../../lib/googleSheetLoader';

interface VercelReq extends IncomingMessage {
  body?: unknown;
}

interface VercelRes extends ServerResponse {
  status?: (code: number) => VercelRes;
  json?: (payload: unknown) => void;
}

function sendJson(res: VercelRes, statusCode: number, payload: unknown): void {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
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
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const rawUrl = await readBodyUrl(req);
  const outcome = await loadAllGoogleSheetTabs(rawUrl);

  if (!outcome.ok) {
    sendJson(res, outcome.status, { error: outcome.error });
    return;
  }

  sendJson(res, 200, outcome.data);
}
