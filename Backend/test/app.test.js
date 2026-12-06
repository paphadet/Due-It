// เทสต์ HTTP ของแอป โดยไม่ต้องต่อ Supabase จริง
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';

// แอปต้องมีค่า Supabase ถึงจะโหลดได้ เลยใส่ค่าหลอกไว้ (เทสต์พวกนี้ไม่ได้เรียก Supabase จริง)
process.env.SUPABASE_URL ||= 'http://127.0.0.1:9';
process.env.SUPABASE_PUBLISHABLE_KEY ||= 'test';
process.env.SUPABASE_SECRET_KEY ||= 'test';

const { createApp } = await import('../src/app.js');

let server;
let base;

before(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(() => server.close());

const call = (path, options = {}) =>
  fetch(`${base}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });

test('every data route needs a bearer token', async () => {
  for (const [method, path] of [
    ['GET', '/projects'],
    ['POST', '/projects'],
    ['GET', '/projects/aaaaaaaa-0000-4000-8000-000000000001/dashboard'],
    ['GET', '/tasks/follow-up'],
    ['GET', '/meetings'],
    ['GET', '/calendar'],
    ['GET', '/notifications/unread-count'],
    ['GET', '/invitations'],
    ['PATCH', '/users/me'],
  ]) {
    const res = await call(path, { method });
    assert.equal(res.status, 401, `${method} ${path}`);
    assert.deepEqual(await res.json(), { error: 'Not signed in.' });
  }
});

test('auth input is validated before Supabase is called', async () => {
  let res = await call('/auth/register', { method: 'POST', body: JSON.stringify({ username: 'ab', email: 'x', password: '1' }) });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).field, 'username');

  res = await call('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email: 'nope' }) });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).field, 'email');

  res = await call('/auth/login', { method: 'POST', body: '{bad json' });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, 'The request body is not valid JSON.');
});
