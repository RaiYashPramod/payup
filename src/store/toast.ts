"use client";

import { create } from "zustand";

type Toast = { id: number; message: string; action?: { label: string; run: () => void } };

type ToastState = {
  toast: Toast | null;
  show: (message: string, action?: Toast["action"]) => void;
  dismiss: () => void;
};

let counter = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

export const useToast = create<ToastState>((set) => ({
  toast: null,
  show: (message, action) => {
    clearTimeout(timer);
    const id = ++counter;
    set({ toast: { id, message, action } });
    timer = setTimeout(() => set((s) => (s.toast?.id === id ? { toast: null } : s)), action ? 6000 : 2600);
  },
  dismiss: () => set({ toast: null }),
}));

export const toast = (message: string, action?: Toast["action"]) => useToast.getState().show(message, action);
