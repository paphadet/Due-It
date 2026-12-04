import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';
import { must } from '../lib/db.js';
import { conflict, forbidden, notFound } from '../lib/httpError.js';
import { findProfilesByIds } from '../lib/profiles.js';
import { parse } from '../lib/validate.js';
import { assertUuid, requirePm } from '../middleware/projectAccess.js';
import { listMemberRows } from '../services/projects.js';
import { toMember, toMembers } from '../services/serialize.js';
import { OPEN_STATUSES } from '../services/stats.js';

// Mounted at /api/projects/:projectId/members
const router = Router({ mergeParams: true });

router.get('/', async (req, res) => {
  const rows = await listMemberRows(req.project.id);
  res.json(toMembers(rows, await findProfilesByIds(rows.map((r) => r.user_id))));
});

async function loadTarget(req) {
  assertUuid(req.params.userId, 'Member');
  const rows = await listMemberRows(req.project.id);
  const target = rows.find((r) => r.user_id === req.params.userId);
  if (!target) throw notFound('Member not found.');
  const pmCount = rows.filter((r) => r.role === 'pm').length;
  return { target, isLastPm: target.role === 'pm' && pmCount === 1 };
}

// PATCH /:userId  { role } — PM only
router.patch('/:userId', requirePm, async (req, res) => {
  const { role } = parse(z.object({ role: z.enum(['pm', 'member'], { error: 'Role must be pm or member.' }) }), req.body);
  const { target, isLastPm } = await loadTarget(req);
  if (isLastPm && role !== 'pm') throw conflict('A project needs at least one project manager.');
  must(
    await supabaseAdmin
      .from('project_members')
      .update({ role })
      .eq('project_id', req.project.id)
      .eq('user_id', target.user_id),
  );
  const profiles = await findProfilesByIds([target.user_id]);
  res.json(toMember(profiles.get(target.user_id), role));
});

// DELETE /:userId — PM removes someone, or a member leaves
router.delete('/:userId', async (req, res) => {
  const leaving = req.params.userId === req.user.id;
  if (!leaving && !req.isPm) throw forbidden('Only the project manager can remove members.');
  const { target, isLastPm } = await loadTarget(req);
  if (isLastPm) throw conflict('A project needs at least one project manager. Make someone else PM first.');

  const pid = req.project.id;
  const uid = target.user_id;
  // Their open work goes back to the PM to reassign.
  await Promise.all([
    supabaseAdmin
      .from('tasks')
      .update({ assignee_id: null })
      .eq('project_id', pid)
      .eq('assignee_id', uid)
      .in('status', OPEN_STATUSES)
      .then(must),
    supabaseAdmin.from('milestones').update({ owner_id: null }).eq('project_id', pid).eq('owner_id', uid).then(must),
    supabaseAdmin.from('unavailable_days').delete().eq('project_id', pid).eq('user_id', uid).then(must),
  ]);
  must(await supabaseAdmin.from('project_members').delete().eq('project_id', pid).eq('user_id', uid));
  res.status(204).end();
});

export default router;
