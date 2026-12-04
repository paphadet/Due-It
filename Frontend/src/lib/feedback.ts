import { useSyncExternalStore } from 'react';

// Tiny global stores for toasts and confirmation dialogs, so any component
// (or mutation callback) can call `toast.error(err)` or `await confirm(...)`
// without threading props. Rendered by <FeedbackHost /> in the app layout.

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
// Toasts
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

export const errorMessage = (err: unknown) =>
  err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.';

export const toast = {
  success: (message: string) => push(message, 'success'),
  info: (message: string) => push(message, 'info'),
  error: (err: unknown) => push(typeof err === 'string' ? err : errorMessage(err), 'error'),
};

export const useToasts = () => useSyncExternalStore(toastStore.subscribe, toastStore.get);

// ---------------------------------------------------------------------
// Confirm
// ---------------------------------------------------------------------
export interface ConfirmRequest {
  title: string;
  message?: string;
  confirmLabel?: string;
  danger?: boolean;
  resolve: (ok: boolean) => void;
}

const confirmStore = createStore<ConfirmRequest | null>(null);

/** Opens the app's confirmation dialog. Resolves true when confirmed. */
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
