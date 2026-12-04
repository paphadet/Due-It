# DueIT

A project manager for small teams: projects, milestones (Gantt), a Kanban task board, meeting minutes, a team availability calendar, a personal plan calendar and notifications.

| Folder       | Stack                                                                 |
| ------------ | --------------------------------------------------------------------- |
| `Frontend/`  | Vite, React 19, TypeScript, Tailwind CSS 4, TanStack Query, dnd-kit    |
| `Backend/`   | Node.js, Express 5 (JavaScript), zod, Nodemailer                       |
| Database     | Supabase (Postgres + Auth)                                             |

The browser only talks to the Express API. The API uses the Supabase **secret key**, and every table has Row Level Security turned on with no policies, so the database cannot be reached directly with the publishable key. Permissions are checked in the API (see [Permissions](#permissions)). The frontend needs no Supabase keys and no `.env` file.

## 1. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste all of [`Backend/supabase/schema.sql`](Backend/supabase/schema.sql) and run it. The file is safe to run again.
   - The **SAMPLE DATA** section at the bottom creates demo accounts and projects (see [Demo accounts](#demo-accounts)). Delete that section before running it for a real team.
3. **Project Settings → API Keys**: copy the Project URL, the publishable key and a secret key into `Backend/.env` (copy `Backend/.env.example` first).
4. **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:5173`
   - **Redirect URLs**: add both:
     - `http://localhost:5173/sign-in` (after confirming an email)
     - `http://localhost:5173/reset-password` (forgot-password link)
5. Optional for development: **Authentication → Sign In / Providers → Email**, turn off **Confirm email** so new accounts can sign in right away.

## 2. Email for team invitations (Gmail)

Invitations to join a project are sent by email. Everything else (task assigned, meeting invite, due soon, overdue …) is an in-app notification only.

1. On the Gmail account that will send the mail, turn on **2-Step Verification**.
2. Create an **App Password** at <https://myaccount.google.com/apppasswords>.
3. In `Backend/.env` set `SMTP_USER` to the Gmail address and `SMTP_PASS` to the 16-character app password. Keep `SMTP_HOST=smtp.gmail.com` and `SMTP_PORT=465`.

If `SMTP_USER` is empty the API prints each invitation email, including its link, to the terminal instead. This is handy for local testing. Gmail allows about 500 emails a day.

## 3. Run locally

```bash
# terminal 1
cd Backend && npm install && npm run dev     # http://localhost:4000

# terminal 2
cd Frontend && npm install && npm run dev    # http://localhost:5173 (proxies /api to :4000)
```

Check <http://localhost:4000/api/health>. It should say `"supabase":"connected"`. The API also prints a warning at startup when something is wrong.

If it says `Table public.profiles is missing`, `schema.sql` has not been run in the project that `SUPABASE_URL` points to. Open that project's SQL Editor, run the whole file again, and check that the result pane says **Success**. The SQL Editor undoes the entire file when any statement fails, so one red error means nothing was created.

Other commands:

| Where       | Command            | What it does                               |
| ----------- | ------------------ | ------------------------------------------ |
| `Backend/`  | `npm test`         | Unit tests (progress / health maths, auth) |
| `Frontend/` | `npm run typecheck`| TypeScript check                           |
| `Frontend/` | `npm run build`    | Type check + production build to `dist/`   |

## 4. Deploy to Vercel

The app is deployed as **two Vercel projects from the same GitHub repo**:
- The backend runs as one serverless function. Vercel uses the default export of `Backend/src/app.js`.
- The frontend is static. Its [`vercel.json`](Frontend/vercel.json) forwards `/api/*` to the backend, so the browser only talks to one domain and needs no CORS.

1. Push the repo to GitHub.
2. **Backend project.** In Vercel choose **Add New → Project**, import the repo and set:
   - **Root Directory**: `Backend`. The Framework Preset should become **Express**.
   - **Environment Variables**: everything from `Backend/.env` except `PORT`. Set `CLIENT_ORIGIN` to the frontend URL from step 4, for example `https://dueit.vercel.app`; it can be fixed after step 4. Email links use this URL.
   - Deploy, then open `https://<backend>.vercel.app/api/health`. It should say `"supabase":"connected"`.
   - [`Backend/vercel.json`](Backend/vercel.json) runs the function in Tokyo (`hnd1`), next to the Supabase database. Pick the region that matches your Supabase project.
3. In [`Frontend/vercel.json`](Frontend/vercel.json), replace `YOUR-BACKEND.vercel.app` with the backend's domain, then commit and push.
4. **Frontend project.** Import the same repo again, with **Root Directory** `Frontend` (Framework Preset **Vite**). No environment variables are needed. Deploy.
5. If `CLIENT_ORIGIN` was a guess in step 2, set it to the real frontend URL and **Redeploy** the backend. Environment variables apply only to new deployments.
6. **Supabase → Authentication → URL Configuration**:
   - **Site URL**: the frontend URL.
   - **Redirect URLs**: add `https://<frontend>/sign-in` and `https://<frontend>/reset-password`.

Every later push to the repo redeploys both projects.

The demo accounts from the sample data have a published password. Before real people use the site, delete them (Supabase → Authentication → Users) or run `schema.sql` without the SAMPLE DATA section on a fresh project.

## Demo accounts

All demo accounts use the password **`DueIt-demo-2026`**. Project dates are relative to the day you run the SQL, so the timelines always look "live".

| Email                   | Name       | Use it to see                                            |
| ----------------------- | ---------- | -------------------------------------------------------- |
| `chalisa@example.com`   | Chalisa K. | The project manager view (PM of every demo project)      |
| `pakin@example.com`     | Pakin      | A team member: can move only their own tasks             |
| `onpreeya@example.com`  | Onpreeya   | A pending invitation to the Game project (Notifications) |
| `nicha@example.com`, `thanakorn@example.com`, `pimchanok@example.com`, `kritsada@example.com` | | Other team members |

Onpreeya's invitation can also be opened from the email-style link `http://localhost:5173/invitations/demo-invite-game`.

## Permissions

Roles are per project: the person who creates a project is its **PM**, and a PM can make other members PM too. The job title on a profile ("Junior PM", "Dev", "QA") is only a label.

| Action                                                   | PM  | Member                         |
| -------------------------------------------------------- | :-: | ------------------------------ |
| See every tab of the project                             | ✓   | ✓                              |
| Edit / complete / delete the project, invite and remove people | ✓ | Leave the project only   |
| Create, edit, delete milestones                          | ✓   | —                              |
| Change a milestone's status (with a note)                | ✓   | Milestones they own            |
| Create, edit, delete tasks                               | ✓   | —                              |
| Move a task (drag or status menu)                        | ✓   | Tasks assigned to them         |
| Create a meeting                                         | ✓   | ✓                              |
| Edit a meeting, write minutes and action items           | ✓   | Meetings they created          |
| Send an action item as a task                            | ✓   | —                              |
| Mark own days off on the calendar                        | ✓ (own row) | ✓ (own row)           |
| Add calendar notes ("Every Saturday and Sunday off")     | ✓   | —                              |

People outside a project get **404** for everything in it. New members must already have a DueIT account. They are invited by email and join only after they click **Accept**, either in the email link or on the Notifications page.

## How the numbers are calculated

All calculations live in [`Backend/src/services/stats.js`](Backend/src/services/stats.js). "Today" uses `APP_TIMEZONE` (default `Asia/Bangkok`). Dates are Gregorian everywhere.

- **Progress** = done tasks ÷ tasks that are not cancelled.
- **Expected progress** = share of the project's calendar time that has passed. This is the red marker on the progress bar.
- **Health** (only for running projects):
  - **Delayed**: past the delivery date, or a milestone is past its end date and not done.
  - **At risk**: any task is overdue, or progress is more than **15 points** behind expected.
  - **On track**: everything else.
- **Open task** = To Do, In Progress or Review. **Overdue** = open and the due date has passed.
- **Due-soon and overdue reminders** are created when a user opens their notifications. A per-user key stops the same reminder from being sent twice, so no cron job is needed.

## API

Every route is under `/api`, takes and returns JSON, and needs `Authorization: Bearer <accessToken>`, except register, login, refresh, forgot-password and health. Errors look like `{ "error": "…", "field": "…" }`.

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout` | Accounts and sessions |
| GET | `/auth/me` | Signed-in user |
| POST | `/auth/forgot-password`, `/auth/reset-password` | Reset uses the recovery token as Bearer |
| GET / PATCH | `/users/collaborators`, `/users/me` | People you share a project with; edit your profile |
| GET / POST | `/projects` | List with counts; create and invite |
| GET / PATCH / DELETE | `/projects/:id` | PATCH accepts `completed: true/false` |
| GET | `/projects/:id/dashboard` | Summary, milestones, workload, latest meeting, deadlines |
| GET / PATCH / DELETE | `/projects/:id/members[/:userId]` | Roles; remove or leave |
| GET / POST / DELETE | `/projects/:id/invitations[/:invId]`, `POST …/:invId/resend` | PM only |
| GET / POST / PATCH / DELETE | `/projects/:id/milestones[/:msId]` | `?include=tasks` |
| GET / POST / PATCH / DELETE | `/projects/:id/tasks[/:taskId]` | Members may only send `status` / `position` |
| GET / POST / PATCH / DELETE | `/projects/:id/meetings[/:meetingId]` | Minutes are `summary` + `decisions[]` |
| POST / PATCH / DELETE | `/projects/:id/meetings/:meetingId/action-items[/:itemId]` | |
| POST | `/projects/:id/meetings/:meetingId/action-items/:itemId/send-to-task` | PM only |
| GET / PUT | `/projects/:id/availability?month=`, `/projects/:id/availability/me` | Team days off |
| POST / DELETE | `/projects/:id/notes[/:noteId]` | Calendar notes, PM only |
| GET | `/tasks/follow-up?days=7` | Overdue or due soon, across projects |
| GET | `/meetings?scope=upcoming\|past` | Across projects |
| GET | `/calendar?month=` | Personal plan calendar |
| GET / POST | `/invitations`, `/invitations/lookup/:token`, `/invitations/:id/accept`, `/invitations/:id/decline` | |
| GET / POST | `/notifications`, `/notifications/unread-count`, `/notifications/read-all`, `/notifications/:id/read` | |

## Project structure

```
Backend/
  supabase/schema.sql      tables, triggers, RLS, sample data
  src/app.js, server.js    Express app / entry point
  src/routes/              one file per resource
  src/services/            stats, serializers, invitations, notifications
  src/middleware/          project access (member / PM), error handler
  test/                    node:test
Frontend/
  src/pages/               one file per screen (project/ = the five project tabs)
  src/features/            components + hooks per area (projects, tasks, meetings, calendar …)
  src/components/          layout (sidebar, headers) and UI primitives
  src/lib/                 API client, query keys, dates, labels
  src/types/api.ts         response types
```
