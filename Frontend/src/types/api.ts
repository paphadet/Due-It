// รูปแบบข้อมูล (type) ที่ API ของ DueIT ส่งกลับมา (ตรงกับ Backend/src/services/serialize.js)

export type ProjectRole = 'pm' | 'member';
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done' | 'cancelled';
export type TaskPriority = 'low' | 'medium' | 'high';
export type MilestoneStatus = 'not_started' | 'in_progress' | 'in_review' | 'done' | 'blocked';
export type ProjectStatus = 'not_started' | 'in_progress' | 'completed';
export type ProjectHealth = 'on_track' | 'at_risk' | 'delayed';

export interface User {
  id: string;
  username: string;
  email: string;
  displayName: string;
  jobTitle: string | null;
  avatarEmoji: string | null;
  avatarUrl: string | null;
  createdAt: string;
}

export interface UserLite {
  id: string;
  username: string;
  displayName: string;
  jobTitle: string | null;
  avatarEmoji: string | null;
  avatarUrl: string | null;
}

export interface Member extends UserLite {
  role: ProjectRole;
}

export interface ProjectRef {
  id: string;
  name: string;
  shortName: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  shortName: string;
  client: string | null;
  startDate: string;
  endDate: string;
  completedAt: string | null;
  createdAt: string;
  myRole: ProjectRole;
  status: ProjectStatus;
  health: ProjectHealth | null;
  progress: number;
  expectedProgress: number;
  daysLeft: number;
  tasks: { total: number; done: number; open: number; overdue: number };
  milestones: { total: number; done: number };
  members: Member[];
}

export interface ProjectCounts {
  all: number;
  inProgress: number;
  notStarted: number;
  completed: number;
  needAttention: number;
  onTrack: number;
  atRisk: number;
  delayed: number;
}

export interface InviteResult {
  sent: { id: string; user: UserLite; email: string; emailed: boolean }[];
  errors: { target: string; error: string }[];
}

export interface PendingInvitation {
  id: string;
  user: UserLite | null;
  email: string;
  invitedBy: UserLite | null;
  createdAt: string;
  expiresAt: string;
  state: InvitationState;
}

export type InvitationState = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';

export interface MyInvitation {
  id: string;
  project: (ProjectRef & { client: string | null }) | null;
  invitedBy: UserLite | null;
  email: string;
  state: InvitationState;
  createdAt: string;
  expiresAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  project?: ProjectRef | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  position: number;
  isOverdue: boolean;
  assignee: UserLite | null;
  milestone: { id: string; name: string } | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Milestone {
  id: string;
  projectId: string;
  name: string;
  owner: UserLite | null;
  startDate: string;
  endDate: string;
  durationDays: number;
  status: MilestoneStatus;
  statusNote: string | null;
  statusUpdatedBy: UserLite | null;
  statusUpdatedAt: string | null;
  taskTotal: number;
  taskDone: number;
  progress: number;
  tasks?: Task[];
}

export interface MeetingItem {
  id: string;
  projectId: string;
  project: ProjectRef | null;
  title: string;
  startsAt: string;
  endsAt: string;
  location: string | null;
  link: string | null;
  createdBy: string | null;
  canEdit: boolean;
  attendees: UserLite[];
  actionItemCount: number;
}

export interface ActionItem {
  id: string;
  description: string;
  owner: UserLite | null;
  dueDate: string | null;
  taskId: string | null;
}

export interface Meeting extends MeetingItem {
  summary: string | null;
  decisions: string[];
  actionItems: ActionItem[];
}

export interface Dashboard {
  project: ProjectSummary;
  milestones: Milestone[];
  workload: { user: Member; openTasks: number }[];
  latestMeeting: {
    id: string;
    title: string;
    startsAt: string;
    endsAt: string;
    summary: string | null;
    attendeeCount: number;
  } | null;
  upcomingDeadlines: Task[];
}

export interface CalendarNote {
  id: string;
  day: string | null;
  note: string;
  createdBy: UserLite | null;
  createdAt: string;
}

export interface Availability {
  month: string;
  today: string;
  days: string[];
  members: { user: Member; offDates: string[] }[];
  notes: CalendarNote[];
}

export type CalendarEvent =
  | {
      type: 'task';
      id: string;
      title: string;
      start: string;
      end: string;
      status: TaskStatus;
      priority: TaskPriority;
      project: ProjectRef | null;
    }
  | {
      type: 'milestone';
      id: string;
      title: string;
      start: string;
      end: string;
      status: MilestoneStatus;
      project: ProjectRef | null;
    }
  | {
      type: 'meeting';
      id: string;
      title: string;
      start: string;
      end: string;
      date: string;
      link: string | null;
      location: string | null;
      project: ProjectRef | null;
    };

export interface PlanCalendar {
  month: string;
  today: string;
  days: string[];
  projects: ProjectRef[];
  events: CalendarEvent[];
  offDays: { date: string; project: ProjectRef | null }[];
}

export type NotificationType =
  | 'project_invited'
  | 'invitation_accepted'
  | 'task_assigned'
  | 'task_status_changed'
  | 'task_due_soon'
  | 'task_overdue'
  | 'meeting_invited'
  | 'milestone_status_changed';

export interface AppNotification {
  id: string;
  type: NotificationType;
  message: string;
  actor: UserLite | null;
  project: ProjectRef | null;
  taskId: string | null;
  meetingId: string | null;
  invitation: { id: string; state: InvitationState } | null;
  readAt: string | null;
  createdAt: string;
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  expiresAt?: number;
}
