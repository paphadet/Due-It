import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import TextField from '../components/TextField.jsx';
import PillButton from '../components/PillButton.jsx';
import { useAuth } from '../auth.jsx';
import googleIcon from '../assets/google.svg';
import dividerLine from '../assets/divider-line.svg';

export default function SignIn() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const notice = useLocation().state?.notice;
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setError('Please enter your username/email and password.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await login(identifier, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Welcome Back!">
      <button
        type="button"
        className="google-button"
        onClick={() => setError('Google sign-in is not set up yet.')}
      >
        <img src={googleIcon} alt="" width="30" height="30" />
        Sign in with Google
      </button>

      <div className="auth-divider" role="separator">
        <img src={dividerLine} alt="" width="160" height="1" />
        <span>Or</span>
        <img src={dividerLine} alt="" width="160" height="1" />
      </div>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="auth-fields">
          <TextField
            label="Username / Email"
            name="identifier"
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
          />
          <TextField
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <button
          type="button"
          className="text-link forgot-link"
          onClick={() => setError('Password reset is not available yet.')}
        >
          Forgot Password?
        </button>

        {error ? (
          <p className="auth-form-error" role="alert">
            {error}
          </p>
        ) : (
          notice && (
            <p className="auth-form-error auth-form-notice" role="status">
              {notice}
            </p>
          )
        )}

        <PillButton type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </PillButton>
      </form>

      <p className="auth-switch">
        {'Don’t have an account?  '}
        <Link to="/sign-up">Sign-up</Link>
      </p>
    </AuthLayout>
  );
}
