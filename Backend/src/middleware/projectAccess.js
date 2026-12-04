import { supabaseAdmin } from '../lib/supabase.js';
import { must } from '../lib/db.js';
import { forbidden, notFound } from '../lib/httpError.js';
import { PROJECT_COLUMNS } from '../services/serialize.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Loads :projectId and the caller's membership. People outside the project
 * get 404, so they cannot tell whether it exists.
 * Sets req.project, req.role ('pm' | 'member') and req.isPm.
 */
export async function loadProject(req, _res, next) {
  const { projectId } = req.params;
  if (!UUID_RE.test(projectId)) throw notFound('Project not found.');

  const [membership, project] = await Promise.all([
    supabaseAdmin
      .from('project_members')
      .select('role')
      .eq('project_id', projectId)
      .eq('user_id', req.user.id)
      .maybeSingle()
      .then(must),
    supabaseAdmin.from('projects').select(PROJECT_COLUMNS).eq('id', projectId).maybeSingle().then(must),
  ]);
  if (!membership || !project) throw notFound('Project not found.');

  req.project = project;
  req.role = membership.role;
  req.isPm = membership.role === 'pm';
  next();
}

export function requirePm(req, _res, next) {
  if (!req.isPm) throw forbidden('Only the project manager can do that.');
  next();
}

export const isUuid = (value) => UUID_RE.test(value ?? '');

/** Throws 404 unless the param is a UUID (stops Postgres cast errors). */
export function assertUuid(value, what = 'Item') {
  if (!isUuid(value)) throw notFound(`${what} not found.`);
}
