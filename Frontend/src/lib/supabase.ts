import { createClient } from '@supabase/supabase-js';

// Used only for "Sign in with Google". Everything else goes through the
// DueIT backend. The OAuth session is copied into our own token store and
// then removed from sessionStorage (see AuthCallback).

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const OAUTH_STORAGE_KEY = 'dueit-oauth';

export const oauthClient =
  url && key
    ? createClient(url, key, {
        auth: {
          flowType: 'pkce',
          persistSession: true,
          autoRefreshToken: false,
          detectSessionInUrl: false,
          storageKey: OAUTH_STORAGE_KEY,
          storage: window.sessionStorage,
        },
      })
    : null;

export function clearOAuthStorage() {
  for (const k of Object.keys(window.sessionStorage)) {
    if (k.startsWith(OAUTH_STORAGE_KEY)) window.sessionStorage.removeItem(k);
  }
}
