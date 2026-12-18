import { daysBetween, formatDate } from "./dates";
import type { Bill, BillStatus, Currency, IsoDate } from "./types";

export function paidTotal(bill: Bill) {
  return bill.payments.reduce((sum, p) => sum + p.amount, 0);
}

export function remaining(bill: Bill) {
  return Math.max(0, bill.amount - paidTotal(bill));
}

/**
 * Status is derived, never stored. Only payments the creator recorded count;
 * a recipient's claim never changes it.
 */
export function billStatus(bill: Bill, now: IsoDate): BillStatus {
  if (bill.cancelled) return "cancelled";
  const paid = paidTotal(bill);
  if (paid >= bill.amount) return "paid";
  if (bill.dueDate && daysBetween(bill.dueDate, now) > 0) return "overdue";
  if (paid > 0) return "partial";
  return "pending";
}

export const STATUS_LABEL: Record<BillStatus, string> = {
  pending: "Pending",
  partial: "Partially paid",
  paid: "Paid",
  overdue: "Overdue",
  cancelled: "Cancelled",
};

/** Overdue but part-paid still counts as partially paid for display. */
export function isPartPaid(bill: Bill) {
  const paid = paidTotal(bill);
  return paid > 0 && paid < bill.amount;
}

/** Latest claim made after the last recorded payment: something for the creator to check. */
export function openClaim(bill: Bill) {
  if (bill.cancelled || remaining(bill) === 0) return undefined;
  const lastPayment = bill.payments.at(-1)?.recordedAt ?? "";
  return bill.claims.filter((c) => c.at > lastPayment).at(-1);
}

export type HistoryEvent = {
  id: string;
  at: string; // sortable ISO
  kind: "created" | "claim" | "payment" | "cancelled";
  title: string;
  detail?: string;
};

export function history(bill: Bill, fmt: (minor: number, c: Currency) => string): HistoryEvent[] {
  const events: HistoryEvent[] = [
    {
      id: `${bill.id}-created`,
      at: bill.createdAt,
      kind: "created",
      title: "Bill created",
      detail: `Sent to ${bill.recipient.name}`,
    },
    ...bill.claims.map<HistoryEvent>((c) => {
      const confirmed = bill.payments.some((p) => p.recordedAt > c.at);
      const status = confirmed ? "" : "Not yet confirmed.";
      return {
        id: c.id,
        at: c.at,
        kind: "claim",
        title: `${bill.recipient.name} says they've paid`,
        detail: [c.note ? `“${c.note}”.` : "", status].filter(Boolean).join(" ") || undefined,
      };
    }),
    ...bill.payments.map<HistoryEvent>((p) => ({
      id: p.id,
      at: p.recordedAt,
      kind: "payment",
      title: `${fmt(p.amount, bill.currency)} received`,
      detail:
        `Paid ${formatDate(p.date)}` +
        (p.method ? ` by ${p.method}` : "") +
        (p.reference ? `, ref ${p.reference}` : ""),
    })),
  ];
  if (bill.cancelled) {
    events.push({
      id: `${bill.id}-cancelled`,
      at: bill.cancelled.at,
      kind: "cancelled",
      title: "Bill cancelled",
      detail: bill.cancelled.reason,
    });
  }
  return events.sort((a, b) => (a.at < b.at ? 1 : -1));
}


export function nextBillNumber(prefix: string, n: number) {
  return `${prefix || "PU"}-${String(n).padStart(4, "0")}`;
}

export function newId() {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 12);
}
