// Context ของการล็อกอิน: ผู้ใช้ปัจจุบัน และฟังก์ชัน login / register / logout
import { createContext, useContext } from 'react';
import type { User } from '../../types/api';

export interface AuthValue {
  user: User | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  /** คืน { needsConfirmation: true, email } ถ้า Supabase ให้ยืนยันอีเมลก่อน */
  register: (
    username: string,
    email: string,
    password: string,
  ) => Promise<{ needsConfirmation: boolean; email?: string }>;
  logout: () => Promise<void>;
  /** อัปเดตข้อมูลผู้ใช้ที่เก็บไว้ หลังแก้โปรไฟล์ */
  setUser: (user: User) => void;
}

export const AuthContext = createContext<AuthValue | null>(null);

/** ใช้ข้อมูลการล็อกอินจาก AuthProvider */
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}

/** ผู้ใช้ที่ล็อกอินอยู่ ใช้ในหน้าที่อยู่หลัง <Protected> (ล็อกอินแล้วแน่นอน) */
export function useUser() {
  const { user } = useAuth();
  if (!user) throw new Error('useUser needs a signed-in user');
  return user;
}
