import AuthLayout from '../components/AuthLayout.jsx';
import PillButton from '../components/PillButton.jsx';
import { useAuth } from '../auth.jsx';

// Placeholder landing page after sign-in until the dashboard is designed.
export default function Home() {
  const { user, logout } = useAuth();
  return (
    <AuthLayout title={`Hi, ${user.username}!`}>
      <p className="auth-switch">{`Signed in as ${user.email}`}</p>
      <PillButton type="button" onClick={logout}>
        Sign out
      </PillButton>
    </AuthLayout>
  );
}
