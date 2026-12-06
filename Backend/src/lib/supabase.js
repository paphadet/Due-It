// Supabase client ที่ฝั่งเซิร์ฟเวอร์ใช้คุยกับฐานข้อมูลและ Supabase Auth
import { createClient } from '@supabase/supabase-js';

const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY } = process.env;

// ถ้าไม่ได้ตั้งค่า Supabase ใน .env ให้หยุดเซิร์ฟเวอร์ทันที
const missing = Object.entries({ SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY })
  .filter(([, v]) => !v)
  .map(([k]) => k);
if (missing.length) {
  console.error(`Missing ${missing.join(', ')} in Backend/.env (see .env.example).`);
  process.exit(1);
}

// เซิร์ฟเวอร์ไม่เก็บ session ไว้เอง
const serverAuth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

// client แอดมิน (ใช้ secret key): ข้าม RLS ได้ ใช้อ่าน/เขียนฐานข้อมูลและตรวจ access token
// ห้ามเรียก signIn/signUp กับตัวนี้ ไม่งั้น session ของผู้ใช้คนเดียวจะติดไปกับทุก request
export const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: serverAuth });

// สร้าง client ใหม่ทุกครั้งที่สมัคร/เข้าสู่ระบบ/รีเฟรช token เพื่อไม่ให้ session ปนกันระหว่าง request
export function createAuthClient() {
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: serverAuth });
}
