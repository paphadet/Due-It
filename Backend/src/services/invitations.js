// ระบบคำเชิญเข้าโปรเจกต์: สร้าง token, ส่งอีเมลเชิญ และแจ้งเตือนในแอป
import { createHash, randomBytes } from 'node:crypto';
import { supabaseAdmin } from '../lib/supabase.js';
import { must, unique } from '../lib/db.js';
import { config } from '../config.js';
import { escapeHtml, sendMail } from '../lib/mailer.js';
import { displayName, findProfilesByEmails, findProfilesByIds, toUserLite } from '../lib/profiles.js';
import { notify } from './notifications.js';

export const INVITATION_COLUMNS =
  'id, project_id, invitee_id, email, invited_by, status, expires_at, responded_at, created_at';

const INVITE_DAYS = 7;

// ฐานข้อมูลเก็บแค่ hash ของ token ส่วน token จริงอยู่ในลิงก์อีเมลเท่านั้น
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');

function newToken() {
  const token = randomBytes(24).toString('base64url');
  return { token, hash: hashToken(token) };
}

export const isExpired = (inv) => inv.status === 'pending' && new Date(inv.expires_at) < new Date();

// สถานะของคำเชิญ: pending | accepted | declined | cancelled | expired
// ("expired" ไม่ได้เก็บในฐานข้อมูล แต่คิดจาก expires_at)
export const invitationState = (inv) => (isExpired(inv) ? 'expired' : inv.status);

const expiresAt = () => new Date(Date.now() + INVITE_DAYS * 86_400_000).toISOString();

// ส่งอีเมลเชิญพร้อมลิงก์ ถ้าส่งไม่สำเร็จจะคืน false แต่ไม่ทำให้ request ล้ม
async function sendInvitationEmail({ to, inviterName, project, token }) {
  const link = `${config.clientOrigin}/invitations/${token}`;
  const subject = `${inviterName} invited you to "${project.name}" on DueIT`;
  const text = [
    `${inviterName} invited you to join the project "${project.name}" on DueIT.`,
    '',
    `Accept or decline the invitation here (sign in with ${to}):`,
    link,
    '',
    `This link expires in ${INVITE_DAYS} days.`,
  ].join('\n');
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;color:#333;max-width:480px">
      <h2 style="color:#2c64af;margin:0 0 16px">You're invited to a project</h2>
      <p><strong>${escapeHtml(inviterName)}</strong> invited you to join
         <strong>${escapeHtml(project.name)}</strong> on DueIT.</p>
      <p style="margin:24px 0">
        <a href="${escapeHtml(link)}"
           style="background:#2c64af;color:#fff;padding:10px 24px;border-radius:999px;text-decoration:none">
          View invitation
        </a>
      </p>
      <p style="font-size:13px;color:#666">Sign in with ${escapeHtml(to)} to accept.
         This link expires in ${INVITE_DAYS} days.</p>
    </div>`;
  try {
    return await sendMail({ to, subject, text, html });
  } catch (err) {
    console.error(`Could not send the invitation email to ${to}:`, err.message);
    return false;
  }
}

// เชิญบัญชีที่มีอยู่แล้ว (ด้วย user id หรืออีเมล) เข้าโปรเจกต์
// คืน { sent: [...], errors: [{ target, error }] } ถ้าเชิญบางคนไม่สำเร็จ คนอื่นก็ยังได้คำเชิญตามปกติ
export async function inviteToProject({ project, inviter, userIds = [], emails = [] }) {
  const sent = [];
  const errors = [];
  const inviterName = displayName(inviter);

  const wantedEmails = unique(emails.map((e) => e.trim().toLowerCase()));
  const [byEmail, byId] = await Promise.all([findProfilesByEmails(wantedEmails), findProfilesByIds(userIds)]);

  // อีเมลหรือ id ที่หาบัญชีไม่เจอ
  for (const email of wantedEmails) {
    if (!byEmail.some((p) => p.email.toLowerCase() === email)) {
      errors.push({ target: email, error: 'No DueIT account uses this email.' });
    }
  }
  for (const userId of unique(userIds)) {
    if (!byId.has(userId)) errors.push({ target: userId, error: 'User not found.' });
  }

  const candidates = new Map([...byEmail, ...byId.values()].map((p) => [p.id, p]));
  if (!candidates.size) return { sent, errors };

  const ids = [...candidates.keys()];
  const [memberRows, pendingRows] = await Promise.all([
    supabaseAdmin.from('project_members').select('user_id').eq('project_id', project.id).in('user_id', ids).then(must),
    supabaseAdmin
      .from('project_invitations')
      .select(INVITATION_COLUMNS)
      .eq('project_id', project.id)
      .eq('status', 'pending')
      .in('invitee_id', ids)
      .then(must),
  ]);
  const memberIds = new Set(memberRows.map((m) => m.user_id));

  // ข้ามคนที่อยู่ในโปรเจกต์แล้วหรือมีคำเชิญค้างอยู่ (คำเชิญเก่าที่หมดอายุจะถูกยกเลิกแล้วเชิญใหม่)
  for (const profile of candidates.values()) {
    const name = displayName(profile);
    if (profile.id === inviter.id) {
      errors.push({ target: profile.email, error: 'You are already in this project.' });
      continue;
    }
    if (memberIds.has(profile.id)) {
      errors.push({ target: profile.email, error: `${name} is already a member.` });
      continue;
    }
    const pending = pendingRows.find((r) => r.invitee_id === profile.id);
    if (pending && !isExpired(pending)) {
      errors.push({ target: profile.email, error: `${name} already has a pending invitation.` });
      continue;
    }
    if (pending) {
      must(await supabaseAdmin.from('project_invitations').update({ status: 'cancelled' }).eq('id', pending.id));
    }

    const { token, hash } = newToken();
    const invitation = must(
      await supabaseAdmin
        .from('project_invitations')
        .insert({
          project_id: project.id,
          invitee_id: profile.id,
          email: profile.email,
          invited_by: inviter.id,
          token_hash: hash,
          expires_at: expiresAt(),
        })
        .select(INVITATION_COLUMNS)
        .single(),
    );

    await notify([profile.id], {
      actorId: inviter.id,
      type: 'project_invited',
      projectId: project.id,
      invitationId: invitation.id,
      message: `${inviterName} invited you to join ${project.name}`,
    });
    const emailed = await sendInvitationEmail({ to: profile.email, inviterName, project, token });
    sent.push({ id: invitation.id, user: toUserLite(profile), email: profile.email, emailed });
  }

  return { sent, errors };
}

// ออก token และวันหมดอายุใหม่ให้คำเชิญที่ยังรออยู่ แล้วส่งอีเมลอีกครั้ง
export async function resendInvitation({ invitation, project, inviter }) {
  const { token, hash } = newToken();
  const updated = must(
    await supabaseAdmin
      .from('project_invitations')
      .update({ token_hash: hash, expires_at: expiresAt(), invited_by: inviter.id })
      .eq('id', invitation.id)
      .select(INVITATION_COLUMNS)
      .single(),
  );
  const emailed = await sendInvitationEmail({ to: invitation.email, inviterName: displayName(inviter), project, token });
  return { invitation: updated, emailed };
}
