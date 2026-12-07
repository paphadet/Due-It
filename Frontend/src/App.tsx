// กำหนดเส้นทาง (route) ทั้งหมดของแอป และแยกหน้าที่ต้องล็อกอิน / ไม่ต้องล็อกอิน
import { lazy, Suspense } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import { buttonClass } from './components/ui/Button';
import { EmptyState, Spinner } from './components/ui/States';
import { useAuth } from './features/auth/AuthContext';

// โหลดแต่ละหน้าเมื่อเปิดใช้จริง หน้าล็อกอินจะได้ไม่ต้องโหลดทั้งแอป
const HomePage = lazy(() => import('./pages/HomePage'));
const InvitationPage = lazy(() => import('./pages/InvitationPage'));
const MeetingsPage = lazy(() => import('./pages/MeetingsPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const PlanPage = lazy(() => import('./pages/PlanPage'));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage'));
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

// ตัวโหลดเต็มจอ ระหว่างเช็กการล็อกอินหรือโหลดหน้า
function FullScreenSpinner() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status" aria-label="Loading">
      <Spinner className="size-8" />
    </div>
  );
}

/** หน้าที่ต้องล็อกอินก่อน ถ้ายังไม่ล็อกอินจะพาไปหน้า Sign in และจำไว้ว่าจะไปหน้าไหนต่อ (เช่น ลิงก์คำเชิญ) */
function Protected() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullScreenSpinner />;
  if (!user) return <Navigate to="/sign-in" replace state={{ from: `${location.pathname}${location.search}` }} />;
  return <Outlet />;
}

/** หน้า Sign in / Sign up / ลืมรหัสผ่าน: ถ้าล็อกอินอยู่แล้วจะพากลับเข้าแอป */
function GuestOnly() {
  const { user, loading } = useAuth();
  const from = (useLocation().state as { from?: string } | null)?.from;
  if (loading) return <FullScreenSpinner />;
  if (user) return <Navigate to={from ?? '/'} replace />;
  return <Outlet />;
}

// หน้า 404 เมื่อไม่พบเส้นทาง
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
