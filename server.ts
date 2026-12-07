import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAllGoogleSheetTabs } from './lib/googleSheetLoader.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/sheets/load', async (_req, res) => {
    const envUrl = (
      process.env.GOOGLE_SHEET_URL ||
      process.env.VITE_GOOGLE_SHEET_URL ||
      ''
    ).trim();
    if (!envUrl) {
      res.json({ configured: false, tabs: [] });
      return;
    }
    const outcome = await loadAllGoogleSheetTabs(envUrl);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.data);
  });

  app.post('/api/sheets/load', async (req, res) => {
    const requestedUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    const envUrl = (
      process.env.GOOGLE_SHEET_URL ||
      process.env.VITE_GOOGLE_SHEET_URL ||
      ''
    ).trim();
    const rawUrl = requestedUrl || envUrl;
    const outcome = await loadAllGoogleSheetTabs(rawUrl);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.data);
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr =
      process.env.DISABLE_HMR === 'true' ||
      Boolean(process.env.APP_URL) ||
      Boolean(process.env.K_SERVICE);
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('App build not found');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`LOKA server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
