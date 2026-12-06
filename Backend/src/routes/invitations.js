import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabase.js';
import { must } from '../lib/db.js';
import { HttpError, conflict, forbidden, notFound } from '../lib/httpError.js';
import { displayName, findProfileById, findProfilesByIds, toUserLite } from '../lib/profiles.js';
import { assertUuid } from '../middleware/projectAccess.js';
import { INVITATION_COLUMNS, hashToken, invitationState, isExpired } from '../services/invitations.js';
import { notify } from '../services/notifications.js';
import { pmIds } from '../services/projects.js';
import { projectRef } from '../services/serialize.js';

// เส้นทาง /api/invitations: ฝั่งคนที่ถูกเชิญ (ดู ตอบรับ หรือปฏิเสธคำเชิญ)
const router = Router();

// รวมข้อมูลโปรเจกต์และคนเชิญ ไว้แสดงในหน้าคำเชิญ
async function describe(inv) {
  const [project, profiles] = await Promise.all([
    supabaseAdmin.from('projects').select('id, name, short_name, client').eq('id', inv.project_id).maybeSingle().then(must),
    findProfilesByIds([inv.invited_by]),
  ]);
  return {
    id: inv.id,
    project: project ? { ...projectRef(project), client: project.client } : null,
    invitedBy: toUserLite(profiles.get(inv.invited_by)),
    email: inv.email,
    state: invitationState(inv),
    createdAt: inv.created_at,
    expiresAt: inv.expires_at,
  };
}

// GET /api/invitations — คำเชิญของเราที่ยังตอบได้ (ยังไม่หมดอายุ)
router.get('/', async (req, res) => {
  const rows = must(
    await supabaseAdmin
      .from('project_invitations')
      .select(INVITATION_COLUMNS)
      .eq('invitee_id', req.user.id)
      .eq('status', 'pending')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false }),
  );
  res.json(await Promise.all(rows.map(describe)));
});

// GET /api/invitations/lookup/:token — หน้าที่เปิดจากลิงก์ในอีเมลเชิญ
// ต้องล็อกอินด้วยบัญชีที่ถูกเชิญเท่านั้น
router.get('/lookup/:token', async (req, res) => {
  const inv = must(
    await supabaseAdmin
      .from('project_invitations')
      .select(INVITATION_COLUMNS)
      .eq('token_hash', hashToken(req.params.token))
      .maybeSingle(),
  );
  if (!inv) throw notFound('This invitation link is not valid. It may have been replaced by a newer one.');
  if (inv.invitee_id !== req.user.id) {
    throw forbidden(`This invitation was sent to ${inv.email}. Sign in with that account to answer it.`);
  }
  res.json(await describe(inv));
});

// หาคำเชิญของเราที่ยังรอคำตอบและยังไม่หมดอายุ
async function loadMine(req) {
  assertUuid(req.params.id, 'Invitation');
  const inv = must(
    await supabaseAdmin.from('project_invitations').select(INVITATION_COLUMNS).eq('id', req.params.id).maybeSingle(),
  );
  if (!inv || inv.invitee_id !== req.user.id) throw notFound('Invitation not found.');
  if (inv.status !== 'pending') throw conflict(`You already ${inv.status === 'accepted' ? 'accepted' : 'answered'} this invitation.`);
  if (isExpired(inv)) throw new HttpError(410, 'This invitation has expired. Ask the project manager to send a new one.');
  return inv;
}

// บันทึกคำตอบ (accepted / declined)
async function respond(inv, userId, status) {
  const now = new Date().toISOString();
  must(await supabaseAdmin.from('project_invitations').update({ status, responded_at: now }).eq('id', inv.id));
  // ทำเครื่องหมายว่าแจ้งเตือนของคำเชิญนี้อ่านแล้ว
  must(
    await supabaseAdmin
      .from('notifications')
      .update({ read_at: now })
      .eq('invitation_id', inv.id)
      .eq('user_id', userId)
      .is('read_at', null),
  );
}

// POST /api/invitations/:id/accept
// ตอบรับ: เข้าเป็นสมาชิกของโปรเจกต์ แล้วแจ้งเตือน PM
router.post('/:id/accept', async (req, res) => {
  const inv = await loadMine(req);
  must(
    await supabaseAdmin
      .from('project_members')
      .upsert(
        { project_id: inv.project_id, user_id: req.user.id, role: 'member' },
        { onConflict: 'project_id,user_id', ignoreDuplicates: true },
      ),
  );
  await respond(inv, req.user.id, 'accepted');

  const [me, project] = await Promise.all([
    findProfileById(req.user.id),
    supabaseAdmin.from('projects').select('id, name').eq('id', inv.project_id).single().then(must),
  ]);
  await notify(await pmIds(inv.project_id), {
    actorId: req.user.id,
    type: 'invitation_accepted',
    projectId: inv.project_id,
    message: `${displayName(me)} joined ${project.name}`,
  });
  res.json({ projectId: inv.project_id });
});

// POST /api/invitations/:id/decline
// ปฏิเสธคำเชิญ
router.post('/:id/decline', async (req, res) => {
  const inv = await loadMine(req);
  await respond(inv, req.user.id, 'declined');
  res.status(204).end();
});

export default router;
