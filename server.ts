import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import { MultiplayerServerManager } from './server/multiplayerServer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function bootstrap() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  const mpManager = new MultiplayerServerManager();
  mpManager.start();

  const allowedHosts = new Set<string>(['localhost', '127.0.0.1']);
  const allowedOrigins = new Set<string>();
  const registerAllowed = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    try {
      const parsed = new URL(trimmed.includes('://') ? trimmed : `https://${trimmed}`);
      allowedHosts.add(parsed.hostname.toLowerCase());
      allowedOrigins.add(parsed.origin.toLowerCase());
    } catch {
      allowedHosts.add(trimmed.toLowerCase());
    }
  };
  if (process.env.APP_URL) registerAllowed(process.env.APP_URL);
  if (process.env.ALLOWED_ORIGINS) {
    for (const entry of process.env.ALLOWED_ORIGINS.split(',')) {
      registerAllowed(entry);
    }
  }

  const isOriginAllowed = (origin: string, reqHostRaw?: string, fwdHostRaw?: string): boolean => {
    try {
      const parsed = new URL(origin);
      const originHostname = parsed.hostname.toLowerCase();
      const fwdHost = fwdHostRaw?.split(',')[0]?.trim().split(':')[0]?.toLowerCase() || '';
      const reqHost = (reqHostRaw || '').split(':')[0].toLowerCase();
      return (
        allowedOrigins.has(parsed.origin.toLowerCase()) ||
        allowedHosts.has(originHostname) ||
        (fwdHost !== '' && originHostname === fwdHost) ||
        (reqHost !== '' && originHostname === reqHost) ||
        originHostname.endsWith('.run.app')
      );
    } catch {
      return false;
    }
  };

  // Allow cross-origin calls to REST endpoints from configured frontend origins (e.g. Vercel)
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && isOriginAllowed(origin, req.headers.host, req.headers['x-forwarded-host'] as string | undefined)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // REST endpoint for active rooms listing
  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: mpManager.listRooms() });
  });

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  const server = http.createServer(app);

  // WebSocket server on the same port (/ws path)
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 4096,
    verifyClient: ({ req }, done) => {
      const origin = req.headers.origin;
      if (!origin) {
        done(true);
        return;
      }
      const ok = isOriginAllowed(
        origin,
        req.headers.host,
        req.headers['x-forwarded-host'] as string | undefined
      );
      if (ok) {
        done(true);
      } else {
        done(false, 403, 'Invalid origin');
      }
    },
  });

  wss.on('connection', (ws) => {
    mpManager.handleConnection(ws);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
