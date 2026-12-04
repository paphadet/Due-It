import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../../features/auth/AuthLayout';
import GoogleButton from '../../features/auth/GoogleButton';
import { FormMessage, PillButton, TextField, authSwitchClass } from '../../features/auth/AuthFields';
import { useAuth } from '../../features/auth/AuthContext';

interface LocationState {
  notice?: string;
  from?: string;
}

export default function SignInPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const state = (useLocation().state ?? {}) as LocationState;
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setError('Please enter your username/email and password.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await login(identifier, password);
      navigate(state.from ?? '/', { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Welcome Back!">
      <GoogleButton onError={setError} />

      <form className="flex w-full flex-col items-center" onSubmit={handleSubmit} noValidate>
        <div className="mt-[22px] flex w-full flex-col gap-[17px]">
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

        <Link to="/forgot-password" className="mt-[9px] self-end text-sm text-body underline underline-offset-2">
          Forgot Password?
        </Link>

        {error ? (
          <FormMessage>{error}</FormMessage>
        ) : (
          state.notice && <FormMessage tone="notice">{state.notice}</FormMessage>
        )}

        <PillButton type="submit" disabled={submitting} className={error || state.notice ? 'mt-3' : undefined}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </PillButton>
      </form>

      <p className={authSwitchClass}>
        {'Don’t have an account?  '}
        <Link to="/sign-up" state={state.from ? { from: state.from } : undefined}>
          Sign-up
        </Link>
      </p>
    </AuthLayout>
  );
}
