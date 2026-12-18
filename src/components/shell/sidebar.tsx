"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { LayoutGrid, Plus, ReceiptText, Settings } from "lucide-react";
import { billStatus } from "@/lib/bill";
import { cn } from "@/lib/cn";
import { usePayup } from "@/store/payup";
import { useToday } from "@/components/store-gate";
import { ButtonLink } from "@/components/ui/button";
import { Wordmark } from "./logo";

const NAV = [
  { href: "/", label: "Overview", icon: LayoutGrid, match: (p: string) => p === "/" },
  { href: "/bills", label: "Bills", icon: ReceiptText, match: (p: string) => p.startsWith("/bills") && p !== "/bills/new" },
  { href: "/settings", label: "Settings", icon: Settings, match: (p: string) => p.startsWith("/settings") },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const now = useToday();
  const name = usePayup((s) => s.settings.profile.name);
  const overdue = usePayup((s) => s.bills.filter((b) => billStatus(b, now) === "overdue").length);

  // N starts a new bill from anywhere, unless you're typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "n" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable], dialog[open]")) return;
      e.preventDefault();
      router.push("/bills/new");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  return (
    <aside className="sticky top-0 flex h-dvh w-60 shrink-0 flex-col px-4 pt-6 pb-5">
      <Link href="/" className="mb-8 self-start rounded-control px-2 py-1">
        <Wordmark />
      </Link>

      <ButtonLink href="/bills/new" variant="primary" icon={<Plus />} className="justify-between">
        <span className="flex-1 text-left">New bill</span>
        <kbd className="rounded-sm bg-white/12 px-1.5 font-sans text-2xs text-white/70">N</kbd>
      </ButtonLink>

      <nav className="mt-6 flex flex-col gap-0.5" aria-label="Main">
        {NAV.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-9 items-center gap-3 rounded-control px-3 text-sm transition-colors duration-(--duration-fast)",
                active ? "bg-stone-2 font-medium text-ink" : "text-ink-2 hover:bg-stone-2/60 hover:text-ink",
              )}
            >
              <Icon className="size-4" strokeWidth={1.75} />
              <span className="flex-1">{label}</span>
              {label === "Bills" && overdue > 0 && (
                <span className="tabular text-xs text-overdue" title={`${overdue} overdue`}>
                  {overdue}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto px-3">
        <p className="truncate text-sm font-medium text-ink">{name}</p>
        <p className="text-xs text-ink-3">Bills are saved in this browser</p>
      </div>
    </aside>
  );
}
