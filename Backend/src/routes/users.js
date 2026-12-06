// เส้นทาง /api/users: รายชื่อคนที่ทำงานด้วย และแก้ไขโปรไฟล์ของตัวเอง
import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';
import { must, unique } from '../lib/db.js';
import { findProfileById, findProfilesByIds, toPublicUser, toUserLite } from '../lib/profiles.js';
import { optionalText, parse } from '../lib/validate.js';

const router = Router();

// GET /api/users/collaborators
// คนที่อยู่โปรเจกต์เดียวกับเรา ใช้เป็นรายการให้ติ๊กเลือกตอนเชิญเข้าทีม (คนอื่นเชิญด้วยอีเมล)
router.get('/collaborators', async (req, res) => {
  const mine = must(await supabaseAdmin.from('project_members').select('project_id').eq('user_id', req.user.id));
  if (!mine.length) return res.json([]);
  const rows = must(
    await supabaseAdmin
      .from('project_members')
      .select('user_id')
      .in(
        'project_id',
        mine.map((m) => m.project_id),
      ),
  );
  const ids = unique(rows.map((r) => r.user_id)).filter((id) => id !== req.user.id);
  const profiles = await findProfilesByIds(ids);
  const users = [...profiles.values()].map(toUserLite).sort((a, b) => a.displayName.localeCompare(b.displayName));
  res.json(users);
});

const profileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'Please enter your name.')
    .max(40, 'Name can be at most 40 characters.')
    .optional(),
  jobTitle: optionalText(40, 'Position'),
  avatarEmoji: z
    .string()
    .trim()
    .max(16, 'Pick a single emoji.')
    .transform((v) => v || null)
    .nullable()
    .optional(),
});

// PATCH /api/users/me  { displayName?, jobTitle?, avatarEmoji? }
// แก้ไขโปรไฟล์ของตัวเอง
router.patch('/me', async (req, res) => {
  const body = parse(profileSchema, req.body);
  const update = {};
  if (body.displayName !== undefined) update.display_name = body.displayName;
  if (body.jobTitle !== undefined) update.job_title = body.jobTitle;
  if (body.avatarEmoji !== undefined) update.avatar_emoji = body.avatarEmoji;
  if (Object.keys(update).length) {
    must(await supabaseAdmin.from('profiles').update(update).eq('id', req.user.id));
  }
  const profile = await findProfileById(req.user.id);
  res.json({ user: toPublicUser(req.user, profile) });
});

export default router;
