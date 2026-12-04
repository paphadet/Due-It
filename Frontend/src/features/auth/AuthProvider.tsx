import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, SESSION_EXPIRED_EVENT, tokenStore } from '../../lib/api';
import { queryClient } from '../../lib/queryClient';
import type { Session, User } from '../../types/api';
import { AuthContext, type AuthValue } from './AuthContext';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => Boolean(tokenStore.get()));

  // Restore the session from saved tokens.
  useEffect(() => {
    if (!tokenStore.get()) return;
    api
      .me()
      .then(({ user }) => setUser(user))
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, []);

  // A refresh token that no longer works signs the user out everywhere.
  useEffect(() => {
    const onExpired = () => {
      tokenStore.clear();
      queryClient.clear();
      setUser(null);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  const startSession = useCallback((session: Session, nextUser: User) => {
    queryClient.clear();
    tokenStore.set(session);
    setUser(nextUser);
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      loading,
      login: async (identifier, password) => {
        const { user: nextUser, ...session } = await api.login(identifier, password);
        startSession(session, nextUser);
      },
      register: async (username, email, password) => {
        const data = await api.register(username, email, password);
        if ('needsConfirmation' in data) return { needsConfirmation: true, email: data.email };
        const { user: nextUser, ...session } = data;
        startSession(session, nextUser);
        return { needsConfirmation: false };
      },
      logout: async () => {
        await api.logout().catch(() => {});
        tokenStore.clear();
        queryClient.clear();
        setUser(null);
      },
      startSession,
      setUser,
    }),
    [user, loading, startSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
