import { supabaseAdmin } from './supabase.js';

const COLUMNS = 'id, username, email, created_at';

export async function findProfileByUsername(username) {
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select(COLUMNS)
    .eq('username_key', username.trim().toLowerCase())
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function findProfileById(id) {
  const { data, error } = await supabaseAdmin.from('profiles').select(COLUMNS).eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

/** Shape sent to the frontend. Falls back to auth data if the profile row is missing. */
export function toPublicUser(authUser, profile) {
  return {
    id: authUser.id,
    username: profile?.username ?? authUser.user_metadata?.username ?? authUser.email,
    email: profile?.email ?? authUser.email,
    createdAt: profile?.created_at ?? authUser.created_at,
  };
}
