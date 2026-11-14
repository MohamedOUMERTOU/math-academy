import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { Toaster } from './sonner';

/** Mounts the shadcn/ui Toaster (sonner) once for the whole app. */
export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Toaster />
    </>
  );
}

interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const api: ToastApi = {
  success: (m) => toast.success(m),
  error: (m) => toast.error(m),
  info: (m) => toast.info(m),
};

/** Kept for existing call sites: `const toast = useToast(); toast.success('…')`. */
export function useToast(): ToastApi {
  return api;
}
