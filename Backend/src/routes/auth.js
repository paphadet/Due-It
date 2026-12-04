import { Router } from 'express';
import { config } from '../config.js';
import { createAuthClient, supabaseAdmin } from '../lib/supabase.js';
import { findProfileById, findProfileByUsername, toPublicUser } from '../lib/profiles.js';
import { requireAuth } from '../middleware/requireAuth.js';

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,30}$/;
const str = (v) => (typeof v === 'string' ? v : '');

function sessionPayload(session) {
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresAt: session.expires_at,
  };
}

// POST /api/auth/register  { username, email, password }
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

    // With email confirmation on, Supabase hides existing accounts by
    // returning a user with no identities instead of an error.
    if (data.user && data.user.identities?.length === 0) {
      return res.status(409).json({ field: 'email', error: 'An account with that email already exists.' });
    }

    if (!data.session) {
      return res.status(201).json({ needsConfirmation: true, email });
    }

    const profile = await findProfileById(data.user.id);
    res.status(201).json({ ...sessionPayload(data.session), user: toPublicUser(data.user, profile) });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login  { identifier, password }  — identifier is username or email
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

// POST /api/auth/refresh  { refreshToken }  — swap a refresh token for a new session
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

// GET /api/auth/me  — current user from the bearer token
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const profile = await findProfileById(req.user.id);
    res.json({ user: toPublicUser(req.user, profile) });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout  — revokes the session's refresh token in Supabase
router.post('/logout', requireAuth, async (req, res, next) => {
  try {
    await supabaseAdmin.auth.admin.signOut(req.accessToken, 'local');
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/forgot-password  { email }
// Always 204, so the response does not reveal whether the email has an account.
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
// Authorization: Bearer <access token from the reset link>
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
