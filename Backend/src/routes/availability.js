import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';
import { must } from '../lib/db.js';
import { notFound } from '../lib/httpError.js';
import { eachDay, monthBounds, todayISO } from '../lib/dates.js';
import { findProfilesByIds, toUserLite } from '../lib/profiles.js';
import { isoDate, month, parse } from '../lib/validate.js';
import { assertUuid, requirePm } from '../middleware/projectAccess.js';
import { listMemberRows } from '../services/projects.js';
import { toMembers } from '../services/serialize.js';

// ปฏิทินทีมของโปรเจกต์ (/api/projects/:projectId): วันหยุดของสมาชิก (/availability) และโน้ตของ PM (/notes)
const router = Router({ mergeParams: true });

// แปลงแถวโน้ตเป็นรูปแบบ API
const toNote = (row, profiles) => ({
  id: row.id,
  day: row.day,
  note: row.note,
  createdBy: toUserLite(profiles.get(row.created_by)),
  createdAt: row.created_at,
});

// GET /availability?month=2026-09 — ตารางวันหยุดของทั้งทีมในเดือนนั้น พร้อมโน้ตบนปฏิทิน
router.get('/availability', async (req, res) => {
  const today = todayISO();
  const m = parse(z.object({ month: month.default(today.slice(0, 7)) }), req.query).month;
  const { from, to } = monthBounds(m);
  const pid = req.project.id;

  const [memberRows, offRows, noteRows] = await Promise.all([
    listMemberRows(pid),
    supabaseAdmin.from('unavailable_days').select('user_id, day').eq('project_id', pid).gte('day', from).lte('day', to).then(must),
    supabaseAdmin
      .from('calendar_notes')
      .select('id, day, note, created_by, created_at')
      .eq('project_id', pid)
      .or(`day.is.null,and(day.gte.${from},day.lte.${to})`)
      .order('day', { nullsFirst: true })
      .order('created_at')
      .then(must),
  ]);
  const profiles = await findProfilesByIds([...memberRows.map((r) => r.user_id), ...noteRows.map((n) => n.created_by)]);

  res.json({
    month: m,
    today,
    days: eachDay(from, to),
    members: toMembers(memberRows, profiles).map((user) => ({
      user,
      offDates: offRows.filter((o) => o.user_id === user.id).map((o) => o.day).sort(),
    })),
    notes: noteRows.map((n) => toNote(n, profiles)),
  });
});

// PUT /availability/me  { date, off } — ตั้ง/ยกเลิกวันหยุด แต่ละคนแก้ได้แค่ของตัวเอง
router.put('/availability/me', async (req, res) => {
  const body = parse(z.object({ date: isoDate, off: z.boolean({ error: 'off must be true or false.' }) }), req.body);
  const key = { project_id: req.project.id, user_id: req.user.id, day: body.date };
  if (body.off) {
    must(await supabaseAdmin.from('unavailable_days').upsert(key, { onConflict: 'project_id,user_id,day', ignoreDuplicates: true }));
  } else {
    must(
      await supabaseAdmin
        .from('unavailable_days')
        .delete()
        .eq('project_id', key.project_id)
        .eq('user_id', key.user_id)
        .eq('day', key.day),
    );
  }
  res.json({ date: body.date, off: body.off });
});

// POST /notes  { note, day? } — PM ปักโน้ตบนปฏิทิน ถ้าไม่ระบุวันจะเป็นโน้ตทั่วไป
router.post('/notes', requirePm, async (req, res) => {
  const body = parse(
    z.object({
      note: z.string().trim().min(1, 'Please write a note.').max(300, 'Notes can be at most 300 characters.'),
      day: isoDate.nullable().optional(),
    }),
    req.body,
  );
  const row = must(
    await supabaseAdmin
      .from('calendar_notes')
      .insert({ project_id: req.project.id, day: body.day ?? null, note: body.note, created_by: req.user.id })
      .select('id, day, note, created_by, created_at')
      .single(),
  );
  res.status(201).json(toNote(row, await findProfilesByIds([row.created_by])));
});

// DELETE /notes/:noteId — ลบโน้ต (PM เท่านั้น)
router.delete('/notes/:noteId', requirePm, async (req, res) => {
  assertUuid(req.params.noteId, 'Note');
  const deleted = must(
    await supabaseAdmin
      .from('calendar_notes')
      .delete()
      .eq('project_id', req.project.id)
      .eq('id', req.params.noteId)
      .select('id'),
  );
  if (!deleted.length) throw notFound('Note not found.');
  res.status(204).end();
});

export default router;
