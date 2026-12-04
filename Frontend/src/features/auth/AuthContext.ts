import { createContext, useContext } from 'react';
import type { Session, User } from '../../types/api';

export interface AuthValue {
  user: User | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  /** Resolves to { needsConfirmation: true, email } when Supabase requires email confirmation. */
  register: (
    username: string,
    email: string,
    password: string,
  ) => Promise<{ needsConfirmation: boolean; email?: string }>;
  logout: () => Promise<void>;
  /** Stores a session obtained elsewhere (Google sign-in). */
  startSession: (session: Session, user: User) => void;
  /** Replaces the cached user after a profile change. */
  setUser: (user: User) => void;
}

export const AuthContext = createContext<AuthValue | null>(null);

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}

/** The signed-in user, for pages behind <Protected>. */
export function useUser() {
  const { user } = useAuth();
  if (!user) throw new Error('useUser needs a signed-in user');
  return user;
}
