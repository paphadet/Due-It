// สร้างแจ้งเตือนในแอป ทั้งแบบเกิดจากการกระทำของคน และแบบเตือนกำหนดส่ง
import { supabaseAdmin } from '../lib/supabase.js';
import { must, unique } from '../lib/db.js';
import { addDays, formatDate, todayISO } from '../lib/dates.js';
import { displayName, findProfilesByIds } from '../lib/profiles.js';
import { OPEN_STATUSES } from './stats.js';

// สร้างแจ้งเตือนให้ผู้รับทีละคน (คนที่ทำเองจะไม่ได้แจ้งเตือน)
// ถ้าบันทึกไม่สำเร็จจะแค่ log ไว้ ไม่ทำให้ request ล้ม
export async function notify(recipientIds, { actorId = null, type, projectId, taskId, meetingId, invitationId, message }) {
  const ids = unique(recipientIds).filter((id) => id !== actorId);
  if (!ids.length) return;
  const rows = ids.map((userId) => ({
    user_id: userId,
    actor_id: actorId,
    type,
    project_id: projectId ?? null,
    task_id: taskId ?? null,
    meeting_id: meetingId ?? null,
    invitation_id: invitationId ?? null,
    message,
  }));
  const { error } = await supabaseAdmin.from('notifications').insert(rows);
  if (error) console.error('Could not create notifications:', error.message);
}

// แจ้งเตือนงานใกล้ครบกำหนด/เลยกำหนด จะถูกสร้างตอนผู้ใช้เปิดดูแจ้งเตือน จึงไม่ต้องมี scheduled job
// dedupe_key กันไม่ให้สร้างซ้ำ และแต่ละคนจะถูกเช็กอย่างมากทุก 5 นาที
const lastReminderRun = new Map();
const REMINDER_INTERVAL_MS = 5 * 60_000;

export async function generateReminders(userId) {
  const now = Date.now();
  if (now - (lastReminderRun.get(userId) ?? 0) < REMINDER_INTERVAL_MS) return;
  lastReminderRun.set(userId, now);

  try {
    const memberships = must(
      await supabaseAdmin.from('project_members').select('project_id, role').eq('user_id', userId),
    );
    if (!memberships.length) return;
    const activeProjects = must(
      await supabaseAdmin
        .from('projects')
        .select('id, name')
        .in('id', memberships.map((m) => m.project_id))
        .is('completed_at', null),
    );
    if (!activeProjects.length) return;
    const projectName = new Map(activeProjects.map((p) => [p.id, p.name]));
    const activeIds = activeProjects.map((p) => p.id);
    const managedIds = memberships.filter((m) => m.role === 'pm' && projectName.has(m.project_id)).map((m) => m.project_id);

    const today = todayISO();
    const tomorrow = addDays(today, 1);

    // mine = งานของเราที่ครบกำหนดภายในพรุ่งนี้ (รวมที่เลยกำหนดแล้ว)
    // managed = งานที่เลยกำหนดของคนอื่น ในโปรเจกต์ที่เราเป็น PM
    const [mine, managed] = await Promise.all([
      supabaseAdmin
        .from('tasks')
        .select('id, project_id, title, due_date')
        .eq('assignee_id', userId)
        .in('project_id', activeIds)
        .in('status', OPEN_STATUSES)
        .lte('due_date', tomorrow)
        .then(must),
      managedIds.length
        ? supabaseAdmin
            .from('tasks')
            .select('id, project_id, title, due_date, assignee_id')
            .in('project_id', managedIds)
            .in('status', OPEN_STATUSES)
            .lt('due_date', today)
            .or(`assignee_id.is.null,assignee_id.neq.${userId}`)
            .then(must)
        : [],
    ]);

    const assignees = await findProfilesByIds(managed.map((t) => t.assignee_id));
    const rows = [];

    for (const t of mine) {
      const overdue = t.due_date < today;
      const when = t.due_date === today ? 'today' : 'tomorrow';
      rows.push({
        user_id: userId,
        type: overdue ? 'task_overdue' : 'task_due_soon',
        project_id: t.project_id,
        task_id: t.id,
        message: overdue
          ? `"${t.title}" is overdue (was due ${formatDate(t.due_date)})`
          : `"${t.title}" is due ${when}`,
        dedupe_key: `${overdue ? 'overdue' : 'due_soon'}:${t.id}:${t.due_date}`,
      });
    }
    for (const t of managed) {
      const who = t.assignee_id ? displayName(assignees.get(t.assignee_id)) : 'nobody';
      rows.push({
        user_id: userId,
        type: 'task_overdue',
        project_id: t.project_id,
        task_id: t.id,
        message: `"${t.title}" (assigned to ${who}) is overdue (was due ${formatDate(t.due_date)})`,
        dedupe_key: `overdue:${t.id}:${t.due_date}`,
      });
    }

    if (rows.length) {
      const { error } = await supabaseAdmin
        .from('notifications')
        .upsert(rows, { onConflict: 'user_id,dedupe_key', ignoreDuplicates: true });
      if (error) throw error;
    }
  } catch (err) {
    // ล้มเหลวก็ลบเวลาที่จำไว้ ครั้งหน้าจะได้ลองใหม่
    lastReminderRun.delete(userId);
    console.error('Could not create reminders:', err.message ?? err);
  }
}
