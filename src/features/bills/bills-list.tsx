"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Search, X } from "lucide-react";
import { billStatus, STATUS_LABEL } from "@/lib/bill";
import { formatDateShort } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { Bill, BillStatus } from "@/lib/types";
import { cn } from "@/lib/cn";
import { usePayup } from "@/store/payup";
import { useToday } from "@/components/store-gate";
import { Button, ButtonLink } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";

type Filter = "all" | BillStatus;
type SortKey = "issued" | "due" | "amount";

const FILTERS: Filter[] = ["all", "pending", "overdue", "partial", "paid", "cancelled"];

export function BillsList() {
  const router = useRouter();
  const now = useToday();
  const bills = usePayup((s) => s.bills);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "issued", dir: -1 });

  const rows = useMemo(() => bills.map((bill) => ({ bill, status: billStatus(bill, now) })), [bills, now]);

  const counts = useMemo(() => {
    const c = { all: rows.length } as Record<Filter, number>;
    FILTERS.slice(1).forEach((f) => (c[f] = rows.filter((r) => r.status === f).length));
    return c;
  }, [rows]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const value = (b: Bill) =>
      sort.key === "amount" ? b.amount : sort.key === "due" ? (b.dueDate ?? b.issueDate) : b.issueDate + b.createdAt;
    return rows
      .filter((r) => filter === "all" || r.status === filter)
      .filter(
        (r) =>
          !q ||
          r.bill.recipient.name.toLowerCase().includes(q) ||
          r.bill.title.toLowerCase().includes(q) ||
          r.bill.number.toLowerCase().includes(q),
      )
      .sort((a, b) => {
        const x = value(a.bill);
        const y = value(b.bill);
        return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
      });
  }, [rows, filter, query, sort]);

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: -1 }));

  return (
    <div className="animate-fade">
      <header className="flex items-end justify-between gap-8">
        <div>
          <h1 className="display text-3xl">Bills</h1>
          <p className="mt-2 text-base text-ink-2">Everything you&apos;ve billed, and where each one stands.</p>
        </div>
        <div className="hidden md:block">
          <ButtonLink href="/bills/new" variant="primary" icon={<Plus />}>
            New bill
          </ButtonLink>
        </div>
      </header>

      <div className="mt-8 flex flex-col-reverse gap-4 md:mt-10 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
        <div
          role="tablist"
          aria-label="Filter by status"
          className="-mx-5 flex gap-1 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {FILTERS.map((f) => {
            const active = filter === f;
            return (
              <button
                key={f}
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(f)}
                className={cn(
                  "flex h-8 shrink-0 items-center gap-2 rounded-pill px-3 text-sm whitespace-nowrap transition-colors duration-(--duration-fast)",
                  active ? "bg-ink text-white" : "text-ink-2 hover:bg-stone-2 hover:text-ink",
                )}
              >
                {f === "all" ? "All" : STATUS_LABEL[f]}
                <span className={cn("tabular text-xs", active ? "text-white/60" : "text-ink-3")}>{counts[f]}</span>
              </button>
            );
          })}
        </div>
        <label className="relative w-full lg:w-64">
          <span className="sr-only">Search bills</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, description, number"
            className="h-10 w-full rounded-pill bg-surface pr-3 pl-9 text-[16px] shadow-inset sm:text-sm lg:h-9 outline-none transition-shadow placeholder:text-ink-3 focus:shadow-[inset_0_0_0_1.5px_var(--color-carbon)] [&::-webkit-search-cancel-button]:hidden"
          />
        </label>
      </div>

      <div className="mt-4 overflow-hidden rounded-panel bg-surface shadow-inset">
        {/* Phones: one card per bill. */}
        <ul className="lg:hidden">
          {visible.map(({ bill, status }) => (
            <li key={bill.id} className="border-b border-rule last:border-b-0">
              <Link href={`/bills/${bill.id}`} className="flex items-start justify-between gap-4 px-4 py-3.5 active:bg-stone/60">
                <div className="min-w-0">
                  <p className="truncate text-base font-medium">{bill.recipient.name}</p>
                  <p className="truncate text-sm text-ink-2">{bill.title}</p>
                  <p className={cn("mt-1 text-xs", status === "overdue" ? "text-overdue" : "text-ink-3")}>
                    {bill.number}, {bill.dueDate ? `due ${formatDateShort(bill.dueDate, now)}` : "due on receipt"}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <p className={cn("text-base tabular", status === "cancelled" && "text-ink-3 line-through")}>
                    {formatMoney(bill.amount, bill.currency)}
                  </p>
                  <StatusBadge status={status} />
                </div>
              </Link>
            </li>
          ))}
        </ul>

        <table className="hidden w-full table-fixed text-left lg:table">
          <colgroup>
            <col className="hidden w-[100px] xl:table-column" />
            <col className="w-[148px]" />
            <col />
            <col className="hidden w-[84px] xl:table-column" />
            <col className="w-[104px]" />
            <col className="w-[104px]" />
            <col className="w-[152px]" />
          </colgroup>
          <thead>
            <tr className="border-b border-rule text-xs text-ink-3">
              <Th className="hidden xl:table-cell">Number</Th>
              <Th>Recipient</Th>
              <Th>Description</Th>
              <Th sort={sort} k="issued" onSort={toggleSort} className="hidden xl:table-cell">
                Issued
              </Th>
              <Th sort={sort} k="due" onSort={toggleSort}>
                Due
              </Th>
              <Th sort={sort} k="amount" onSort={toggleSort} align="right">
                Amount
              </Th>
              <Th align="right">Status</Th>
            </tr>
          </thead>
          <tbody>
            {visible.map(({ bill, status }) => (
              <tr
                key={bill.id}
                onClick={() => router.push(`/bills/${bill.id}`)}
                className="cursor-pointer border-b border-rule transition-colors duration-(--duration-fast) last:border-b-0 hover:bg-stone/60"
              >
                <td className="hidden px-5 py-3.5 text-sm whitespace-nowrap text-ink-2 tabular xl:table-cell">
                  {/* A real link keeps rows keyboard and middle-click friendly. */}
                  <Link href={`/bills/${bill.id}`} onClick={(e) => e.stopPropagation()} className="rounded-sm hover:text-ink">
                    {bill.number}
                  </Link>
                </td>
                <td className="truncate px-5 py-3.5 text-base font-medium">{bill.recipient.name}</td>
                <td className="truncate px-5 py-3.5 text-base text-ink-2">{bill.title}</td>
                <td className="hidden px-4 py-3.5 text-sm whitespace-nowrap text-ink-2 tabular xl:table-cell">{formatDateShort(bill.issueDate, now)}</td>
                <td className={cn("px-4 py-3.5 text-sm whitespace-nowrap tabular", status === "overdue" ? "text-overdue" : "text-ink-2")}>
                  {bill.dueDate ? formatDateShort(bill.dueDate, now) : "On receipt"}
                </td>
                <td className={cn("px-5 py-3.5 text-right text-base tabular", status === "cancelled" && "text-ink-3 line-through")}>
                  {formatMoney(bill.amount, bill.currency)}
                </td>
                <td className="px-5 py-3.5 text-right">
                  <StatusBadge status={status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {visible.length === 0 && (
          <div className="flex flex-col items-center gap-4 px-6 py-16 text-center">
            {query ? (
              <>
                <p className="text-base text-ink-2">No bills match &ldquo;{query.trim()}&rdquo;.</p>
                <Button size="sm" icon={<X />} onClick={() => setQuery("")}>
                  Clear search
                </Button>
              </>
            ) : bills.length === 0 ? (
              <>
                <p className="text-base text-ink-2">No bills yet. The first one takes about a minute.</p>
                <ButtonLink href="/bills/new" size="sm" variant="primary" icon={<Plus />}>
                  New bill
                </ButtonLink>
              </>
            ) : (
              <p className="text-base text-ink-2">{EMPTY[filter as BillStatus]}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const EMPTY: Record<BillStatus, string> = {
  pending: "Nothing waiting. Every open bill is either paid or past due.",
  overdue: "Nobody is late. Nice.",
  partial: "No part-paid bills.",
  paid: "No bills paid yet. They'll land here once you record a payment.",
  cancelled: "No cancelled bills.",
};

function Th({
  children,
  className,
  align,
  sort,
  k,
  onSort,
}: {
  children: string;
  className?: string;
  align?: "right";
  sort?: { key: SortKey; dir: 1 | -1 };
  k?: SortKey;
  onSort?: (k: SortKey) => void;
}) {
  const active = sort && k && sort.key === k;
  return (
    <th
      scope="col"
      aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : undefined}
      className={cn("px-5 py-3 font-normal", align === "right" && "text-right", className)}
    >
      {k && onSort ? (
        <button
          onClick={() => onSort(k)}
          className={cn("inline-flex items-center gap-1 hover:text-ink", active && "text-ink-2", align === "right" && "flex-row-reverse")}
        >
          {children}
          {active && (sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
        </button>
      ) : (
        children
      )}
    </th>
  );
}
