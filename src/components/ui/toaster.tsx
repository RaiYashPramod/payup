"use client";

import { useToast } from "@/store/toast";

export function Toaster() {
  const { toast, dismiss } = useToast();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-22 z-50 px-4 md:bottom-6 flex justify-center">
      {toast && (
        <div
          key={toast.id}
          className="pointer-events-auto flex h-10 animate-rise items-center gap-4 rounded-pill bg-ink pr-2 pl-4 text-sm text-white shadow-float"
        >
          <span>{toast.message}</span>
          {toast.action ? (
            <button
              className="h-7 rounded-pill px-3 font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
              onClick={() => {
                toast.action?.run();
                dismiss();
              }}
            >
              {toast.action.label}
            </button>
          ) : (
            <span className="w-2" />
          )}
        </div>
      )}
    </div>
  );
}
