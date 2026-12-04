import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokenStore } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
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

  const handleSession = useCallback((data) => {
    tokenStore.set(data);
    setUser(data.user);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      login: async (identifier, password) => handleSession(await api.login(identifier, password)),
      /** Resolves to { needsConfirmation: true, email } when Supabase requires email confirmation. */
      register: async (username, email, password) => {
        const data = await api.register(username, email, password);
        if (data.needsConfirmation) return data;
        handleSession(data);
        return { needsConfirmation: false };
      },
      logout: async () => {
        await api.logout().catch(() => {});
        tokenStore.clear();
        setUser(null);
      },
    }),
    [user, loading, handleSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
