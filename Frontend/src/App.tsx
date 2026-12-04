import { lazy, Suspense } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import { buttonClass } from './components/ui/Button';
import { EmptyState, Spinner } from './components/ui/States';
import { useAuth } from './features/auth/AuthContext';

// Pages load on demand, so the sign-in screen does not download the whole app
// (and the app does not download supabase-js, which only the auth pages use).
const HomePage = lazy(() => import('./pages/HomePage'));
const InvitationPage = lazy(() => import('./pages/InvitationPage'));
const MeetingsPage = lazy(() => import('./pages/MeetingsPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const PlanPage = lazy(() => import('./pages/PlanPage'));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage'));
const AuthCallbackPage = lazy(() => import('./pages/auth/AuthCallbackPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));
const SignInPage = lazy(() => import('./pages/auth/SignInPage'));
const SignUpPage = lazy(() => import('./pages/auth/SignUpPage'));
const CalendarTab = lazy(() => import('./pages/project/CalendarTab'));
const DashboardTab = lazy(() => import('./pages/project/DashboardTab'));
const MilestonesTab = lazy(() => import('./pages/project/MilestonesTab'));
const MinutesTab = lazy(() => import('./pages/project/MinutesTab'));
const ProjectLayout = lazy(() => import('./pages/project/ProjectLayout'));
const TasksTab = lazy(() => import('./pages/project/TasksTab'));

function FullScreenSpinner() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status" aria-label="Loading">
      <Spinner className="size-8" />
    </div>
  );
}

/** Signed-in pages. Remembers where the user was going (e.g. an invitation link). */
function Protected() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullScreenSpinner />;
  if (!user) return <Navigate to="/sign-in" replace state={{ from: `${location.pathname}${location.search}` }} />;
  return <Outlet />;
}

/** Sign in / sign up / forgot password: signed-in users go back to the app. */
function GuestOnly() {
  const { user, loading } = useAuth();
  const from = (useLocation().state as { from?: string } | null)?.from;
  if (loading) return <FullScreenSpinner />;
  if (user) return <Navigate to={from ?? '/'} replace />;
  return <Outlet />;
}

function NotFoundPage() {
  return (
    <EmptyState
      title="Page not found"
      action={
        <Link to="/" className={buttonClass({ variant: 'outline', size: 'sm' })}>
          Go to Home
        </Link>
      }
    >
      The page you are looking for does not exist.
    </EmptyState>
  );
}

export default function App() {
  return (
    <Suspense fallback={<FullScreenSpinner />}>
      <Routes>
        <Route element={<GuestOnly />}>
          <Route path="/sign-in" element={<SignInPage />} />
          <Route path="/sign-up" element={<SignUpPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />

        <Route element={<Protected />}>
          <Route element={<AppLayout />}>
            <Route index element={<HomePage />} />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="projects/:projectId" element={<ProjectLayout />}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<DashboardTab />} />
              <Route path="milestones" element={<MilestonesTab />} />
              <Route path="tasks" element={<TasksTab />} />
              <Route path="minutes" element={<MinutesTab />} />
              <Route path="calendar" element={<CalendarTab />} />
            </Route>
            <Route path="plan" element={<PlanPage />} />
            <Route path="meetings" element={<MeetingsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="invitations/:token" element={<InvitationPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
