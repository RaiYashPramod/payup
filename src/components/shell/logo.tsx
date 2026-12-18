import { cn } from "@/lib/cn";

/** A receipt torn off the roll: the mark. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 24" className={cn("h-6 w-5", className)} aria-hidden>
      <path
        d="M3 1.5h14a1 1 0 0 1 1 1V21l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L2 21V2.5a1 1 0 0 1 1-1Z"
        fill="currentColor"
      />
      <path d="M6 7h8M6 10.5h5M6 14.5h8" stroke="var(--color-stone)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-ink", className)}>
      <LogoMark />
      <span className="text-[19px] font-semibold tracking-[-0.04em]">payup</span>
    </span>
  );
}
