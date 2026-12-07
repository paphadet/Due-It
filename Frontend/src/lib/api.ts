// ตัวเชื่อม Frontend กับ Backend: ทุก request ไป /api ผ่านไฟล์นี้ (แนบ token, รีเฟรช token, แปลง error)
import type {
  AppNotification,
  Availability,
  CalendarNote,
  Dashboard,
  InviteResult,
  Meeting,
  MeetingItem,
  Member,
  Milestone,
  MilestoneStatus,
  MyInvitation,
  PendingInvitation,
  PlanCalendar,
  ProjectCounts,
  ProjectRole,
  ProjectSummary,
  Session,
  Task,
  TaskPriority,
  TaskStatus,
  User,
  UserLite,
} from '../types/api';

// ชื่อช่องใน localStorage ที่ใช้เก็บ token (เป็นแค่ชื่อ ไม่ใช่ความลับ)
const ACCESS_KEY = 'dueit.accessToken';
const REFRESH_KEY = 'dueit.refreshToken';

// อ่าน/เขียน/ลบ token ใน localStorage
export const tokenStore = {
  get: () => localStorage.getItem(ACCESS_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  set: ({ accessToken, refreshToken }: Session) => {
    localStorage.setItem(ACCESS_KEY, accessToken);
    localStorage.setItem(REFRESH_KEY, refreshToken);
  },
  clear: () => {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

// error จาก API พร้อม status และชื่อช่องที่ผิด (field) ไว้แสดงใต้ช่องกรอก
export class ApiError extends Error {
  status?: number;
  field?: string;

  constructor(message: string, { status, field }: { status?: number; field?: string } = {}) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
interface SendOptions {
  method?: Method;
  body?: unknown;
  token?: string;
}

// ยิง fetch ไปที่ /api พร้อมแนบ Bearer token
async function send(path: string, { method = 'GET', body, token }: SendOptions = {}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const bearer = token ?? tokenStore.get();
  if (bearer) headers.Authorization = `Bearer ${bearer}`;
  try {
    return await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Cannot reach the server. Is the backend running?');
  }
}

// access token ของ Supabase อายุสั้น (ค่าเริ่มต้น 1 ชั่วโมง) เลยต้องเอา refresh token ไปแลกคู่ใหม่
// ถ้าหลาย request เจอพร้อมกัน จะรีเฟรชแค่ครั้งเดียวแล้วใช้ผลร่วมกัน
let refreshing: Promise<boolean> | null = null;
function refreshSession() {
  refreshing ??= (async () => {
    const refreshToken = tokenStore.getRefresh();
    if (!refreshToken) return false;
    const res = await send('/auth/refresh', { method: 'POST', body: { refreshToken } });
    if (!res.ok) {
      tokenStore.clear();
      return false;
    }
    tokenStore.set(await res.json());
    return true;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/** event ที่ยิงเมื่อรีเฟรช session ไม่ได้ ให้แอปพาผู้ใช้ออกจากระบบ */
export const SESSION_EXPIRED_EVENT = 'dueit:session-expired';

// เรียก API: ถ้าได้ 401 จะลองรีเฟรช token แล้วยิงซ้ำ 1 ครั้ง ถ้าตอบ error จะ throw ApiError
async function request<T>(path: string, options: SendOptions = {}, { retry = true } = {}): Promise<T> {
  let res = await send(path, options);
  if (res.status === 401 && retry && !options.token && tokenStore.get()) {
    if (await refreshSession()) {
      res = await send(path, options);
    } else {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
  }
  if (res.status === 204) return null as T;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.error || 'Request failed.', { status: res.status, field: data.field });
  }
  return data as T;
}

// ทางลัดตาม HTTP method
const get = <T>(path: string) => request<T>(path);
const post = <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: body ?? {} });
const put = <T>(path: string, body: unknown) => request<T>(path, { method: 'PUT', body });
const patch = <T>(path: string, body: unknown) => request<T>(path, { method: 'PATCH', body });
const del = (path: string) => request<null>(path, { method: 'DELETE' });

// สร้าง query string จาก object (ข้ามค่าว่าง)
const qs = (params: Record<string, string | number | boolean | undefined | null>) => {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') search.set(k, String(v));
  const s = search.toString();
  return s ? `?${s}` : '';
};

// ---------------------------------------------------------------------
// รูปแบบข้อมูลที่ส่งไปกับ request
// ---------------------------------------------------------------------
export interface ProjectInput {
  name: string;
  shortName?: string;
  client?: string | null;
  startDate: string;
  endDate: string;
}
export interface MilestoneInput {
  name?: string;
  ownerId?: string | null;
  startDate?: string;
  endDate?: string;
  status?: MilestoneStatus;
  statusNote?: string | null;
}
export interface TaskInput {
  title?: string;
  description?: string | null;
  assigneeId?: string | null;
  dueDate?: string | null;
  priority?: TaskPriority;
  milestoneId?: string | null;
  status?: TaskStatus;
  position?: number;
}
export interface MeetingInput {
  title?: string;
  startsAt?: string;
  endsAt?: string;
  location?: string | null;
  link?: string | null;
  attendeeIds?: string[];
  summary?: string | null;
  decisions?: string[];
}
export interface ActionItemInput {
  description?: string;
  ownerId?: string | null;
  dueDate?: string | null;
}

type AuthResponse = Session & { user: User };

const project = (id: string) => `/projects/${id}`;

// ทุก endpoint ของ Backend ที่ frontend เรียกใช้
export const api = {
  // เข้าสู่ระบบ / สมัคร / รหัสผ่าน
  login: (identifier: string, password: string) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: { identifier, password } }, { retry: false }),
  register: (username: string, email: string, password: string) =>
    request<AuthResponse | { needsConfirmation: true; email: string }>(
      '/auth/register',
      { method: 'POST', body: { username, email, password } },
      { retry: false },
    ),
  me: () => get<{ user: User }>('/auth/me'),
  logout: () => post<null>('/auth/logout'),
  forgotPassword: (email: string) =>
    request<null>('/auth/forgot-password', { method: 'POST', body: { email } }, { retry: false }),
  resetPassword: (recoveryToken: string, password: string) =>
    request<null>('/auth/reset-password', { method: 'POST', body: { password }, token: recoveryToken }, { retry: false }),

  // ผู้ใช้
  collaborators: () => get<UserLite[]>('/users/collaborators'),
  updateProfile: (body: { displayName?: string; jobTitle?: string | null; avatarEmoji?: string | null }) =>
    patch<{ user: User }>('/users/me', body),

  // โปรเจกต์
  projects: () => get<{ items: ProjectSummary[]; counts: ProjectCounts }>('/projects'),
  project: (id: string) => get<ProjectSummary>(project(id)),
  createProject: (body: ProjectInput & { inviteUserIds: string[]; inviteEmails: string[] }) =>
    post<{ project: ProjectSummary; invitations: InviteResult }>('/projects', body),
  updateProject: (id: string, body: Partial<ProjectInput> & { completed?: boolean }) =>
    patch<ProjectSummary>(project(id), body),
  deleteProject: (id: string) => del(project(id)),
  dashboard: (id: string) => get<Dashboard>(`${project(id)}/dashboard`),

  // สมาชิกและคำเชิญ
  members: (id: string) => get<Member[]>(`${project(id)}/members`),
  setMemberRole: (id: string, userId: string, role: ProjectRole) =>
    patch<Member>(`${project(id)}/members/${userId}`, { role }),
  removeMember: (id: string, userId: string) => del(`${project(id)}/members/${userId}`),
  projectInvitations: (id: string) => get<PendingInvitation[]>(`${project(id)}/invitations`),
  invite: (id: string, body: { userIds: string[]; emails: string[] }) =>
    post<InviteResult>(`${project(id)}/invitations`, body),
  resendInvitation: (id: string, invitationId: string) =>
    post<{ invitation: PendingInvitation; emailed: boolean }>(`${project(id)}/invitations/${invitationId}/resend`),
  cancelInvitation: (id: string, invitationId: string) => del(`${project(id)}/invitations/${invitationId}`),
  myInvitations: () => get<MyInvitation[]>('/invitations'),
  lookupInvitation: (token: string) => get<MyInvitation>(`/invitations/lookup/${encodeURIComponent(token)}`),
  acceptInvitation: (invitationId: string) => post<{ projectId: string }>(`/invitations/${invitationId}/accept`),
  declineInvitation: (invitationId: string) => post<null>(`/invitations/${invitationId}/decline`),

  // ช่วงงาน (Milestone)
  milestones: (id: string, withTasks = false) =>
    get<Milestone[]>(`${project(id)}/milestones${withTasks ? '?include=tasks' : ''}`),
  createMilestone: (id: string, body: MilestoneInput) => post<Milestone>(`${project(id)}/milestones`, body),
  updateMilestone: (id: string, milestoneId: string, body: MilestoneInput) =>
    patch<Milestone>(`${project(id)}/milestones/${milestoneId}`, body),
  deleteMilestone: (id: string, milestoneId: string) => del(`${project(id)}/milestones/${milestoneId}`),

  // งาน (Task)
  tasks: (id: string) => get<Task[]>(`${project(id)}/tasks`),
  createTask: (id: string, body: TaskInput) => post<Task>(`${project(id)}/tasks`, body),
  updateTask: (id: string, taskId: string, body: TaskInput) => patch<Task>(`${project(id)}/tasks/${taskId}`, body),
  deleteTask: (id: string, taskId: string) => del(`${project(id)}/tasks/${taskId}`),
  followUp: (days = 7) => get<Task[]>(`/tasks/follow-up${qs({ days })}`),

  // ประชุม
  meetings: (scope: 'upcoming' | 'past') => get<MeetingItem[]>(`/meetings${qs({ scope })}`),
  projectMeetings: (id: string) => get<MeetingItem[]>(`${project(id)}/meetings`),
  meeting: (id: string, meetingId: string) => get<Meeting>(`${project(id)}/meetings/${meetingId}`),
  createMeeting: (id: string, body: MeetingInput) => post<Meeting>(`${project(id)}/meetings`, body),
  updateMeeting: (id: string, meetingId: string, body: MeetingInput) =>
    patch<Meeting>(`${project(id)}/meetings/${meetingId}`, body),
  deleteMeeting: (id: string, meetingId: string) => del(`${project(id)}/meetings/${meetingId}`),
  addActionItem: (id: string, meetingId: string, body: ActionItemInput) =>
    post<Meeting>(`${project(id)}/meetings/${meetingId}/action-items`, body),
  updateActionItem: (id: string, meetingId: string, itemId: string, body: ActionItemInput) =>
    patch<Meeting>(`${project(id)}/meetings/${meetingId}/action-items/${itemId}`, body),
  deleteActionItem: (id: string, meetingId: string, itemId: string) =>
    request<Meeting>(`${project(id)}/meetings/${meetingId}/action-items/${itemId}`, { method: 'DELETE' }),
  sendActionItemToTask: (id: string, meetingId: string, itemId: string) =>
    post<{ task: Task; meeting: Meeting }>(`${project(id)}/meetings/${meetingId}/action-items/${itemId}/send-to-task`),

  // ปฏิทิน
  availability: (id: string, month: string) => get<Availability>(`${project(id)}/availability${qs({ month })}`),
  setDayOff: (id: string, date: string, off: boolean) =>
    put<{ date: string; off: boolean }>(`${project(id)}/availability/me`, { date, off }),
  addNote: (id: string, body: { note: string; day?: string | null }) => post<CalendarNote>(`${project(id)}/notes`, body),
  deleteNote: (id: string, noteId: string) => del(`${project(id)}/notes/${noteId}`),
  planCalendar: (month: string) => get<PlanCalendar>(`/calendar${qs({ month })}`),

  // แจ้งเตือน
  notifications: (params: { unreadOnly?: boolean; before?: string } = {}) =>
    get<{ items: AppNotification[]; nextCursor: string | null }>(`/notifications${qs(params)}`),
  unreadCount: () => get<{ count: number }>('/notifications/unread-count'),
  markRead: (notificationId: string) => post<null>(`/notifications/${notificationId}/read`),
  markAllRead: () => post<null>('/notifications/read-all'),
};

