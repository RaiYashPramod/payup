"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Copy, Download, Link2, Printer, RotateCcw, Trash2 } from "lucide-react";
import { billStatus, history, openClaim, paidTotal, remaining, type HistoryEvent } from "@/lib/bill";
import { daysBetween, formatDate, formatTimestamp, relativeDays } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { hasUnsharableMethods } from "@/lib/share";
import type { Bill, BillStatus } from "@/lib/types";
import { cn } from "@/lib/cn";
import { useBill, usePayup } from "@/store/payup";
import { toast } from "@/store/toast";
import { useToday } from "@/components/store-gate";
import { Receipt } from "@/components/receipt/receipt";
import { Button, ButtonLink, IconButton, buttonClass } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { StatusBadge } from "@/components/ui/status-badge";
import { RecordPaymentDialog } from "./record-payment-dialog";
import { useBillActions } from "./use-bill-actions";

export function BillDetail() {
  const { id } = useParams<{ id: string }>();
  const bill = useBill(id);
  if (!bill) {
    return (
      <div className="py-24">
        <h1 className="text-xl font-medium">That bill isn&apos;t here.</h1>
        <p className="mt-2 text-ink-2">It may have been deleted, or made in another browser.</p>
        <ButtonLink href="/bills" className="mt-6">
          Back to bills
        </ButtonLink>
      </div>
    );
  }
  return <Detail bill={bill} />;
}

function Detail({ bill }: { bill: Bill }) {
  const now = useToday();
  const footer = usePayup((s) => s.settings.footer);
  const status = billStatus(bill, now);
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const paid = paidTotal(bill);
  const lastPayment = bill.payments.at(-1);

  return (
    <div className="animate-fade">
      <ButtonLink href="/bills" variant="ghost" size="sm" icon={<ArrowLeft />} className="-ml-3">
        Bills
      </ButtonLink>

      <header className="mt-4 flex flex-col items-start gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
        <div className="min-w-0">
          <p className="text-sm text-ink-3 tabular">{bill.number}</p>
          <h1 className="display mt-1 text-3xl break-words sm:truncate">{bill.recipient.name}</h1>
          <p className="mt-2 truncate text-lg text-ink-2">{bill.title}</p>
        </div>
        <StatusBadge status={status} className="sm:mb-1" />
      </header>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 md:mt-10 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-12">
        {/* On phones the balance and actions come first; the paper follows. */}
        <div className="order-last flex justify-center self-start rounded-panel bg-stone-2 px-4 py-8 sm:px-10 sm:py-10 lg:order-none" data-print-root>
          <div className="drop-shadow-[0_10px_18px_rgb(23_24_26/0.10)]">
            <Receipt data={{ ...bill, footer, paidOn: status === "paid" ? lastPayment?.date : undefined }} />
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-10">
          <Balance bill={bill} status={status} now={now} paid={paid} onPay={() => setPaying(true)} />
          <ShareBlock bill={bill} />
          <History bill={bill} />

          <section className="border-t border-rule pt-6">
            {bill.cancelled ? (
              <RestoreBill bill={bill} />
            ) : status === "paid" ? (
              <p className="text-sm text-ink-2">Settled. If a payment was recorded by mistake, remove it from the history above.</p>
            ) : (
              <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                <p className="text-sm text-ink-2">Cancelling keeps the bill in your history, marked as void.</p>
                <Button variant="danger" size="sm" onClick={() => setCancelling(true)}>
                  Cancel bill
                </Button>
              </div>
            )}
          </section>
        </div>
      </div>

      <RecordPaymentDialog bill={bill} open={paying} onClose={() => setPaying(false)} />
      <CancelDialog bill={bill} open={cancelling} onClose={() => setCancelling(false)} />
    </div>
  );
}

function Balance({
  bill,
  status,
  now,
  paid,
  onPay,
}: {
  bill: Bill;
  status: BillStatus;
  now: string;
  paid: number;
  onPay: () => void;
}) {
  const left = remaining(bill);
  const claim = openClaim(bill);
  const fmt = (n: number) => formatMoney(n, bill.currency);
  const pct = Math.min(100, (paid / bill.amount) * 100);
  const open = status !== "paid" && status !== "cancelled";

  let dueLine = "";
  if (status === "paid") dueLine = `Paid in full on ${formatDate(bill.payments.at(-1)!.date)}`;
  else if (status === "cancelled") dueLine = `Cancelled ${formatTimestamp(bill.cancelled!.at)}${bill.cancelled?.reason ? `. ${bill.cancelled.reason}` : ""}`;
  else if (!bill.dueDate) dueLine = "Due on receipt";
  else if (status === "overdue") {
    const late = daysBetween(bill.dueDate, now);
    dueLine = `${late} ${late === 1 ? "day" : "days"} overdue, due ${formatDate(bill.dueDate)}`;
  } else dueLine = `Due ${relativeDays(bill.dueDate, now)}, ${formatDate(bill.dueDate)}`;

  return (
    <section aria-label="Balance">
      <div className="flex items-end justify-between gap-6">
        <div>
          <p className="text-sm text-ink-2">{open ? "Left to pay" : "Total"}</p>
          <p className={cn("display mt-1 text-3xl", status === "cancelled" && "text-ink-3 line-through decoration-2")}>
            {fmt(open ? left : bill.amount)}
          </p>
        </div>
        {paid > 0 && open && (
          <p className="text-right text-sm text-ink-2">
            {fmt(paid)} of {fmt(bill.amount)} paid
          </p>
        )}
      </div>

      {status !== "cancelled" && (
        <div className="mt-4 h-1 overflow-hidden rounded-pill bg-stone-2" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Paid so far">
          <div className={cn("h-full rounded-pill transition-[width] duration-(--duration-slow) ease-(--ease-out)", status === "paid" ? "bg-paid" : "bg-ink")} style={{ width: `${pct}%` }} />
        </div>
      )}
      <p className={cn("mt-3 text-sm", status === "overdue" ? "text-overdue" : "text-ink-2")}>{dueLine}</p>

      {claim && (
        <div className="mt-6 rounded-panel bg-partial-soft px-5 py-4">
          <p className="text-sm font-medium text-ink">
            {bill.recipient.name} says they&apos;ve paid{claim.note ? `: “${claim.note}”` : "."}
          </p>
          <p className="mt-1 text-sm text-ink-2">
            Claimed {formatTimestamp(claim.at)}. Check that the money has arrived before you confirm it.
          </p>
        </div>
      )}

      {open && (
        <div className="mt-6 flex flex-wrap gap-2">
          <Button variant="primary" onClick={onPay}>
            {claim ? "Confirm payment" : paid > 0 ? "Record payment" : "Mark as paid"}
          </Button>
          {paid === 0 && !claim && (
            <Button variant="ghost" onClick={onPay}>
              Record part payment
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

function ShareBlock({ bill }: { bill: Bill }) {
  const actions = useBillActions(bill);
  return (
    <section aria-labelledby="share-h">
      <h2 id="share-h" className="text-lg font-medium tracking-(--tracking-heading)">
        Send
      </h2>
      <p className="mt-1 text-sm text-ink-2">
        The link carries the bill itself, so it opens on any device without an account.
        {hasUnsharableMethods(bill) && " Uploaded QR images stay off the link; they're in the PDF."}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" variant="primary" icon={<Link2 />} onClick={actions.copyLink}>
          Copy link
        </Button>
        <Button size="sm" icon={<Download />} onClick={actions.downloadPdf} disabled={actions.pdfBusy}>
          {actions.pdfBusy ? "Making PDF…" : "PDF"}
        </Button>
        {bill.paymentMethods.some((m) => m.kind !== "qr") && (
          <Button size="sm" icon={<Copy />} onClick={actions.copyDetails}>
            Payment details
          </Button>
        )}
        <Link href={`/print/${bill.id}`} className={buttonClass({ variant: "ghost", size: "sm" })}>
          <Printer className="size-3.5" />
          Print again
        </Link>
      </div>
    </section>
  );
}

const DOT: Record<HistoryEvent["kind"], string> = {
  created: "bg-ink-4",
  claim: "bg-partial",
  payment: "bg-paid",
  cancelled: "bg-ink-3",
};

function History({ bill }: { bill: Bill }) {
  const removePayment = usePayup((s) => s.removePayment);
  const recordPayment = usePayup((s) => s.recordPayment);
  const events = history(bill, formatMoney);

  return (
    <section aria-labelledby="history-h">
      <h2 id="history-h" className="text-lg font-medium tracking-(--tracking-heading)">
        History
      </h2>
      <ol className="mt-4">
        {events.map((e, i) => (
          <li key={e.id} className="group relative flex gap-4 pb-5 last:pb-0">
            {i < events.length - 1 && <span aria-hidden className="absolute top-3 bottom-0 left-[3.5px] w-px bg-rule" />}
            <span aria-hidden className={cn("relative mt-2 size-2 shrink-0 rounded-pill", DOT[e.kind])} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-4">
                <p className={cn("text-base", e.kind === "payment" && "font-medium")}>{e.title}</p>
                <time className="shrink-0 text-xs text-ink-3" dateTime={e.at}>
                  {formatTimestamp(e.at)}
                </time>
              </div>
              {e.detail && <p className="text-sm text-ink-2">{e.detail}</p>}
            </div>
            {e.kind === "payment" && (
              <IconButton
                label="Remove this payment"
                className="-my-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                onClick={() => {
                  const p = bill.payments.find((x) => x.id === e.id);
                  if (!p) return;
                  removePayment(bill.id, p.id);
                  toast("Payment removed", {
                    label: "Undo",
                    run: () => recordPayment(bill.id, { amount: p.amount, date: p.date, method: p.method, reference: p.reference }),
                  });
                }}
              >
                <Trash2 />
              </IconButton>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function CancelDialog({ bill, open, onClose }: { bill: Bill; open: boolean; onClose: () => void }) {
  const cancelBill = usePayup((s) => s.cancelBill);
  const restoreBill = usePayup((s) => s.restoreBill);
  const [reason, setReason] = useState("");
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Cancel ${bill.number}?`}
      description={`${bill.recipient.name} won't owe this any more. You can restore it later.`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Keep bill
          </Button>
          <Button
            variant="primary"
            className="bg-overdue hover:bg-overdue/90"
            onClick={() => {
              cancelBill(bill.id, reason.trim());
              onClose();
              setReason("");
              toast(`${bill.number} cancelled`, { label: "Undo", run: () => restoreBill(bill.id) });
            }}
          >
            Cancel bill
          </Button>
        </>
      }
    >
      <Field label="Reason" htmlFor="cancel-reason" optional hint="Only you see this.">
        <Input id="cancel-reason" value={reason} placeholder="They covered dinner instead" onChange={(e) => setReason(e.target.value)} />
      </Field>
    </Dialog>
  );
}

function RestoreBill({ bill }: { bill: Bill }) {
  const restoreBill = usePayup((s) => s.restoreBill);
  return (
    <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <p className="text-sm text-ink-2">This bill is cancelled and doesn&apos;t count towards what you&apos;re owed.</p>
      <Button size="sm" icon={<RotateCcw />} onClick={() => restoreBill(bill.id)}>
        Restore bill
      </Button>
    </div>
  );
}
