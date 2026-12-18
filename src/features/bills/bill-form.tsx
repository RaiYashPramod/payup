"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, Check, Plus } from "lucide-react";
import { nextBillNumber } from "@/lib/bill";
import { addDays, formatDate } from "@/lib/dates";
import { CURRENCY_LABEL, currencySymbol, formatMoney, parseMoney } from "@/lib/money";
import { methodRows, methodTitle } from "@/lib/payment";
import { CURRENCIES, type Currency, type PaymentMethod } from "@/lib/types";
import { cn } from "@/lib/cn";
import { usePayup } from "@/store/payup";
import { useToday } from "@/components/store-gate";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Input, Select, Textarea, controlClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Receipt } from "@/components/receipt/receipt";
import { MethodDialog } from "@/features/payment-methods/method-editor";

type Due = "receipt" | 7 | 14 | 30 | "custom";

const DUE_OPTIONS: { value: Due; label: string }[] = [
  { value: "receipt", label: "On receipt" },
  { value: 7, label: "1 week" },
  { value: 14, label: "2 weeks" },
  { value: 30, label: "30 days" },
  { value: "custom", label: "Pick a date" },
];

type Errors = Partial<Record<"name" | "email" | "title" | "amount" | "due", string>>;

export function BillForm() {
  const router = useRouter();
  const now = useToday();
  const settings = usePayup((s) => s.settings);
  const bills = usePayup((s) => s.bills);
  const createBill = usePayup((s) => s.createBill);
  const saveMethod = usePayup((s) => s.saveMethod);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>(settings.defaultCurrency);
  const [issueDate, setIssueDate] = useState(now);
  const [due, setDue] = useState<Due>(settings.defaultDue === "none" ? "receipt" : settings.defaultDue);
  const [customDue, setCustomDue] = useState(addDays(now, 14));
  const [notes, setNotes] = useState("");
  const [methodIds, setMethodIds] = useState<string[]>(() =>
    settings.methods.filter((m) => m.kind !== "upi" || settings.defaultCurrency === "INR").map((m) => m.id),
  );
  const [addingMethod, setAddingMethod] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  // People you've billed before, most recent first, for autocomplete.
  const people = useMemo(() => {
    const seen = new Map<string, string | undefined>();
    [...bills].reverse().forEach((b) => !seen.has(b.recipient.name) && seen.set(b.recipient.name, b.recipient.email));
    return seen;
  }, [bills]);

  const minor = parseMoney(amount) ?? 0;
  const dueDate = due === "receipt" ? undefined : due === "custom" ? customDue : addDays(issueDate, due);
  const methods = settings.methods.filter((m) => methodIds.includes(m.id));

  const preview = {
    number: nextBillNumber(settings.numberPrefix, settings.nextNumber),
    from: { name: settings.profile.name, email: settings.profile.email },
    recipient: { name: name.trim(), email: email.trim() || undefined },
    title: title.trim(),
    amount: minor,
    currency,
    issueDate,
    dueDate,
    notes: notes.trim() || undefined,
    paymentMethods: methods,
    footer: settings.footer,
  };

  const clear = (k: keyof Errors) => errors[k] && setErrors((e) => ({ ...e, [k]: undefined }));

  function validate(): Errors {
    const e: Errors = {};
    if (!name.trim()) e.name = "Who's paying you?";
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) e.email = "That email doesn't look right.";
    if (!title.trim()) e.title = "Say what it's for, so they remember.";
    if (!amount.trim()) e.amount = "Enter an amount.";
    else if (parseMoney(amount) === null) e.amount = "Use numbers only, like 20 or 12.50.";
    else if (minor <= 0) e.amount = "The amount must be more than zero.";
    if (dueDate && dueDate < issueDate) e.due = "The due date is before the issue date.";
    return e;
  }

  function submit(e: { preventDefault(): void }) {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`bill-${first}`)?.focus();
      return;
    }
    setSubmitting(true);
    const bill = createBill({
      recipient: preview.recipient,
      title: preview.title,
      amount: minor,
      currency,
      issueDate,
      dueDate,
      notes: preview.notes,
      paymentMethods: methods,
    });
    router.push(`/print/${bill.id}`);
  }

  function toggleMethod(id: string) {
    setMethodIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  return (
    <div className="animate-fade">
      <ButtonLink href="/" variant="ghost" size="sm" icon={<ArrowLeft />} className="-ml-3">
        Back
      </ButtonLink>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-16 lg:grid-cols-[minmax(0,1fr)_auto]">
        <form onSubmit={submit} noValidate className="max-w-[560px]">
          <h1 className="display text-3xl">New bill</h1>
          <p className="mt-3 text-base text-ink-2">Fill it in, then Payup prints it for you to send.</p>

          <Section title="Who's paying">
            <Field label="Name" htmlFor="bill-name" error={errors.name}>
              <Input
                id="bill-name"
                autoFocus
                autoComplete="off"
                list="bill-people"
                placeholder="Arjun"
                value={name}
                aria-invalid={!!errors.name}
                onChange={(e) => {
                  setName(e.target.value);
                  clear("name");
                  const known = people.get(e.target.value);
                  if (known && !email) setEmail(known);
                }}
              />
              <datalist id="bill-people">
                {[...people.keys()].map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </Field>
            <Field label="Email" htmlFor="bill-email" optional error={errors.email} hint="Printed on the bill.">
              <Input
                id="bill-email"
                type="email"
                placeholder="arjun@example.com"
                value={email}
                aria-invalid={!!errors.email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clear("email");
                }}
              />
            </Field>
          </Section>

          <Section title="What it's for">
            <Field label="Description" htmlFor="bill-title" error={errors.title}>
              <Input
                id="bill-title"
                placeholder="Airport run and parking"
                maxLength={80}
                value={title}
                aria-invalid={!!errors.title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  clear("title");
                }}
              />
            </Field>
            <Field label="Amount" htmlFor="bill-amount" error={errors.amount}>
              <div
                className={cn(
                  controlClass,
                  "flex h-16 items-center gap-1 px-0 focus-within:shadow-[inset_0_0_0_1.5px_var(--color-carbon)]",
                  errors.amount && "shadow-[inset_0_0_0_1.5px_var(--color-overdue)]",
                )}
              >
                <label className="relative flex h-full items-center border-r border-rule">
                  <span className="sr-only">Currency</span>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as Currency)}
                    className="h-full appearance-none bg-transparent pr-3 pl-4 text-[16px] font-medium text-ink-2 outline-none hover:text-ink sm:text-sm"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c} value={c} title={CURRENCY_LABEL[c]}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <span className="pl-3 text-2xl text-ink-3">{currencySymbol(currency)}</span>
                <input
                  id="bill-amount"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0.00"
                  value={amount}
                  aria-invalid={!!errors.amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    clear("amount");
                  }}
                  onBlur={() => {
                    const v = parseMoney(amount);
                    if (v !== null && v > 0) setAmount((v / 100).toFixed(2));
                  }}
                  className="h-full min-w-0 flex-1 bg-transparent pr-4 text-2xl tracking-(--tracking-heading) outline-none"
                />
              </div>
            </Field>
          </Section>

          <Section title="When">
            <div className="flex flex-col gap-4">
              <Field label="Issued" htmlFor="bill-issue" className="w-[180px]">
                <Input id="bill-issue" type="date" value={issueDate} onChange={(e) => e.target.value && setIssueDate(e.target.value)} />
              </Field>
              <Field
                label="Due"
                htmlFor="bill-due-preset"
                error={errors.due}
                hint={dueDate ? `Due ${formatDate(dueDate)}` : "Due as soon as they get it"}
              >
                {/* Five choices don't fit a phone's width as chips; a native picker does. */}
                <Select
                  id="bill-due-preset"
                  wrapperClassName="sm:hidden"
                  value={String(due)}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDue(v === "receipt" || v === "custom" ? v : (Number(v) as Due));
                    clear("due");
                  }}
                >
                  {DUE_OPTIONS.map((o) => (
                    <option key={String(o.value)} value={String(o.value)}>
                      {o.label}
                    </option>
                  ))}
                </Select>
                <div className="hidden sm:block">
                  <Segmented
                    label="Due"
                    value={due}
                    options={DUE_OPTIONS}
                    onChange={(v) => {
                      setDue(v);
                      clear("due");
                    }}
                    className="w-full"
                  />
                </div>
              </Field>
            </div>
            {due === "custom" && (
              <Field label="Due date" htmlFor="bill-due" className="w-[180px] animate-rise">
                <Input
                  id="bill-due"
                  type="date"
                  min={issueDate}
                  value={customDue}
                  onChange={(e) => {
                    setCustomDue(e.target.value);
                    clear("due");
                  }}
                />
              </Field>
            )}
          </Section>

          <Section
            title="How they'll pay"
            aside={
              <button type="button" onClick={() => setAddingMethod(true)} className="inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink">
                <Plus className="size-3.5" />
                Add method
              </button>
            }
          >
            {settings.methods.length === 0 ? (
              <button
                type="button"
                onClick={() => setAddingMethod(true)}
                className="rounded-panel px-5 py-6 text-left text-sm text-ink-2 shadow-[inset_0_0_0_1px_var(--color-rule-strong)] hover:bg-surface"
              >
                <span className="font-medium text-ink">Add how you&apos;d like to be paid.</span> Bank details, a payment link, UPI or a QR code. You only do this once.
              </button>
            ) : (
              <ul className="overflow-hidden rounded-panel bg-surface shadow-inset">
                {settings.methods.map((m) => (
                  <MethodToggle key={m.id} method={m} checked={methodIds.includes(m.id)} onToggle={() => toggleMethod(m.id)} currency={currency} />
                ))}
              </ul>
            )}
            {settings.methods.length > 0 && methods.length === 0 && (
              <p className="text-sm text-ink-3">With no payment method, they&apos;ll have to ask you how to pay.</p>
            )}
          </Section>

          <Section title="Anything else">
            <Field label="Note" htmlFor="bill-notes" optional hint="Printed on the bill.">
              <Textarea
                id="bill-notes"
                maxLength={240}
                placeholder="A thank you, or a gentle nudge"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>
          </Section>

          <div className="mt-12 flex flex-col-reverse items-stretch gap-4 border-t border-rule pt-6 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <p className="text-sm text-ink-2">
              {name.trim() && minor > 0 ? (
                <>
                  {name.trim()} will owe you <span className="font-medium text-ink">{formatMoney(minor, currency)}</span>
                </>
              ) : (
                "Nothing is sent until you share it."
              )}
            </p>
            <Button type="submit" variant="primary" size="lg" disabled={submitting}>
              Generate bill
            </Button>
          </div>
        </form>

        <aside aria-label="Preview" className="hidden w-[336px] lg:block">
          <div className="sticky top-12">
            <p className="mb-3 text-sm text-ink-3">Preview</p>
            <div className="drop-shadow-[0_10px_18px_rgb(23_24_26/0.10)]">
              <Receipt data={preview} />
            </div>
          </div>
        </aside>
      </div>

      <MethodDialog
        open={addingMethod}
        defaultName={settings.profile.name}
        onClose={() => setAddingMethod(false)}
        onSave={(m) => {
          saveMethod(m);
          setMethodIds((ids) => [...ids, m.id]);
          setAddingMethod(false);
        }}
      />
    </div>
  );
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="mt-10 flex min-w-0 flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <legend className="text-lg font-medium tracking-(--tracking-heading)">{title}</legend>
        {aside}
      </div>
      {children}
    </fieldset>
  );
}

function MethodToggle({
  method,
  checked,
  onToggle,
  currency,
}: {
  method: PaymentMethod;
  checked: boolean;
  onToggle: () => void;
  currency: Currency;
}) {
  const summary = method.kind === "qr" ? "Your uploaded QR code" : methodRows(method).map(([, v]) => v).join(", ");
  return (
    <li className="border-t border-rule first:border-t-0">
      <label className="flex cursor-pointer items-center gap-4 px-4 py-3 transition-colors duration-(--duration-fast) hover:bg-stone/60">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={onToggle} />
        <span
          aria-hidden
          className={cn(
            "flex size-[18px] shrink-0 items-center justify-center rounded-[5px] transition-colors duration-(--duration-fast) peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-carbon",
            checked ? "bg-ink text-white" : "shadow-[inset_0_0_0_1.5px_var(--color-rule-strong)]",
          )}
        >
          {checked && <Check className="size-3" strokeWidth={3} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-medium">{methodTitle(method)}</span>
          <span className="block truncate text-sm text-ink-2">{summary}</span>
        </span>
        {method.kind === "upi" && currency !== "INR" && <span className="text-xs text-ink-3">Pays in INR</span>}
      </label>
    </li>
  );
}
