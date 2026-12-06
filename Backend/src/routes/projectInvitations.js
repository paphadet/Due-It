import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';
import { must } from '../lib/db.js';
import { badRequest, conflict, notFound } from '../lib/httpError.js';
import { findProfileById, findProfilesByIds, toUserLite } from '../lib/profiles.js';
import { id, parse } from '../lib/validate.js';
import { assertUuid, requirePm } from '../middleware/projectAccess.js';
import { INVITATION_COLUMNS, invitationState, inviteToProject, resendInvitation } from '../services/invitations.js';

// เส้นทาง /api/projects/:projectId/invitations: จัดการคำเชิญของโปรเจกต์ (PM เท่านั้น)
const router = Router({ mergeParams: true });
router.use(requirePm);

// แปลงแถวคำเชิญเป็นรูปแบบที่ส่งกลับใน API
function toPendingInvitation(inv, profiles) {
  return {
    id: inv.id,
    user: toUserLite(profiles.get(inv.invitee_id)),
    email: inv.email,
    invitedBy: toUserLite(profiles.get(inv.invited_by)),
    createdAt: inv.created_at,
    expiresAt: inv.expires_at,
    state: invitationState(inv),
  };
}

// GET / — คำเชิญที่ยังรอคำตอบ (รวมที่หมดอายุแล้ว เพื่อให้กดส่งใหม่ได้)
router.get('/', async (req, res) => {
  const rows = must(
    await supabaseAdmin
      .from('project_invitations')
      .select(INVITATION_COLUMNS)
      .eq('project_id', req.project.id)
      .eq('status', 'pending')
      .order('created_at', { ascending: false }),
  );
  const profiles = await findProfilesByIds(rows.flatMap((r) => [r.invitee_id, r.invited_by]));
  res.json(rows.map((r) => toPendingInvitation(r, profiles)));
});

const inviteSchema = z.object({
  userIds: z.array(id).max(50).default([]),
  emails: z.array(z.email({ error: 'One of the emails is not valid.' })).max(50).default([]),
});

// POST /  { userIds?, emails? } → { sent, errors }
// เชิญคนเข้าโปรเจกต์ด้วย user id หรืออีเมล
router.post('/', async (req, res) => {
  const body = parse(inviteSchema, req.body);
  if (!body.userIds.length && !body.emails.length) throw badRequest('Choose at least one person to invite.');
  const inviter = await findProfileById(req.user.id);
  const result = await inviteToProject({ project: req.project, inviter, userIds: body.userIds, emails: body.emails });
  res.status(result.sent.length ? 201 : 200).json(result);
});

// หาคำเชิญที่ยังรอคำตอบ ถ้าตอบไปแล้วจะตอบ 409
async function loadPending(req) {
  assertUuid(req.params.invitationId, 'Invitation');
  const inv = must(
    await supabaseAdmin
      .from('project_invitations')
      .select(INVITATION_COLUMNS)
      .eq('id', req.params.invitationId)
      .eq('project_id', req.project.id)
      .maybeSingle(),
  );
  if (!inv) throw notFound('Invitation not found.');
  if (inv.status !== 'pending') throw conflict(`This invitation was already ${inv.status}.`);
  return inv;
}

// POST /:invitationId/resend — ส่งใหม่ด้วยลิงก์ใหม่ และเริ่มนับอายุ 7 วันใหม่
router.post('/:invitationId/resend', async (req, res) => {
  const inv = await loadPending(req);
  const inviter = await findProfileById(req.user.id);
  const { invitation, emailed } = await resendInvitation({ invitation: inv, project: req.project, inviter });
  const profiles = await findProfilesByIds([invitation.invitee_id, invitation.invited_by]);
  res.json({ invitation: toPendingInvitation(invitation, profiles), emailed });
});

// DELETE /:invitationId — ยกเลิกคำเชิญ
router.delete('/:invitationId', async (req, res) => {
  const inv = await loadPending(req);
  must(
    await supabaseAdmin
      .from('project_invitations')
      .update({ status: 'cancelled', responded_at: new Date().toISOString() })
      .eq('id', inv.id),
  );
  res.status(204).end();
});

export default router;
