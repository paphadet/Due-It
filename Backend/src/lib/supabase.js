import { createClient } from '@supabase/supabase-js';

const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY } = process.env;

const missing = Object.entries({ SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY })
  .filter(([, v]) => !v)
  .map(([k]) => k);
if (missing.length) {
  console.error(`Missing ${missing.join(', ')} in Backend/.env (see .env.example).`);
  process.exit(1);
}

// The server never keeps a session of its own.
const serverAuth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

/**
 * Admin client (secret key): bypasses RLS. Used for profile lookups and
 * verifying access tokens. Never call signIn/signUp on it, or it would
 * hold one user's session for every request.
 */
export const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: serverAuth });

/** A fresh client per sign-up / sign-in / refresh call, so sessions never leak between requests. */
export function createAuthClient() {
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: serverAuth });
}
