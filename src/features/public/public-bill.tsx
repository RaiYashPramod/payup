"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { Check, Copy, Download, ExternalLink } from "lucide-react";
import { daysBetween, formatDate, relativeDays } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { methodRows, methodTitle, upiUri } from "@/lib/payment";
import { downloadBillPdf } from "@/lib/pdf";
import { readSharedBill, type SharedBill } from "@/lib/share";
import type { Bill, PaymentMethod } from "@/lib/types";
import { useQrSvg } from "@/lib/use-qr";
import { cn } from "@/lib/cn";
import { usePayup } from "@/store/payup";
import { toast } from "@/store/toast";
import { useToday } from "@/components/store-gate";
import { Receipt } from "@/components/receipt/receipt";
import { Button, IconButton, buttonClass } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { Wordmark } from "@/components/shell/logo";

/** What the person who owes the money sees. */
export function PublicBill() {
  const { id } = useParams<{ id: string }>();
  const [shared] = useState(() => readSharedBill(window.location.hash));
  if (!shared || shared.id !== id) return <Unreadable />;
  return <View bill={shared} />;
}

function View({ bill }: { bill: SharedBill }) {
  const now = useToday();
  const fmt = (n: number) => formatMoney(n, bill.currency);
  const left = Math.max(0, bill.amount - bill.paid);
  const paid = left === 0;
  const late = bill.dueDate && !paid ? daysBetween(bill.dueDate, now) : 0;
  const first = bill.from.name.split(" ")[0];

  return (
    <div className="mx-auto max-w-[1040px] px-5 pt-6 pb-16 sm:px-10 sm:pt-8 sm:pb-24">
      <header className="flex items-center justify-between">
        <Wordmark />
        <p className="hidden text-sm text-ink-3 sm:block">A bill from {bill.from.name}</p>
      </header>

      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-12 sm:mt-16 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16">
        <main>
          <p className="text-base text-ink-2">
            {bill.from.name} sent you a bill for {bill.title.charAt(0).toLowerCase() + bill.title.slice(1)}.
          </p>
          <h1 className={cn("display mt-4 text-[3.5rem] leading-none md:text-4xl", bill.cancelled && "text-ink-3 line-through")}>{fmt(paid ? bill.amount : left)}</h1>
          <p className={cn("mt-4 text-base", late > 0 ? "text-overdue" : "text-ink-2")}>
            {bill.cancelled
              ? `${first} cancelled this bill. You don't owe anything.`
              : paid
                ? `Paid in full. Thanks for settling up.`
                : bill.paid > 0
                  ? `${fmt(bill.paid)} of ${fmt(bill.amount)} already paid. `
                  : ""}
            {!bill.cancelled && !paid && (bill.dueDate ? (late > 0 ? `${late} ${late === 1 ? "day" : "days"} overdue.` : `Due ${relativeDays(bill.dueDate, now)}, ${formatDate(bill.dueDate)}.`) : "Due now.")}
          </p>

          {!bill.cancelled && !paid && (
            <>
              <h2 className="mt-10 text-lg sm:mt-14 font-medium tracking-(--tracking-heading)">How to pay</h2>
              {bill.paymentMethods.length ? (
                <div className="mt-4 flex flex-col gap-3">
                  {bill.paymentMethods.map((m) => (
                    <MethodCard key={m.id} method={m} bill={bill} amount={left} />
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-base text-ink-2">{first} didn&apos;t add payment details. Ask them how they&apos;d like to be paid.</p>
              )}
              <Claim bill={bill} />
            </>
          )}

          <div className="mt-12 flex flex-wrap items-center gap-4 border-t border-rule pt-6">
            <SavePdf bill={bill} now={now} />
            <p className="text-xs text-ink-3">Made with Payup. Every favour deserves a receipt.</p>
          </div>
        </main>

        <aside aria-label="The bill" className="flex justify-center pt-1">
          <div className="drop-shadow-[0_10px_18px_rgb(23_24_26/0.10)]">
            <Receipt data={{ ...bill, paymentMethods: bill.paymentMethods }} />
          </div>
        </aside>
      </div>
    </div>
  );
}

function MethodCard({ method, bill, amount }: { method: PaymentMethod; bill: SharedBill; amount: number }) {
  const upi = method.kind === "upi" ? upiUri(method, { amountMinor: amount, currency: bill.currency, note: bill.title }) : null;
  const qr = useQrSvg(upi);
  return (
    <section className="rounded-panel bg-surface px-4 py-4 shadow-inset sm:px-5">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:gap-6">
        <div className="w-full min-w-0 flex-1">
          <h3 className="text-base font-medium">{methodTitle(method)}</h3>
          <dl className="mt-2 flex flex-col gap-1">
            {[...methodRows(method), ...(method.kind === "bank" ? ([["Reference", bill.number]] as [string, string][]) : [])].map(([k, v]) => (
              <div key={k} className="flex items-center gap-4">
                <dt className="w-20 shrink-0 text-sm text-ink-3 sm:w-24">{k}</dt>
                <dd className="min-w-0 flex-1 truncate text-base">{v}</dd>
                <IconButton
                  label={`Copy ${k.toLowerCase()}`}
                  className="-my-1"
                  onClick={() =>
                    navigator.clipboard.writeText(method.kind === "link" && k === "Link" ? method.url : v).then(
                      () => toast(`${k} copied`),
                      () => toast("Couldn't reach the clipboard."),
                    )
                  }
                >
                  <Copy />
                </IconButton>
              </div>
            ))}
          </dl>
          {method.kind === "link" && (
            <a href={method.url} target="_blank" rel="noreferrer" className={buttonClass({ variant: "primary", size: "sm", className: "mt-3" })}>
              Pay {formatMoney(amount, bill.currency)} with {method.label || "this link"}
              <ExternalLink />
            </a>
          )}
          {method.kind === "upi" && bill.currency !== "INR" && (
            <p className="mt-2 text-sm text-ink-3">UPI pays in rupees. Agree the amount with {bill.from.name.split(" ")[0]} first.</p>
          )}
        </div>
        {upi && <div className="size-28 shrink-0 [&_svg]:size-full" role="img" aria-label="UPI QR code" dangerouslySetInnerHTML={{ __html: qr }} />}
      </div>
    </section>
  );
}

/**
 * Saying you've paid is a claim, not a payment. If this browser happens to hold the
 * bill (you're testing your own link), the claim is recorded on it. Otherwise
 * Payup can't reach the sender, so it helps you tell them yourself.
 */
function Claim({ bill }: { bill: SharedBill }) {
  const local = usePayup((s) => s.bills.find((b) => b.id === bill.id));
  const addClaim = usePayup((s) => s.addClaim);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const first = bill.from.name.split(" ")[0];

  const message = `Hi ${first}, I've paid ${bill.number} (${formatMoney(bill.amount - bill.paid, bill.currency)}).${note.trim() ? ` ${note.trim()}` : ""}`;

  if (sent) {
    return (
      <div className="mt-8 flex animate-rise items-start gap-3 rounded-panel bg-paid-soft px-5 py-4">
        <Check className="mt-0.5 size-4 text-paid" />
        <p className="text-sm text-ink">
          {first} can see you&apos;ve said you paid. The bill stays open until they confirm the money arrived.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-8">
      {!open ? (
        <Button variant="secondary" onClick={() => setOpen(true)}>
          I&apos;ve paid
        </Button>
      ) : (
        <div className="animate-rise rounded-panel bg-surface px-5 py-5 shadow-inset">
          <Field label="Add a note" htmlFor="claim-note" optional hint={`For example, which account you paid from. ${first} confirms the payment, not Payup.`}>
            <Textarea id="claim-note" autoFocus className="min-h-16" value={note} maxLength={140} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div className="mt-4 flex flex-wrap gap-2">
            {local ? (
              <Button
                variant="primary"
                onClick={() => {
                  addClaim(bill.id, note.trim() || undefined);
                  setSent(true);
                }}
              >
                Tell {first}
              </Button>
            ) : (
              <>
                <Button
                  variant="primary"
                  onClick={() =>
                    navigator.clipboard.writeText(message).then(
                      () => toast("Message copied. Send it to " + first),
                      () => toast("Couldn't reach the clipboard."),
                    )
                  }
                >
                  Copy a message for {first}
                </Button>
              </>
            )}
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
      <p className="mt-3 max-w-[56ch] text-xs text-ink-3">
        Opening a payment link or scanning a code doesn&apos;t mark this bill as paid. {first} marks it paid once the money arrives.
      </p>
    </div>
  );
}

function SavePdf({ bill, now }: { bill: SharedBill; now: string }) {
  const [busy, setBusy] = useState(false);
  const asBill: Bill = {
    ...bill,
    cancelled: bill.cancelled ? { at: bill.createdAt } : undefined,
    claims: [],
    payments: bill.paid ? [{ id: "shared", amount: bill.paid, date: bill.issueDate, recordedAt: bill.createdAt }] : [],
  };
  return (
    <Button
      size="sm"
      icon={<Download />}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await downloadBillPdf(asBill, now);
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "Making PDF…" : "Save as PDF"}
    </Button>
  );
}

function Unreadable() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[440px] flex-col justify-center px-6">
      <Wordmark />
      <h1 className="mt-10 text-xl font-medium">This link is incomplete.</h1>
      <p className="mt-2 text-base text-ink-2">
        Payup links carry the bill after the # sign. Some apps cut that part off. Ask the sender to copy the link again, or to send the PDF.
      </p>
    </div>
  );
}
