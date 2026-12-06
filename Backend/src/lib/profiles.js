// ค้นหาโปรไฟล์ผู้ใช้ และแปลงเป็นรูปแบบที่ส่งกลับใน API
import { supabaseAdmin } from './supabase.js';
import { must, unique } from './db.js';

export const PROFILE_COLUMNS =
  'id, username, email, display_name, job_title, avatar_emoji, avatar_url, created_at';

// หาโปรไฟล์จาก username (ไม่สนตัวพิมพ์เล็ก/ใหญ่)
export async function findProfileByUsername(username) {
  return must(
    await supabaseAdmin
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('username_key', username.trim().toLowerCase())
      .maybeSingle(),
  );
}

export async function findProfileById(id) {
  return must(await supabaseAdmin.from('profiles').select(PROFILE_COLUMNS).eq('id', id).maybeSingle());
}

// คืน Map ของ id → โปรไฟล์ (ข้าม null และ id ที่ซ้ำ)
export async function findProfilesByIds(ids) {
  const wanted = unique(ids);
  if (!wanted.length) return new Map();
  const rows = must(await supabaseAdmin.from('profiles').select(PROFILE_COLUMNS).in('id', wanted));
  return new Map(rows.map((p) => [p.id, p]));
}

export async function findProfilesByEmails(emails) {
  const wanted = unique(emails.map((e) => e.trim().toLowerCase()));
  if (!wanted.length) return [];
  return must(await supabaseAdmin.from('profiles').select(PROFILE_COLUMNS).in('email', wanted));
}

// ชื่อที่ใช้แสดง: display_name ก่อน ถ้าไม่มีใช้ username
export const displayName = (p) => p?.display_name || p?.username || 'Someone';

// ข้อมูลผู้ใช้แบบย่อ ที่ใช้ในทุก response ของ API
export function toUserLite(p) {
  if (!p) return null;
  return {
    id: p.id,
    username: p.username,
    displayName: displayName(p),
    jobTitle: p.job_title ?? null,
    avatarEmoji: p.avatar_emoji ?? null,
    avatarUrl: p.avatar_url ?? null,
  };
}

// ข้อมูลของผู้ใช้ที่ล็อกอินอยู่ ถ้าไม่มีแถวโปรไฟล์จะใช้ข้อมูลจาก Supabase Auth แทน
export function toPublicUser(authUser, profile) {
  const username = profile?.username ?? authUser.user_metadata?.username ?? authUser.email;
  return {
    id: authUser.id,
    username,
    email: profile?.email ?? authUser.email,
    displayName: profile?.display_name || username,
    jobTitle: profile?.job_title ?? null,
    avatarEmoji: profile?.avatar_emoji ?? null,
    avatarUrl: profile?.avatar_url ?? null,
    createdAt: profile?.created_at ?? authUser.created_at,
  };
}
