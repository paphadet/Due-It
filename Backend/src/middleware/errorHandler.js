import { HttpError } from '../lib/httpError.js';

// Postgres error codes surfaced by Supabase.
const PG_MESSAGES = {
  23505: [409, 'That already exists.'],
  23503: [400, 'A linked item does not exist any more.'],
  23514: [400, 'Some values are out of range.'],
  '22P02': [400, 'Some values have the wrong format.'],
};

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.field && { field: err.field }) });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body is not valid JSON.' });
  }
  const pg = PG_MESSAGES[err?.code];
  if (pg) {
    console.warn(`Database rejected a write (${err.code}): ${err.message}`);
    return res.status(pg[0]).json({ error: pg[1] });
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
}
