import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { supabaseAdmin } from './lib/supabase.js';
import apiRoutes from './routes/index.js';
import { errorHandler } from './middleware/errorHandler.js';

/**
 * Checks that Supabase is reachable and that schema.sql has been run.
 * Returns null when everything is fine, otherwise a message for the developer.
 * (A HEAD request would not do: PostgREST answers a missing table with a
 * body-less 404 that supabase-js does not report as an error.)
 */
export async function databaseProblem() {
  for (const table of ['profiles', 'projects', 'notifications']) {
    const { error } = await supabaseAdmin.from(table).select('id').limit(1);
    if (error?.code === 'PGRST205' || error?.code === '42P01') {
      return `Table public.${table} is missing. Run Backend/supabase/schema.sql in the Supabase SQL Editor of the project in SUPABASE_URL.`;
    }
    if (error) return error.message || 'Could not reach Supabase.';
  }
  return null;
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: config.clientOrigin }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', async (_req, res) => {
    const problem = await databaseProblem();
    if (problem) return res.status(503).json({ ok: false, supabase: problem });
    res.json({ ok: true, supabase: 'connected' });
  });

  app.use('/api', apiRoutes);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));
  app.use(errorHandler);
  return app;
}

// Vercel runs the default export of src/app.js as one serverless function.
// Locally, src/server.js starts it with app.listen().
export default createApp();
