import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { supabaseAdmin } from './lib/supabase.js';
import apiRoutes from './routes/index.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: config.clientOrigin }));
  app.use(express.json({ limit: '100kb' }));

  // Also checks that Supabase is reachable and schema.sql has been run.
  app.get('/api/health', async (_req, res) => {
    const { error } = await supabaseAdmin.from('projects').select('id', { head: true, count: 'exact' });
    if (error) {
      return res.status(503).json({ ok: false, supabase: error.message });
    }
    res.json({ ok: true, supabase: 'connected' });
  });

  app.use('/api', apiRoutes);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));
  app.use(errorHandler);
  return app;
}
