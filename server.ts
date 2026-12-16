import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createRentmateApiRouter } from './api/rentmateApi.ts';

/**
 * ============================================================================
 * RENTMATE PAKISTAN — BACKEND ENTRY POINT (server.ts)
 * ============================================================================
 * Starts the Express backend server on port 3000:
 *  - Mounts REST API endpoints from ./api/rentmateApi.ts under /api/*
 *  - Serves Vite dev middleware in development or built dist/ files in production
 * ============================================================================
 */
async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Parse JSON payloads (up to 2MB for compressed item photos)
  app.use(express.json({ limit: '2mb' }));

  // Mount all RentMate REST API routes under /api
  app.use('/api', createRentmateApiRouter());

  // Mount Vite frontend middleware (dev) or static build (production)
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RentMate API & Web Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
