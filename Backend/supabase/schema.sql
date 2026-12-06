-- =====================================================================
-- โครงสร้างฐานข้อมูลของ DueIt
-- รันทั้งไฟล์ใน Supabase → SQL Editor รันซ้ำได้อย่างปลอดภัย
-- เพราะทุกคำสั่งเขียนให้รันซ้ำแล้วได้ผลเหมือนเดิม
--
-- ทุกตารางเปิด Row Level Security ไว้ โดยไม่มี policy ให้ role anon/authenticated
-- (ยกเว้นให้อ่านโปรไฟล์ของตัวเอง) จึงมีแค่ Backend ที่ใช้ secret key ที่อ่าน/เขียนได้
-- ส่วนการเช็กสิทธิ์อยู่ใน middleware ของ Express
--
-- ส่วน SAMPLE DATA ด้านล่างสุดจะสร้างบัญชีและโปรเจกต์ตัวอย่าง
-- ลบส่วนนั้นออกก่อนรันกับโปรเจกต์จริง
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ฟังก์ชันสำหรับ trigger: อัปเดต updated_at ให้อัตโนมัติทุกครั้งที่แก้แถว
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- profiles: โปรไฟล์ผู้ใช้ หนึ่งแถวต่อหนึ่งบัญชีใน auth.users
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  username     text not null,
  username_key text generated always as (lower(username)) stored unique,
  email        text not null,
  created_at   timestamptz not null default now()
);

-- คอลัมน์ที่เพิ่มเข้ามาทีหลัง (เขียนแบบนี้เพื่อให้รันซ้ำกับฐานข้อมูลเดิมได้)
alter table public.profiles add column if not exists display_name text;
alter table public.profiles add column if not exists job_title    text;
alter table public.profiles add column if not exists avatar_emoji text;
alter table public.profiles add column if not exists avatar_url   text;
alter table public.profiles add column if not exists updated_at   timestamptz not null default now();
update public.profiles set display_name = username where display_name is null;
alter table public.profiles alter column display_name set not null;

create index if not exists profiles_email_idx on public.profiles (lower(email));

alter table public.profiles enable row level security;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- สร้างแถวโปรไฟล์อัตโนมัติเมื่อ Supabase Auth สร้างผู้ใช้ใหม่ (สมัครด้วยอีเมล หรือข้อมูลตัวอย่างด้านล่าง)
-- username ห้ามซ้ำ ถ้าชื่อที่ได้จากอีเมลซ้ำกับคนอื่นจะต่อท้ายด้วยตัวเลข
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta      jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  base      text;
  candidate text;
  n         int := 0;
begin
  base := coalesce(nullif(meta ->> 'username', ''), split_part(new.email, '@', 1));
  base := left(regexp_replace(base, '[^a-zA-Z0-9_.-]', '', 'g'), 24);
  if length(base) < 3 then
    base := rpad(coalesce(base, ''), 3, '0');
  end if;

  candidate := base;
  while exists (select 1 from public.profiles where username_key = lower(candidate)) loop
    n := n + 1;
    candidate := base || n::text;
  end loop;

  insert into public.profiles (id, username, email, display_name, job_title, avatar_emoji, avatar_url)
  values (
    new.id,
    candidate,
    lower(new.email),
    coalesce(
      nullif(meta ->> 'display_name', ''),
      nullif(meta ->> 'full_name', ''),
      nullif(meta ->> 'name', ''),
      candidate
    ),
    nullif(meta ->> 'job_title', ''),
    nullif(meta ->> 'avatar_emoji', ''),
    coalesce(nullif(meta ->> 'avatar_url', ''), nullif(meta ->> 'picture', ''))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- โปรเจกต์และสมาชิกในทีม
-- ---------------------------------------------------------------------
create table if not exists public.projects (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 1 and 120),
  short_name   text not null check (char_length(short_name) between 1 and 16),
  client       text check (char_length(client) <= 120),
  start_date   date not null,
  end_date     date not null,
  completed_at timestamptz,
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint projects_dates_check check (end_date >= start_date)
);

create table if not exists public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  role       text not null default 'member' check (role in ('pm', 'member')),
  joined_at  timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index if not exists project_members_user_idx on public.project_members (user_id);

-- สมาชิกเข้าโปรเจกต์ด้วยการตอบรับคำเชิญ (จากลิงก์ในอีเมลหรือหน้า Notifications)
-- ไม่ได้เก็บสถานะ "หมดอายุ" ไว้ คำเชิญที่ยัง pending แต่เลย expires_at ถือว่าหมดอายุ
create table if not exists public.project_invitations (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  invitee_id   uuid not null references public.profiles (id) on delete cascade,
  email        text not null,
  invited_by   uuid references public.profiles (id) on delete set null,
  token_hash   text not null unique,            -- hash แบบ sha256 (hex) ของ token ในลิงก์อีเมล
  status       text not null default 'pending'
               check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  expires_at   timestamptz not null default now() + interval '7 days',
  responded_at timestamptz,
  created_at   timestamptz not null default now()
);
create unique index if not exists project_invitations_one_pending
  on public.project_invitations (project_id, invitee_id) where status = 'pending';
create index if not exists project_invitations_invitee_idx
  on public.project_invitations (invitee_id, status);

-- ---------------------------------------------------------------------
-- milestone และ task
-- ---------------------------------------------------------------------
create table if not exists public.milestones (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references public.projects (id) on delete cascade,
  name              text not null check (char_length(name) between 1 and 120),
  owner_id          uuid references public.profiles (id) on delete set null,
  start_date        date not null,
  end_date          date not null,
  status            text not null default 'not_started'
                    check (status in ('not_started', 'in_progress', 'in_review', 'done', 'blocked')),
  status_note       text check (char_length(status_note) <= 200),
  status_updated_by uuid references public.profiles (id) on delete set null,
  status_updated_at timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint milestones_dates_check check (end_date >= start_date)
);
create index if not exists milestones_project_idx on public.milestones (project_id, start_date);

create table if not exists public.tasks (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  milestone_id uuid references public.milestones (id) on delete set null,
  title        text not null check (char_length(title) between 1 and 200),
  description  text check (char_length(description) <= 2000),
  assignee_id  uuid references public.profiles (id) on delete set null,
  status       text not null default 'todo'
               check (status in ('todo', 'in_progress', 'review', 'done', 'cancelled')),
  priority     text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  due_date     date,
  position     double precision not null default 0,   -- ลำดับในคอลัมน์ Kanban
  completed_at timestamptz,
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists tasks_project_status_idx on public.tasks (project_id, status, position);
create index if not exists tasks_assignee_idx on public.tasks (assignee_id);
create index if not exists tasks_milestone_idx on public.tasks (milestone_id);
create index if not exists tasks_due_idx on public.tasks (due_date);

-- ---------------------------------------------------------------------
-- meetings: นัดประชุมและบันทึกการประชุมอยู่ในแถวเดียวกัน
-- ---------------------------------------------------------------------
create table if not exists public.meetings (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 200),   -- หัวข้อประชุม (Agenda)
  starts_at  timestamptz not null,
  ends_at    timestamptz not null,
  location   text check (char_length(location) <= 200),
  link       text check (char_length(link) <= 500),
  summary    text check (char_length(summary) <= 5000),
  decisions  text[] not null default '{}',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint meetings_time_check check (ends_at > starts_at)
);
create index if not exists meetings_project_idx on public.meetings (project_id, starts_at);

create table if not exists public.meeting_attendees (
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  primary key (meeting_id, user_id)
);
create index if not exists meeting_attendees_user_idx on public.meeting_attendees (user_id);

create table if not exists public.meeting_action_items (
  id          uuid primary key default gen_random_uuid(),
  meeting_id  uuid not null references public.meetings (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 300),
  owner_id    uuid references public.profiles (id) on delete set null,
  due_date    date,
  task_id     uuid unique references public.tasks (id) on delete set null,   -- ใส่ค่าตอนกด "Send as task"
  created_at  timestamptz not null default now()
);
create index if not exists meeting_action_items_meeting_idx on public.meeting_action_items (meeting_id);

-- ---------------------------------------------------------------------
-- ปฏิทินทีม: วันหยุดแยกตามคนและตามโปรเจกต์
-- ---------------------------------------------------------------------
create table if not exists public.unavailable_days (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  day        date not null,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id, day)
);

-- โน้ตที่ PM ปักไว้บนปฏิทิน ถ้า day = null คือโน้ตทั่วไป
-- เช่น "หยุดทุกวันเสาร์และอาทิตย์"
create table if not exists public.calendar_notes (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  day        date,
  note       text not null check (char_length(note) between 1 and 300),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists calendar_notes_project_idx on public.calendar_notes (project_id, day);

-- ---------------------------------------------------------------------
-- การแจ้งเตือน
-- ---------------------------------------------------------------------
create table if not exists public.notifications (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,   -- ผู้รับแจ้งเตือน
  actor_id      uuid references public.profiles (id) on delete set null,
  type          text not null check (type in (
                  'project_invited', 'invitation_accepted', 'task_assigned',
                  'task_status_changed', 'task_due_soon', 'task_overdue',
                  'meeting_invited', 'milestone_status_changed')),
  project_id    uuid references public.projects (id) on delete cascade,
  task_id       uuid references public.tasks (id) on delete cascade,
  meeting_id    uuid references public.meetings (id) on delete cascade,
  invitation_id uuid references public.project_invitations (id) on delete cascade,
  message       text not null,
  read_at       timestamptz,
  dedupe_key    text,             -- กันไม่ให้สร้างแจ้งเตือนเดิมซ้ำ
  created_at    timestamptz not null default now()
);
create unique index if not exists notifications_dedupe_idx on public.notifications (user_id, dedupe_key);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

-- ---------------------------------------------------------------------
-- trigger อัปเดต updated_at และเปิด RLS ให้ทุกตาราง
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['projects', 'milestones', 'tasks', 'meetings'] loop
    execute format('drop trigger if exists %1$s_set_updated_at on public.%1$s', t);
    execute format(
      'create trigger %1$s_set_updated_at before update on public.%1$s
         for each row execute function public.set_updated_at()', t);
  end loop;

  foreach t in array array[
    'projects', 'project_members', 'project_invitations', 'milestones', 'tasks',
    'meetings', 'meeting_attendees', 'meeting_action_items', 'unavailable_days',
    'calendar_notes', 'notifications'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;


-- =====================================================================
-- SAMPLE DATA: ข้อมูลตัวอย่างสำหรับเดโมเท่านั้น ลบส่วนนี้ออกถ้าเป็นโปรเจกต์จริง
--
-- บัญชีตัวอย่าง ทุกบัญชีใช้รหัสผ่าน  DueIt-demo-2026
--   chalisa@example.com   Chalisa K.  (Junior PM เป็น PM ของทุกโปรเจกต์)
--   pakin@example.com     nicha@example.com      thanakorn@example.com
--   pimchanok@example.com kritsada@example.com   onpreeya@example.com
--
-- วันที่ทั้งหมดนับจากวันที่รันไฟล์นี้ dashboard จึงมีงานที่กำลังทำอยู่เสมอ
-- ทุกแถวใช้ id ตายตัว รันซ้ำจึงไม่เพิ่มข้อมูลซ้ำ
-- =====================================================================

-- บัญชีผู้ใช้ (trigger on_auth_user_created จะสร้างโปรไฟล์ให้เอง)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email,
  extensions.crypt('DueIt-demo-2026', extensions.gen_salt('bf')), now(),
  '{"provider": "email", "providers": ["email"]}'::jsonb,
  jsonb_build_object('username', u.username, 'display_name', u.display_name,
                     'job_title', u.job_title, 'avatar_emoji', u.avatar_emoji),
  now(), now(), '', '', '', ''
from (values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'chalisa@example.com',   'chalisa',   'Chalisa K.', 'Junior PM', '🦋'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'pakin@example.com',     'pakin',     'Pakin',      'Dev',       null),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'nicha@example.com',     'nicha',     'Nicha',      'UX/UI',     null),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'thanakorn@example.com', 'thanakorn', 'Thanakorn',  'Dev',       null),
  ('aaaaaaaa-0000-4000-8000-000000000005', 'pimchanok@example.com', 'pimchanok', 'Pimchanok',  'Dev',       null),
  ('aaaaaaaa-0000-4000-8000-000000000006', 'kritsada@example.com',  'kritsada',  'Kritsada',   'Dev',       null),
  ('aaaaaaaa-0000-4000-8000-000000000007', 'onpreeya@example.com',  'onpreeya',  'Onpreeya',   'QA',        null)
) as u(id, email, username, display_name, job_title, avatar_emoji)
on conflict (id) do nothing;

-- identity แบบอีเมล เพื่อให้บัญชีตัวอย่างล็อกอินด้วยอีเมลได้
insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.id::text like 'aaaaaaaa-0000-4000-8000-%'
on conflict (provider_id, provider) do nothing;

-- โปรเจกต์
insert into public.projects (id, name, short_name, client, start_date, end_date, completed_at, created_by)
select p.id::uuid, p.name, p.short_name, p.client, current_date + p.s, current_date + p.e,
       case when p.done then now() - interval '28 days' end,
       'aaaaaaaa-0000-4000-8000-000000000001'
from (values
  ('bbbbbbbb-0000-4000-8000-000000000001', 'Voter Application',   'Voter',  'SWU Student Union', -24,  97, false),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'Stroke Application',  'Stroke', 'SWU Hospital',      -70,  45, false),
  ('bbbbbbbb-0000-4000-8000-000000000003', 'JD Warehouse System', 'JD',     'JD Logistics',     -150,  -3, false),
  ('bbbbbbbb-0000-4000-8000-000000000004', 'Campus Quest Game',   'Game',   'SWU Game Club',      10, 130, false),
  ('bbbbbbbb-0000-4000-8000-000000000005', 'Student Tracker',     'ST',     'SWU Registrar',     -40,  80, false),
  ('bbbbbbbb-0000-4000-8000-000000000006', 'Corporate Website',   'Web',    'Tagter Studio',    -200, -30, true)
) as p(id, name, short_name, client, s, e, done)
on conflict (id) do nothing;

-- สมาชิกทีม: (เลขโปรเจกต์, เลขผู้ใช้) ผู้ใช้หมายเลข 1 เป็น PM ส่วนคนอื่นเป็น member
insert into public.project_members (project_id, user_id, role)
select ('bbbbbbbb-0000-4000-8000-00000000000' || m.p)::uuid,
       ('aaaaaaaa-0000-4000-8000-00000000000' || m.u)::uuid,
       case when m.u = 1 then 'pm' else 'member' end
from (values
  (1,1),(1,2),(1,3),(1,4),(1,5),(1,6),(1,7),
  (2,1),(2,2),(2,3),(2,4),(2,6),
  (3,1),(3,5),(3,6),(3,7),
  (4,1),(4,3),(4,4),
  (5,1),(5,2),(5,5),(5,7),
  (6,1),(6,3),(6,4)
) as m(p, u)
on conflict do nothing;

-- Milestone: (ท้าย id, โปรเจกต์, ชื่อ, เจ้าของ, วันเริ่ม, วันจบ, สถานะ, โน้ต) วันนับ +/- จากวันนี้
insert into public.milestones (id, project_id, name, owner_id, start_date, end_date, status,
                               status_note, status_updated_by, status_updated_at)
select ('cccccccc-0000-4000-8000-0000000000' || m.id)::uuid,
       ('bbbbbbbb-0000-4000-8000-00000000000' || m.p)::uuid,
       m.name,
       ('aaaaaaaa-0000-4000-8000-00000000000' || m.owner)::uuid,
       current_date + m.s, current_date + m.e, m.status, m.note,
       case when m.status <> 'not_started' then ('aaaaaaaa-0000-4000-8000-00000000000' || m.owner)::uuid end,
       case when m.status <> 'not_started' then now() - interval '3 days' end
from (values
  ('01', 1, 'Requirement & Research',  2, -24,  -7, 'done',        null),
  ('02', 1, 'UX/UI Design',            3, -11,  14, 'in_progress', 'Wireframe waiting for client feedback'),
  ('03', 1, 'Hardware Prototype',      6,  -4,  35, 'blocked',     'Waiting for sensor parts from the vendor'),
  ('04', 1, 'Backend & API',           5,  10,  49, 'not_started', null),
  ('05', 1, 'Frontend Development',    4,  24,  63, 'not_started', null),
  ('06', 1, 'Integration & Testing',   7,  59,  84, 'not_started', null),
  ('07', 1, 'Launch & Handover',       2,  80,  97, 'not_started', null),
  ('11', 2, 'Research & Requirements', 2, -70, -50, 'done',        null),
  ('12', 2, 'Mobile App MVP',          4, -50,   5, 'in_progress', null),
  ('13', 2, 'Hospital Integration',    6, -10,  30, 'in_progress', 'Waiting for API credentials from IT'),
  ('14', 2, 'Pilot & Handover',        2,  30,  45, 'not_started', null),
  ('21', 3, 'Inventory Module',        5,-150, -90, 'done',        null),
  ('22', 3, 'Barcode Scanning',        6, -90, -30, 'done',        null),
  ('23', 3, 'Data Migration & Go-live',7, -30,  -3, 'in_progress', 'Product data needs cleaning first'),
  ('31', 4, 'Game Design Document',    3,  10,  30, 'not_started', null),
  ('32', 4, 'Core Gameplay',           4,  30,  90, 'not_started', null),
  ('41', 5, 'Requirements',            2, -40, -25, 'done',        null),
  ('42', 5, 'Attendance Module',       5, -25,  20, 'in_progress', null),
  ('43', 5, 'Reports & Export',        7,  20,  60, 'not_started', null),
  ('44', 5, 'Rollout',                 2,  60,  80, 'not_started', null),
  ('51', 6, 'Design',                  3,-200,-150, 'done',        null),
  ('52', 6, 'Build & Launch',          4,-150, -30, 'done',        null)
) as m(id, p, name, owner, s, e, status, note)
on conflict (id) do nothing;

-- Task: (ท้าย id, โปรเจกต์, ท้าย id ของ milestone, ชื่องาน, ผู้รับผิดชอบ, สถานะ, ความสำคัญ, วันครบกำหนด, ลำดับในคอลัมน์)
insert into public.tasks (id, project_id, milestone_id, title, assignee_id, status, priority,
                          due_date, position, completed_at, created_by)
select ('dddddddd-0000-4000-8000-0000000000' || t.id)::uuid,
       ('bbbbbbbb-0000-4000-8000-00000000000' || t.p)::uuid,
       ('cccccccc-0000-4000-8000-0000000000' || t.m)::uuid,
       t.title,
       ('aaaaaaaa-0000-4000-8000-00000000000' || t.who)::uuid,
       t.status, t.priority, current_date + t.due, t.pos,
       case when t.status = 'done' then (current_date + t.due)::timestamptz end,
       'aaaaaaaa-0000-4000-8000-000000000001'
from (values
  -- โปรเจกต์ Voter Application
  ('01', 1, '03', 'Test data transmission over MQTT',         6, 'todo',        'medium',  27, 1),
  ('02', 1, '04', 'REST API: Auth & Users',                   5, 'todo',        'medium',  28, 2),
  ('03', 1, '05', 'Login page component',                     4, 'todo',        'medium',  25, 3),
  ('04', 1, '03', 'Order backup sensors from a local supplier',6,'todo',        'high',    -2, 4),
  ('05', 1, '02', 'UI Kit & Design Tokens',                   3, 'in_progress', 'medium',  11, 1),
  ('06', 1, '03', 'ESP32 circuit + first PCB revision',       6, 'in_progress', 'high',    20, 2),
  ('07', 1, '04', 'Design the database schema',               5, 'in_progress', 'high',    14, 3),
  ('08', 1, '02', 'Dashboard wireframe',                      3, 'review',      'high',     5, 1),
  ('09', 1, '06', 'Write the test plan',                      7, 'review',      'medium',   7, 2),
  ('10', 1, '01', 'Plan the hardware budget',                 2, 'review',      'medium',   4, 3),
  ('11', 1, '01', 'Finalize requirements with the client',    2, 'done',        'high',   -13, 1),
  ('12', 1, '01', 'Kick-off meeting with the client',         2, 'done',        'medium', -21, 2),
  ('13', 1, '02', 'Persona & User Journey',                   3, 'done',        'medium',  -5, 3),
  ('14', 1, '01', 'Competitor research',                      2, 'done',        'low',    -16, 4),
  ('15', 1, '02', 'Sitemap & user flow',                      3, 'done',        'medium',  -3, 5),
  ('16', 1, '05', 'SMS notifications',                        4, 'cancelled',   'low',     15, 1),
  ('17', 1, '02', 'Collect client feedback on wireframes',    3, 'todo',        'medium',  -1, 5),
  -- โปรเจกต์ Stroke Application
  ('21', 2, '11', 'Interview stroke unit nurses',             2, 'done',        'high',   -60, 1),
  ('22', 2, '11', 'Define FAST symptom checklist',            3, 'done',        'high',   -55, 2),
  ('23', 2, '12', 'App wireframes',                           3, 'done',        'medium', -40, 3),
  ('24', 2, '12', 'Set up the React Native project',          4, 'done',        'medium', -35, 4),
  ('25', 2, '12', 'Symptom checker screen',                   4, 'in_progress', 'high',     3, 1),
  ('26', 2, '13', 'HL7 gateway prototype',                    6, 'in_progress', 'high',    12, 2),
  ('27', 2, '12', 'Emergency call flow',                      4, 'in_progress', 'medium',   6, 3),
  ('28', 2, '13', 'Get hospital API credentials',             6, 'todo',        'high',    -4, 1),
  ('29', 2, '12', 'Usability test with patients',             3, 'todo',        'medium',  -1, 2),
  ('30', 2, '14', 'Pilot rollout plan',                       2, 'todo',        'low',     35, 3),
  -- โปรเจกต์ JD Warehouse System
  ('41', 3, '21', 'Warehouse layout model',                   5, 'done',        'medium',-140, 1),
  ('42', 3, '21', 'Stock in/out API',                         5, 'done',        'high',  -110, 2),
  ('43', 3, '21', 'Inventory dashboard',                      5, 'done',        'medium', -95, 3),
  ('44', 3, '22', 'Choose scanner hardware',                  6, 'done',        'medium', -80, 4),
  ('45', 3, '22', 'Scan-to-pick flow',                        6, 'done',        'high',   -50, 5),
  ('46', 3, '22', 'Label printing',                           6, 'done',        'low',    -35, 6),
  ('47', 3, '23', 'Goods issue API',                          5, 'in_progress', 'high',   -10, 1),
  ('48', 3, '23', 'Migrate existing product data',            5, 'todo',        'high',    -6, 1),
  ('49', 3, '22', 'Integrate barcode scanners',               6, 'review',      'medium',  -4, 1),
  ('50', 3, '23', 'Nightly data backup job',                  7, 'todo',        'medium',   5, 2),
  -- โปรเจกต์ Campus Quest Game
  ('61', 4, '31', 'Write the game concept',                   3, 'todo',        'high',    20, 1),
  ('62', 4, '31', 'Pick an art style',                        3, 'todo',        'medium',  25, 2),
  ('63', 4, '32', 'Prototype movement controls',              4, 'todo',        'medium',  40, 3),
  -- โปรเจกต์ Student Tracker
  ('71', 5, '41', 'Gather registrar requirements',            2, 'done',        'high',   -35, 1),
  ('72', 5, '42', 'Data model for students',                  5, 'done',        'high',   -24, 2),
  ('73', 5, '42', 'QR check-in prototype',                    5, 'done',        'medium', -15, 3),
  ('74', 5, '43', 'Test plan for attendance',                 7, 'done',        'medium', -10, 4),
  ('75', 5, '42', 'Sign in with university SSO',              2, 'done',        'high',    -8, 5),
  ('76', 5, '42', 'Attendance dashboard',                     5, 'in_progress', 'medium',   6, 1),
  ('77', 5, '42', 'Absence alerts',                           2, 'in_progress', 'medium',   9, 2),
  ('78', 5, '43', 'CSV export',                               7, 'todo',        'low',     30, 1),
  ('79', 5, '43', 'Semester report',                          7, 'todo',        'medium',  45, 2),
  ('80', 5, '43', 'Load test',                                7, 'todo',        'medium',  55, 3),
  ('81', 5, '44', 'Admin training',                           2, 'todo',        'low',     70, 4),
  -- โปรเจกต์ Corporate Website
  ('91', 6, '51', 'Brand moodboard',                          3, 'done',        'medium',-190, 1),
  ('92', 6, '51', 'Homepage design',                          3, 'done',        'high',  -160, 2),
  ('93', 6, '52', 'CMS setup',                                4, 'done',        'medium', -90, 3),
  ('94', 6, '52', 'Launch the website',                       4, 'done',        'high',   -31, 4)
) as t(id, p, m, title, who, status, priority, due, pos)
on conflict (id) do nothing;

-- ประชุม: (ท้าย id, โปรเจกต์, หัวข้อ, วัน, เวลาเริ่ม, เวลาจบ, สถานที่, ลิงก์, สรุป, ข้อตัดสินใจ) วันนับ +/- จากวันนี้
insert into public.meetings (id, project_id, title, starts_at, ends_at, location, link, summary, decisions, created_by)
select ('eeeeeeee-0000-4000-8000-0000000000' || e.id)::uuid,
       ('bbbbbbbb-0000-4000-8000-00000000000' || e.p)::uuid,
       e.title,
       ((current_date + e.day) + e.t1::time) at time zone 'Asia/Bangkok',
       ((current_date + e.day) + e.t2::time) at time zone 'Asia/Bangkok',
       e.location, e.link, e.summary, e.decisions,
       'aaaaaaaa-0000-4000-8000-000000000001'
from (values
  ('01', 1, 'Kick-off Meeting', -21, '10:00', '11:30', 'SWU Meeting Room 3', null,
   'Met the client to agree on scope, timeline and the main user groups of the voter app.',
   array['Use a native mobile app instead of a web app', 'Weekly sync every week with the whole team']),
  ('02', 1, 'Design Review #1', -7, '14:00', '15:00', 'ZOOM', 'https://zoom.us/j/1000000001',
   'Reviewed the first wireframes. The client liked the ballot flow but wants bigger buttons.',
   array['Increase touch targets to at least 48px']),
  ('03', 1, 'Weekly Sync – Week 4', -6, '09:00', '10:00', 'ZOOM', 'https://zoom.us/j/1000000002',
   'Weekly progress update. Hardware is slightly behind while waiting for sensor parts. The backend team has started on the schema.',
   array['Drop SMS notifications and use push notifications instead', 'Move MQTT testing to next week']),
  ('04', 1, 'Weekly Sync – Week 5', 2, '09:00', '10:00', 'ZOOM', 'https://zoom.us/j/1000000003', null, '{}'::text[]),
  ('05', 2, 'Stroke Application Progress Update', 7, '06:00', '07:00', 'ZOOM', 'https://zoom.us/j/1000000004', null, '{}'::text[]),
  ('06', 3, 'JD Data Backup', 11, '06:00', '07:00', 'ZOOM', 'https://zoom.us/j/1000000005', null, '{}'::text[])
) as e(id, p, title, day, t1, t2, location, link, summary, decisions)
on conflict (id) do nothing;

-- ผู้เข้าร่วมประชุม: (ท้าย id ของประชุม, เลขผู้ใช้)
insert into public.meeting_attendees (meeting_id, user_id)
select ('eeeeeeee-0000-4000-8000-0000000000' || a.m)::uuid,
       ('aaaaaaaa-0000-4000-8000-00000000000' || a.u)::uuid
from (values
  ('01',2),('01',3),('01',4),('01',5),('01',6),('01',7),
  ('02',1),('02',2),('02',3),('02',4),
  ('03',2),('03',3),('03',4),('03',5),('03',6),('03',7),
  ('04',1),('04',2),('04',3),('04',4),('04',5),('04',6),('04',7),
  ('05',1),('05',2),('05',4),('05',6),
  ('06',1),('06',5),('06',6),('06',7)
) as a(m, u)
on conflict do nothing;

-- Action item จากที่ประชุม: (ท้าย id, ประชุม, รายละเอียด, เจ้าของ, วันครบกำหนด, task ที่สร้างแล้ว)
insert into public.meeting_action_items (id, meeting_id, description, owner_id, due_date, task_id)
select ('ffffffff-0000-4000-8000-0000000000' || i.id)::uuid,
       ('eeeeeeee-0000-4000-8000-0000000000' || i.m)::uuid,
       i.description,
       ('aaaaaaaa-0000-4000-8000-00000000000' || i.who)::uuid,
       current_date + i.due,
       case when i.task is not null then ('dddddddd-0000-4000-8000-0000000000' || i.task)::uuid end
from (values
  ('01', '01', 'Send the signed scope document to the client', 2, -18, null),
  ('02', '01', 'Book a weekly sync slot for the team',          2, -19, null),
  ('03', '02', 'Update wireframes with bigger buttons',         3,  -3, null),
  ('04', '02', 'Share the design tokens with developers',       3,   2, null),
  ('05', '03', 'Order backup sensors from a local supplier',    6,  -2, '04'),
  ('06', '03', 'Set up a staging server for API testing',       5,   3, null),
  ('07', '03', 'Write the first set of test cases',             7,   6, null)
) as i(id, m, description, who, due, task)
on conflict (id) do nothing;

-- วันหยุดในปฏิทินของโปรเจกต์ Voter Application
insert into public.unavailable_days (project_id, user_id, day)
select 'bbbbbbbb-0000-4000-8000-000000000001'::uuid, x.u::uuid, x.d
from (
  -- Pakin, Thanakorn และ Kritsada ไม่ทำงานวันเสาร์-อาทิตย์ ทั้งเดือนนี้และเดือนหน้า
  select u, d::date as d
  from unnest(array['aaaaaaaa-0000-4000-8000-000000000002',
                    'aaaaaaaa-0000-4000-8000-000000000004',
                    'aaaaaaaa-0000-4000-8000-000000000006']) as u,
       generate_series(date_trunc('month', current_date),
                       date_trunc('month', current_date) + interval '2 months' - interval '1 day',
                       interval '1 day') as d
  where extract(isodow from d) in (6, 7)
  union all
  -- วันลาเพิ่มเติมของแต่ละคน: (เลขผู้ใช้, จำนวนวันนับจากวันนี้)
  select 'aaaaaaaa-0000-4000-8000-00000000000' || v.u, current_date + v.k
  from (values (2, 3), (3, 1), (3, 9), (4, 8), (5, -2), (5, 6), (6, 2), (7, 4), (7, 12)) as v(u, k)
) as x
on conflict do nothing;

-- โน้ตของ PM บนปฏิทิน
insert into public.calendar_notes (id, project_id, day, note, created_by)
values
  ('99999999-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', null,
   'Every Saturday and Sunday is a day off unless a deadline is close.', 'aaaaaaaa-0000-4000-8000-000000000001'),
  ('99999999-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000001', current_date + 10,
   'Client demo at SWU — everyone please be available.', 'aaaaaaaa-0000-4000-8000-000000000001'),
  ('99999999-0000-4000-8000-000000000003', 'bbbbbbbb-0000-4000-8000-000000000001', current_date + 2,
   'Weekly sync moved to 9:00.', 'aaaaaaaa-0000-4000-8000-000000000001')
on conflict (id) do nothing;

-- คำเชิญที่ยังรอคำตอบ: เชิญ Onpreeya เข้าโปรเจกต์ Campus Quest Game
-- ลิงก์ในอีเมลคือ /invitations/demo-invite-game
insert into public.project_invitations (id, project_id, invitee_id, email, invited_by, token_hash, expires_at)
values ('88888888-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000004',
        'aaaaaaaa-0000-4000-8000-000000000007', 'onpreeya@example.com',
        'aaaaaaaa-0000-4000-8000-000000000001',
        encode(extensions.digest('demo-invite-game', 'sha256'), 'hex'), now() + interval '7 days')
on conflict (id) do nothing;

-- แจ้งเตือนตัวอย่าง
insert into public.notifications (id, user_id, actor_id, type, project_id, task_id, invitation_id, message, created_at)
values
  ('77777777-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000007',
   'aaaaaaaa-0000-4000-8000-000000000001', 'project_invited', 'bbbbbbbb-0000-4000-8000-000000000004', null,
   '88888888-0000-4000-8000-000000000001', 'Chalisa K. invited you to join Campus Quest Game', now() - interval '2 hours'),
  ('77777777-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001',
   'aaaaaaaa-0000-4000-8000-000000000003', 'task_status_changed', 'bbbbbbbb-0000-4000-8000-000000000001',
   'dddddddd-0000-4000-8000-000000000008', null, 'Nicha moved "Dashboard wireframe" to Review', now() - interval '5 hours'),
  ('77777777-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001',
   'aaaaaaaa-0000-4000-8000-000000000006', 'milestone_status_changed', 'bbbbbbbb-0000-4000-8000-000000000001',
   null, null, 'Kritsada set "Hardware Prototype" to Blocked: Waiting for sensor parts from the vendor', now() - interval '1 day')
on conflict (id) do nothing;
