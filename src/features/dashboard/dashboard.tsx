"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { billStatus, openClaim, paidTotal, remaining } from "@/lib/bill";
import { daysBetween, formatDateShort } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { Bill, BillStatus } from "@/lib/types";
import { cn } from "@/lib/cn";
import { usePayup } from "@/store/payup";
import { useToday } from "@/components/store-gate";
import { Button, ButtonLink } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { RecordPaymentDialog } from "@/features/bills/record-payment-dialog";

type Row = { bill: Bill; status: BillStatus };

export function Dashboard() {
  const now = useToday();
  const bills = usePayup((s) => s.bills);
  const currency = usePayup((s) => s.settings.defaultCurrency);
  const [paying, setPaying] = useState<Bill | null>(null);

  const data = useMemo(() => {
    const rows: Row[] = bills.map((bill) => ({ bill, status: billStatus(bill, now) }));
    // Totals only add up bills in the default currency; others are counted separately.
    const inCurrency = rows.filter((r) => r.bill.currency === currency);
    const sum = (list: Row[], f: (b: Bill) => number) => list.reduce((n, r) => n + f(r.bill), 0);
    const open = inCurrency.filter((r) => r.status !== "paid" && r.status !== "cancelled");
    const overdue = open.filter((r) => r.status === "overdue");
    const pending = open.filter((r) => r.status !== "overdue");
    const live = inCurrency.filter((r) => r.status !== "cancelled");
    return {
      owed: sum(open, remaining),
      openCount: open.length,
      collected: sum(live, paidTotal),
      collectedCount: live.filter((r) => paidTotal(r.bill) > 0).length,
      pending: sum(pending, remaining),
      pendingCount: pending.length,
      overdue: sum(overdue, remaining),
      overdueCount: overdue.length,
      otherCurrencies: rows.filter((r) => r.bill.currency !== currency && r.status !== "cancelled").length,
      recent: [...rows].sort((a, b) => (a.bill.createdAt < b.bill.createdAt ? 1 : -1)).slice(0, 6),
      attention: rows
        .filter((r) => openClaim(r.bill) || r.status === "overdue")
        .sort((a, b) => Number(!!openClaim(b.bill)) - Number(!!openClaim(a.bill))),
    };
  }, [bills, now, currency]);

  const money = (n: number) => formatMoney(n, currency);
  const total = data.collected + data.owed;

  if (bills.length === 0) return <FirstRun />;

  return (
    <div className="animate-fade">
      <header className="flex items-start justify-between gap-8">
        <div>
          <h1 className="text-sm text-ink-2">Owed to you</h1>
          <p className="display mt-3 text-[3.5rem] leading-none md:text-4xl">{formatMoney(data.owed, currency, { compact: true })}</p>
          <p className="mt-4 max-w-[52ch] text-base text-ink-2">{summarySentence(data)}</p>
        </div>
        <div className="mt-1 hidden md:block">
          <ButtonLink href="/bills/new" variant="primary" icon={<Plus />}>
            New bill
          </ButtonLink>
        </div>
      </header>

      {total > 0 && (
        <section aria-label="Totals" className="mt-10 md:mt-12">
          <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-pill" aria-hidden>
            <Segment value={data.collected} total={total} className="bg-ink" />
            <Segment value={data.pending} total={total} className="bg-ink-4" />
            <Segment value={data.overdue} total={total} className="bg-overdue" />
          </div>
          <dl className="mt-5 grid grid-cols-3 gap-4 md:gap-8">
            <Figure label="Collected" swatch="bg-ink" value={money(data.collected)} note={plural(data.collectedCount, "bill")} />
            <Figure label="Pending" swatch="bg-ink-4" value={money(data.pending)} note={plural(data.pendingCount, "bill")} />
            <Figure
              label="Overdue"
              swatch="bg-overdue"
              value={money(data.overdue)}
              note={plural(data.overdueCount, "bill")}
              tone={data.overdueCount ? "text-overdue" : undefined}
            />
          </dl>
          {data.otherCurrencies > 0 && (
            <p className="mt-4 text-xs text-ink-3">
              Totals are in {currency}. {plural(data.otherCurrencies, "bill")} in other currencies {data.otherCurrencies === 1 ? "isn't" : "aren't"} included.
            </p>
          )}
        </section>
      )}

      <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-10 md:mt-16 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="recent-h">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="recent-h" className="text-lg font-medium tracking-(--tracking-heading)">
              Recent bills
            </h2>
            <Link href="/bills" className="text-sm text-ink-2 hover:text-ink">
              View all
            </Link>
          </div>
          <ul className="overflow-hidden rounded-panel bg-surface shadow-inset">
            {data.recent.map(({ bill, status }) => (
              <li key={bill.id} className="border-t border-rule first:border-t-0">
                <Link
                  href={`/bills/${bill.id}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3.5 transition-colors duration-(--duration-fast) hover:bg-stone/60 sm:grid-cols-[minmax(0,1fr)_auto_120px] sm:gap-6 sm:px-5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-base font-medium">{bill.recipient.name}</p>
                    <p className="truncate text-sm text-ink-2">{bill.title}</p>
                  </div>
                  {/* Phones stack amount over status; wider screens give each a column. */}
                  <div className="flex flex-col items-end gap-1 sm:contents">
                    <p className="text-right text-base tabular">{formatMoney(bill.amount, bill.currency)}</p>
                    <div className="flex justify-end">
                      <StatusBadge status={status} />
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="attention-h" className="order-first lg:order-none">
          <h2 id="attention-h" className="mb-3 text-lg font-medium tracking-(--tracking-heading)">
            Needs you
          </h2>
          {data.attention.length === 0 ? (
            <p className="rounded-panel px-5 py-6 text-sm text-ink-2 shadow-inset">
              Nothing to chase. Everyone is square, or not due yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {data.attention.map(({ bill }) => (
                <AttentionItem key={bill.id} bill={bill} now={now} onConfirm={() => setPaying(bill)} />
              ))}
            </ul>
          )}
        </section>
      </div>

      {paying && <RecordPaymentDialog bill={paying} open onClose={() => setPaying(null)} />}
    </div>
  );
}

function AttentionItem({ bill, now, onConfirm }: { bill: Bill; now: string; onConfirm: () => void }) {
  const claim = openClaim(bill);
  const late = bill.dueDate ? daysBetween(bill.dueDate, now) : 0;
  return (
    <li className="rounded-panel bg-surface px-4 py-3.5 shadow-inset">
      <Link href={`/bills/${bill.id}`} className="group block">
        <div className="flex items-baseline justify-between gap-3">
          <p className="truncate font-medium group-hover:underline group-hover:decoration-ink-4 group-hover:underline-offset-4">
            {bill.recipient.name}
          </p>
          <p className="tabular">{formatMoney(remaining(bill), bill.currency)}</p>
        </div>
        <p className={cn("mt-0.5 text-sm", claim ? "text-ink-2" : "text-overdue")}>
          {claim
            ? `Says they've paid${claim.note ? `: “${claim.note}”` : ""}`
            : `${late} ${late === 1 ? "day" : "days"} late, due ${formatDateShort(bill.dueDate!, now)}`}
        </p>
      </Link>
      {claim && (
        <div className="mt-3 flex gap-2">
          <Button size="sm" variant="primary" onClick={onConfirm}>
            It arrived
          </Button>
          <Link
            href={`/bills/${bill.id}`}
            className="inline-flex h-8 items-center rounded-control px-3 text-sm text-ink-2 hover:bg-stone-2 hover:text-ink"
          >
            Check bill
          </Link>
        </div>
      )}
    </li>
  );
}

function Segment({ value, total, className }: { value: number; total: number; className: string }) {
  if (value <= 0) return null;
  return <div className={className} style={{ flexGrow: value / total, flexBasis: 0 }} />;
}

function Figure({
  label,
  swatch,
  value,
  note,
  tone,
}: {
  label: string;
  swatch: string;
  value: string;
  note: string;
  tone?: string;
}) {
  return (
    <div>
      <dt className="flex items-center gap-2 text-sm text-ink-2">
        <span className={cn("size-2 rounded-pill", swatch)} aria-hidden />
        {label}
      </dt>
      <dd className={cn("mt-1.5 text-lg tracking-(--tracking-heading) sm:text-2xl", tone)}>{value}</dd>
      <dd className="text-sm text-ink-3">{note}</dd>
    </div>
  );
}

function summarySentence(d: { openCount: number; overdueCount: number; attention: Row[] }) {
  if (d.openCount === 0) return "Every bill is settled. Nobody owes you anything right now.";
  const claims = d.attention.filter((r) => openClaim(r.bill)).length;
  let s = `Across ${plural(d.openCount, "open bill")}.`;
  if (d.overdueCount) s += ` ${d.overdueCount === 1 ? "One is" : `${d.overdueCount} are`} past due.`;
  if (claims) s += ` ${claims === 1 ? "One person says they've" : `${claims} people say they've`} paid; check before you confirm.`;
  return s;
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function FirstRun() {
  return (
    <div className="flex min-h-[60vh] flex-col items-start justify-center">
      <h1 className="display max-w-[16ch] text-3xl">Every favour deserves a receipt.</h1>
      <p className="mt-5 max-w-[46ch] text-lg text-ink-2">
        Lent someone money, covered a bill, did a job for a friend? Make it a proper bill and see when it&apos;s paid.
      </p>
      <ButtonLink href="/bills/new" variant="primary" size="lg" icon={<Plus />} className="mt-8">
        Make your first bill
      </ButtonLink>
    </div>
  );
}

