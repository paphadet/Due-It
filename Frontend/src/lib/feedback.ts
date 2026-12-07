import { useSyncExternalStore } from 'react';

// store เล็กๆ สำหรับ toast และกล่องยืนยัน ให้ทุก component (หรือ callback ของ mutation)
// เรียก toast.error(err) หรือ await confirm(...) ได้เลย โดยไม่ต้องส่ง props ต่อกันหลายชั้น
// ตัวที่แสดงผลคือ <FeedbackHost /> ใน layout ของแอป

// store แบบง่ายที่ใช้คู่กับ useSyncExternalStore
function createStore<T>(initial: T) {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set: (next: T) => {
      state = next;
      listeners.forEach((l) => l());
    },
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

// ---------------------------------------------------------------------
// Toast (ข้อความแจ้งชั่วคราวที่มุมจอ)
// ---------------------------------------------------------------------
export interface Toast {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

const toastStore = createStore<Toast[]>([]);
let nextId = 1;

function push(message: string, tone: Toast['tone']) {
  const id = nextId++;
  toastStore.set([...toastStore.get(), { id, message, tone }].slice(-4));
  window.setTimeout(() => dismissToast(id), tone === 'error' ? 6000 : 3500);
}

export function dismissToast(id: number) {
  toastStore.set(toastStore.get().filter((t) => t.id !== id));
}

// ดึงข้อความจาก error ไว้แสดงให้ผู้ใช้
export const errorMessage = (err: unknown) =>
  err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.';

export const toast = {
  success: (message: string) => push(message, 'success'),
  info: (message: string) => push(message, 'info'),
  error: (err: unknown) => push(typeof err === 'string' ? err : errorMessage(err), 'error'),
};

export const useToasts = () => useSyncExternalStore(toastStore.subscribe, toastStore.get);

// ---------------------------------------------------------------------
// กล่องยืนยัน (Confirm)
// ---------------------------------------------------------------------
export interface ConfirmRequest {
  title: string;
  message?: string;
  confirmLabel?: string;
  danger?: boolean;
  resolve: (ok: boolean) => void;
}

const confirmStore = createStore<ConfirmRequest | null>(null);

/** เปิดกล่องยืนยันของแอป คืน true ถ้าผู้ใช้กดยืนยัน */
export function confirm(options: Omit<ConfirmRequest, 'resolve'>) {
  confirmStore.get()?.resolve(false);
  return new Promise<boolean>((resolve) => {
    confirmStore.set({
      ...options,
      resolve: (ok) => {
        confirmStore.set(null);
        resolve(ok);
      },
    });
  });
}

export const useConfirmRequest = () => useSyncExternalStore(confirmStore.subscribe, confirmStore.get);
