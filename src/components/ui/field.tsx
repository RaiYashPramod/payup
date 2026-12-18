import type { ComponentProps, ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export const controlClass =
  // 16px on phones stops iOS from zooming into the field on focus.
  "w-full rounded-control bg-surface px-3 text-[16px] text-ink shadow-inset outline-none sm:text-base " +
  "transition-shadow duration-(--duration-fast) ease-(--ease-out) " +
  "hover:shadow-[inset_0_0_0_1px_var(--color-rule-strong)] " +
  "focus:shadow-[inset_0_0_0_1.5px_var(--color-carbon)] focus-visible:outline-none " +
  "aria-invalid:shadow-[inset_0_0_0_1.5px_var(--color-overdue)]";

export function Field({
  label,
  hint,
  error,
  optional,
  htmlFor,
  className,
  children,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="flex items-baseline justify-between text-sm font-medium text-ink">
        {label}
        {optional && <span className="text-xs font-normal text-ink-3">Optional</span>}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs text-overdue">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-ink-3">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({ className, ...rest }: ComponentProps<"input">) {
  return <input className={cn(controlClass, "h-10", className)} {...rest} />;
}

export function Textarea({ className, ...rest }: ComponentProps<"textarea">) {
  return <textarea className={cn(controlClass, "min-h-24 resize-none py-2.5 leading-6", className)} {...rest} />;
}

export function Select({
  className,
  wrapperClassName,
  children,
  ...rest
}: ComponentProps<"select"> & { wrapperClassName?: string }) {
  return (
    <div className={cn("relative", wrapperClassName)}>
      <select className={cn(controlClass, "h-10 appearance-none pr-9", className)} {...rest}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-3" />
    </div>
  );
}
