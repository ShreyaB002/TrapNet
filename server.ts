import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import { verifySessionToken } from './server/auth.ts';
import { initializeDatabase } from './server/db.ts';
import { registerEventBroadcaster } from './server/engine.ts';
import { createApiRouter } from './server/routes.ts';

async function startServer(): Promise<void> {
  initializeDatabase();

  const app = express();
  const port = Number(process.env.PORT || 3000);

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });
  const authenticatedClients = new Set<WebSocket>();

  wss.on('connection', (ws, req) => {
    try {
      const reqUrl = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
      const token = reqUrl.searchParams.get('token') || '';
      const user = verifySessionToken(token);
      if (!user) {
        ws.close(4001, 'Unauthorized WebSocket connection');
        return;
      }
      authenticatedClients.add(ws);
      ws.send(
        JSON.stringify({
          type: 'connected',
          payload: { serverTime: new Date().toISOString() },
        })
      );

      ws.on('close', () => {
        authenticatedClients.delete(ws);
      });
      ws.on('error', () => {
        authenticatedClients.delete(ws);
      });
    } catch {
      ws.close(4001, 'Invalid WebSocket handshake');
    }
  });

  function broadcast(type: string, payload: unknown): void {
    const serialized = JSON.stringify({ type, payload });
    for (const client of authenticatedClients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(serialized);
      }
    }
  }

  registerEventBroadcaster((type, payload) => {
    broadcast(type, payload);
  });

  app.use('/api', createApiRouter(broadcast));

  // Global API error handler — prevents leaking raw stack traces or [object Object]
  app.use('/api', (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const message = err instanceof Error ? err.message : 'An unexpected server error occurred.';
    res.status(500).json({ error: message });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vitePromise = createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server },
      },
      appType: 'spa',
    });

    vitePromise.catch((err) => {
      console.error('Failed to initialize Vite dev middleware:', err);
      process.exit(1);
    });

    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(port, '0.0.0.0', () => {
    console.log(`TrapNet server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TrapNet server:', err);
  process.exit(1);
});
