import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-control font-medium select-none " +
  "transition-[background-color,box-shadow,color,transform] duration-(--duration-fast) ease-(--ease-out) " +
  "active:translate-y-px disabled:opacity-40 disabled:active:translate-y-0 [&_svg]:shrink-0";

const variants: Record<Variant, string> = {
  primary: "bg-ink text-white hover:bg-ink/88",
  secondary: "bg-surface text-ink shadow-inset hover:bg-stone",
  ghost: "text-ink-2 hover:bg-stone-2 hover:text-ink",
  danger: "text-overdue hover:bg-overdue-soft",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-sm [&_svg]:size-3.5",
  md: "h-10 px-4 text-sm [&_svg]:size-4",
  lg: "h-12 px-5 text-base [&_svg]:size-4.5",
};

type Common = { variant?: Variant; size?: Size; icon?: ReactNode; className?: string };

export function buttonClass({ variant = "secondary", size = "md", className }: Common = {}) {
  return cn(base, variants[variant], sizes[size], className);
}

export function Button({ variant, size, icon, className, children, type = "button", ...rest }: Common & ComponentProps<"button">) {
  return (
    <button type={type} className={buttonClass({ variant, size, className })} {...rest}>
      {icon}
      {children}
    </button>
  );
}

export function ButtonLink({ variant, size, icon, className, children, ...rest }: Common & ComponentProps<typeof Link>) {
  return (
    <Link className={buttonClass({ variant, size, className })} {...rest}>
      {icon}
      {children}
    </Link>
  );
}

export function IconButton({ label, className, children, ...rest }: { label: string } & ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-8 items-center justify-center rounded-control text-ink-3 transition-colors duration-(--duration-fast) hover:bg-stone-2 hover:text-ink [&_svg]:size-4",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
