import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { supabaseAdmin } from './lib/supabase.js';
import authRoutes from './routes/auth.js';

const app = express();
const PORT = Number(process.env.PORT) || 4000;
process.env.CLIENT_ORIGIN ||= 'http://localhost:5173';

app.use(cors({ origin: process.env.CLIENT_ORIGIN }));
app.use(express.json({ limit: '100kb' }));

// Also checks that Supabase is reachable and schema.sql has been run.
app.get('/api/health', async (_req, res) => {
  const { error } = await supabaseAdmin.from('profiles').select('id', { head: true, count: 'exact' });
  if (error) {
    return res.status(503).json({ ok: false, supabase: error.message });
  }
  res.json({ ok: true, supabase: 'connected' });
});

app.use('/api/auth', authRoutes);

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

app.listen(PORT, () => {
  console.log(`DueIt API listening on http://localhost:${PORT}`);
});
