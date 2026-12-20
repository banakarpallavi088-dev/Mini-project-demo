import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { initSchema } from './server/db.js';
import { seedDatabaseIfEmpty } from './server/seed.js';
import { registerApiRoutes } from './server/routes.js';

async function startServer() {
  initSchema();
  seedDatabaseIfEmpty();

  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true, limit: '5mb' }));

  // Serve uploaded user photos securely
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  // Register all API routes
  registerApiRoutes(app);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Waste to Worth server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
