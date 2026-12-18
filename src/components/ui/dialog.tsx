import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { IconButton } from "./button";

/** Native <dialog>: focus trapping, Escape and top-layer stacking come for free. */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(440px,calc(100vw-32px))] rounded-panel bg-surface p-0 text-ink shadow-float open:animate-rise backdrop:animate-fade"
    >
      <div className="flex items-start justify-between gap-4 px-6 pt-5">
        <div>
          <h2 className="text-lg font-medium tracking-(--tracking-heading)">{title}</h2>
          {description && <p className="mt-1 text-sm text-ink-2">{description}</p>}
        </div>
        <IconButton label="Close" onClick={onClose} className="-mr-2">
          <X />
        </IconButton>
      </div>
      {children && <div className="px-6 pt-5">{children}</div>}
      {footer && <div className="mt-6 flex justify-end gap-2 border-t border-rule px-6 py-4">{footer}</div>}
    </dialog>
  );
}
