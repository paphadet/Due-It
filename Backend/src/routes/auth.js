// เส้นทาง /api/auth: สมัคร, เข้าสู่ระบบ, รีเฟรช token, ออกจากระบบ และรีเซ็ตรหัสผ่าน
// ใช้ Supabase Auth จัดการบัญชี อีเมลยืนยันและอีเมลรีเซ็ตรหัสผ่าน Supabase เป็นคนส่งเอง (ไม่ผ่าน lib/mailer.js)
import { Router } from 'express';
import { config } from '../config.js';
import { createAuthClient, supabaseAdmin } from '../lib/supabase.js';
import { findProfileById, findProfileByUsername, toPublicUser } from '../lib/profiles.js';
import { requireAuth } from '../middleware/requireAuth.js';

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,30}$/;
const str = (v) => (typeof v === 'string' ? v : '');

// แปลง session ของ Supabase เป็น token ที่ส่งให้ frontend
function sessionPayload(session) {
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresAt: session.expires_at,
  };
}

// POST /api/auth/register  { username, email, password }
// สมัครสมาชิกใหม่และสร้างบัญชีผู้ใช้ใน Supabase Auth และฐานข้อมูลโปรไฟล์
router.post('/register', async (req, res, next) => {
  try {
    const username = str(req.body?.username).trim();
    const email = str(req.body?.email).trim().toLowerCase();
    const password = str(req.body?.password);

    if (!USERNAME_RE.test(username)) {
      return res.status(400).json({
        field: 'username',
        error: 'Username must be 3–30 characters: letters, numbers, . _ -',
      });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ field: 'email', error: 'Please enter a valid email.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ field: 'password', error: 'Password must be at least 8 characters.' });
    }
    if (await findProfileByUsername(username)) {
      return res.status(409).json({ field: 'username', error: 'That username is taken.' });
    }
    // สร้างบัญชีผู้ใช้ใน Supabase Auth และส่งอีเมลยืนยัน
    const { data, error } = await createAuthClient().auth.signUp({
      email,
      password,
      options: {
        data: { username },
        emailRedirectTo: `${config.clientOrigin}/sign-in`,
      },
    });

    if (error) {
      if (error.code === 'user_already_exists' || error.code === 'email_exists') {
        return res.status(409).json({ field: 'email', error: 'An account with that email already exists.' });
      }
      if (error.code === 'weak_password') {
        return res.status(400).json({ field: 'password', error: error.message });
      }
      if (error.code === 'over_email_send_rate_limit') {
        return res.status(429).json({ error: 'Too many sign-up emails sent. Please try again later.' });
      }
      return res.status(400).json({ error: error.message });
    }

    // ถ้าเปิดยืนยันอีเมลไว้ Supabase จะไม่ตอบ error ตรงๆ ว่าอีเมลนี้มีบัญชีแล้ว
    // แต่จะคืน user ที่ไม่มี identities มาแทน
    if (data.user && data.user.identities?.length === 0) {
      return res.status(409).json({ field: 'email', error: 'An account with that email already exists.' });
    }

    // ยังไม่มี session แปลว่าต้องไปกดยืนยันอีเมลก่อน
    if (!data.session) {
      return res.status(201).json({ needsConfirmation: true, email });
    }

    const profile = await findProfileById(data.user.id);
    res.status(201).json({ ...sessionPayload(data.session), user: toPublicUser(data.user, profile) });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login  { identifier, password }
// เข้าสู่ระบบด้วย username หรืออีเมล + รหัสผ่าน
router.post('/login', async (req, res, next) => {
  try {
    const identifier = str(req.body?.identifier).trim();
    const password = str(req.body?.password);
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Please enter your username/email and password.' });
    }

    const invalid = () => res.status(401).json({ error: 'Incorrect username/email or password.' });

    let email = identifier.toLowerCase();
    if (!identifier.includes('@')) {
      const profile = await findProfileByUsername(identifier);
      if (!profile) return invalid();
      email = profile.email;
    }

    const { data, error } = await createAuthClient().auth.signInWithPassword({ email, password });
    if (error) {
      if (error.code === 'email_not_confirmed') {
        return res.status(403).json({ error: 'Please confirm your email first. Check your inbox for the link.' });
      }
      if (error.code === 'invalid_credentials') return invalid();
      return res.status(error.status || 400).json({ error: error.message });
    }

    const profile = await findProfileById(data.user.id);
    res.json({ ...sessionPayload(data.session), user: toPublicUser(data.user, profile) });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/refresh  { refreshToken }
// แลก refresh token เป็น session ใหม่ (ตอน access token หมดอายุ)
router.post('/refresh', async (req, res, next) => {
  try {
    const refreshToken = str(req.body?.refreshToken);
    if (!refreshToken) return res.status(400).json({ error: 'Missing refresh token.' });

    const { data, error } = await createAuthClient().auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.session) {
      return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }
    res.json(sessionPayload(data.session));
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
// ดึงข้อมูลผู้ใช้ปัจจุบัน
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const profile = await findProfileById(req.user.id);
    res.json({ user: toPublicUser(req.user, profile) });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout
// ออกจากระบบ: ยกเลิก refresh token ของ session นี้ใน Supabase
router.post('/logout', requireAuth, async (req, res, next) => {
  try {
    await supabaseAdmin.auth.admin.signOut(req.accessToken, 'local');
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/forgot-password  { email }
// ส่งอีเมลรีเซ็ตรหัสผ่านไปยังผู้ใช้
// ตอบ 204 เสมอ เพื่อไม่ให้รู้ว่าอีเมลนี้มีบัญชีอยู่หรือเปล่า
router.post('/forgot-password', async (req, res) => {
  const email = str(req.body?.email).trim().toLowerCase();
  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ field: 'email', error: 'Please enter a valid email.' });
  }
  const { error } = await createAuthClient().auth.resetPasswordForEmail(email, {
    redirectTo: `${config.clientOrigin}/reset-password`,
  });
  if (error?.code === 'over_email_send_rate_limit') {
    return res.status(429).json({ error: 'Too many emails sent. Please try again later.' });
  }
  if (error) console.warn('Password reset email failed:', error.message);
  res.status(204).end();
});

// POST /api/auth/reset-password  { password }
// ตั้งรหัสผ่านใหม่ โดยใช้ access token จากลิงก์ในอีเมลรีเซ็ต (Authorization: Bearer <token>)
router.post('/reset-password', requireAuth, async (req, res) => {
  const password = str(req.body?.password);
  if (password.length < 8) {
    return res.status(400).json({ field: 'password', error: 'Password must be at least 8 characters.' });
  }
  const { error } = await supabaseAdmin.auth.admin.updateUserById(req.user.id, { password });
  if (error) {
    if (error.code === 'weak_password' || error.code === 'same_password') {
      return res.status(400).json({ field: 'password', error: error.message });
    }
    throw error;
  }
  res.status(204).end();
});

export default router;
