import { useState } from "react";
import { remaining } from "@/lib/bill";
import { formatMoney, parseMoney, toInputValue, currencySymbol } from "@/lib/money";
import { methodTitle } from "@/lib/payment";
import type { Bill } from "@/lib/types";
import { usePayup } from "@/store/payup";
import { toast } from "@/store/toast";
import { useToday } from "@/components/store-gate";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";

export function RecordPaymentDialog({ bill, open, onClose }: { bill: Bill; open: boolean; onClose: () => void }) {
  // Remount the form on every open so it starts from the bill's current balance.
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Record a payment"
      description={`Only record money that has actually arrived. ${bill.recipient.name}'s bill stays open until it's fully paid.`}
    >
      {open && <PaymentForm bill={bill} onDone={onClose} />}
    </Dialog>
  );
}

function PaymentForm({ bill, onDone }: { bill: Bill; onDone: () => void }) {
  const now = useToday();
  const recordPayment = usePayup((s) => s.recordPayment);
  const removePayment = usePayup((s) => s.removePayment);
  const due = remaining(bill);
  const methods = [...bill.paymentMethods.map(methodTitle), "Cash", "Other"];

  const [amount, setAmount] = useState(toInputValue(due));
  const [date, setDate] = useState(now);
  const [method, setMethod] = useState(methods[0]);
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string>();

  const parsed = parseMoney(amount);
  const full = parsed === due;

  function submit(e: { preventDefault(): void }) {
    e.preventDefault();
    if (!parsed || parsed <= 0) return setError("Enter the amount you received.");
    if (parsed > due) return setError(`That's more than the ${formatMoney(due, bill.currency)} left on this bill.`);
    if (date > now) return setError("A payment can't be dated in the future.");
    recordPayment(bill.id, { amount: parsed, date, method, reference: reference.trim() || undefined });
    const paymentId = usePayup.getState().bills.find((b) => b.id === bill.id)?.payments.at(-1)?.id;
    toast(full ? `${bill.number} marked as paid` : `${formatMoney(parsed, bill.currency)} recorded`, {
      label: "Undo",
      run: () => paymentId && removePayment(bill.id, paymentId),
    });
    onDone();
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Amount received" htmlFor="pay-amount" error={error} className="col-span-2">
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3">
              {currencySymbol(bill.currency)}
            </span>
            <Input
              id="pay-amount"
              inputMode="decimal"
              autoFocus
              value={amount}
              aria-invalid={!!error}
              onChange={(e) => {
                setAmount(e.target.value);
                setError(undefined);
              }}
              className="tabular pl-7"
            />
          </div>
        </Field>
        <Field label="Date received" htmlFor="pay-date">
          <Input id="pay-date" type="date" max={now} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Paid by" htmlFor="pay-method">
          <Select id="pay-method" value={method} onChange={(e) => setMethod(e.target.value)}>
            {methods.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Select>
        </Field>
        <Field label="Transaction reference" htmlFor="pay-ref" optional className="col-span-2">
          <Input
            id="pay-ref"
            value={reference}
            placeholder="From your banking app"
            onChange={(e) => setReference(e.target.value)}
          />
        </Field>
      </div>
      <div className="-mx-6 mt-6 flex justify-end gap-2 border-t border-rule px-6 py-4">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary">
          {full ? "Mark as paid" : "Record payment"}
        </Button>
      </div>
    </form>
  );
}
