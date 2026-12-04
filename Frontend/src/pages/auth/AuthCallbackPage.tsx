import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../../features/auth/AuthLayout';
import { FormMessage, authSwitchClass } from '../../features/auth/AuthFields';
import { useAuth } from '../../features/auth/AuthContext';
import { api } from '../../lib/api';
import { clearOAuthStorage, oauthClient } from '../../lib/supabase';
import type { Session, User } from '../../types/api';

// The code can be exchanged only once; StrictMode runs effects twice.
let exchange: Promise<{ session: Session; user: User }> | null = null;

async function finishGoogleSignIn(code: string) {
  if (!oauthClient) throw new Error('Google sign-in is not set up.');
  const { data, error } = await oauthClient.auth.exchangeCodeForSession(code);
  clearOAuthStorage();
  if (error || !data.session) throw new Error(error?.message ?? 'Google sign-in failed.');
  const session = {
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
    expiresAt: data.session.expires_at,
  };
  const { user } = await api.meWithToken(session.accessToken);
  return { session, user };
}

/** Google redirects back here with ?code=… after sign-in. */
export default function AuthCallbackPage() {
  const { startSession } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const problem = params.get('error_description');
    if (!code) {
      setError(problem ?? 'Google did not send a sign-in code.');
      return;
    }
    exchange ??= finishGoogleSignIn(code);
    exchange
      .then(({ session, user }) => {
        startSession(session, user);
        navigate('/', { replace: true });
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => {
        exchange = null;
      });
  }, [navigate, startSession]);

  return (
    <AuthLayout title={error ? 'Sign-in failed' : 'Signing you in…'}>
      {error && (
        <>
          <FormMessage>{error}</FormMessage>
          <p className={authSwitchClass}>
            <Link to="/sign-in">Back to sign-in</Link>
          </p>
        </>
      )}
    </AuthLayout>
  );
}
