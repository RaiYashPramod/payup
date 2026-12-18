"use client";

import { useState, type ReactNode } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { nextBillNumber } from "@/lib/bill";
import { CURRENCY_LABEL } from "@/lib/money";
import { methodRows, methodTitle } from "@/lib/payment";
import { CURRENCIES, type Currency, type PaymentMethod } from "@/lib/types";
import { usePayup, type DueDefault } from "@/store/payup";
import { toast } from "@/store/toast";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { MethodDialog } from "@/features/payment-methods/method-editor";

const DUE: { value: DueDefault; label: string }[] = [
  { value: "none", label: "On receipt" },
  { value: 7, label: "1 week" },
  { value: 14, label: "2 weeks" },
  { value: 30, label: "30 days" },
];

export function SettingsPage() {
  const settings = usePayup((s) => s.settings);
  const update = usePayup((s) => s.updateSettings);

  return (
    <div className="animate-fade">
      <h1 className="display text-3xl">Settings</h1>
      <p className="mt-2 text-base text-ink-2">Changes save as you go and apply to new bills. Bills you&apos;ve already sent keep their details.</p>

      <Section title="Profile" description="Printed at the top of every bill.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your name" htmlFor="s-name">
            <Input id="s-name" value={settings.profile.name} onChange={(e) => update({ profile: { ...settings.profile, name: e.target.value } })} />
          </Field>
          <Field label="Email" htmlFor="s-email" optional>
            <Input id="s-email" type="email" value={settings.profile.email} onChange={(e) => update({ profile: { ...settings.profile, email: e.target.value } })} />
          </Field>
        </div>
      </Section>

      <Section title="Payment details" description="How people can pay you. Pick which ones go on each bill when you make it.">
        <Methods />
      </Section>

      <Section title="Currency" description="New bills start in this currency. Overview totals use it too.">
        <Field label="Default currency" htmlFor="s-currency" className="max-w-[280px]">
          <Select id="s-currency" value={settings.defaultCurrency} onChange={(e) => update({ defaultCurrency: e.target.value as Currency })}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {CURRENCY_LABEL[c]} ({c})
              </option>
            ))}
          </Select>
        </Field>
      </Section>

      <Section title="Bills" description="Numbering, timing and the line at the bottom of each bill.">
        <div className="grid grid-cols-2 items-start gap-4 sm:grid-cols-[140px_140px_1fr]">
          <Field label="Number prefix" htmlFor="s-prefix">
            <Input
              id="s-prefix"
              value={settings.numberPrefix}
              maxLength={6}
              onChange={(e) => update({ numberPrefix: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })}
            />
          </Field>
          <Field label="Next number" htmlFor="s-next">
            <Input
              id="s-next"
              type="number"
              min={1}
              className="tabular"
              value={settings.nextNumber}
              onChange={(e) => {
                const n = Math.floor(Number(e.target.value));
                if (n >= 1) update({ nextNumber: n });
              }}
            />
          </Field>
          <p className="col-span-2 text-sm text-ink-3 sm:col-span-1 sm:self-end sm:pb-2.5">
            Next bill is <span className="text-ink-2">{nextBillNumber(settings.numberPrefix, settings.nextNumber)}</span>
          </p>
        </div>
        <Field label="Usually due">
          <Segmented label="Usually due" value={settings.defaultDue} options={DUE} onChange={(v) => update({ defaultDue: v })} className="w-full sm:w-[420px]" />
        </Field>
        <Field label="Footer" htmlFor="s-footer" hint="A thank you, a joke, a polite threat.">
          <Input id="s-footer" maxLength={80} value={settings.footer} onChange={(e) => update({ footer: e.target.value })} />
        </Field>
      </Section>

      <Section title="Your data" description="Bills live in this browser only. Clearing site data deletes them.">
        <DataControls />
      </Section>
    </div>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-5 border-t border-rule pt-8 md:mt-12 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-12">
      <div>
        <h2 className="text-lg font-medium tracking-(--tracking-heading)">{title}</h2>
        <p className="mt-1 text-sm text-ink-2">{description}</p>
      </div>
      <div className="flex max-w-[640px] flex-col gap-5">{children}</div>
    </section>
  );
}

function Methods() {
  const methods = usePayup((s) => s.settings.methods);
  const name = usePayup((s) => s.settings.profile.name);
  const saveMethod = usePayup((s) => s.saveMethod);
  const removeMethod = usePayup((s) => s.removeMethod);
  const [editing, setEditing] = useState<PaymentMethod | "new" | null>(null);

  return (
    <>
      {methods.length > 0 ? (
        <ul className="overflow-hidden rounded-panel bg-surface shadow-inset">
          {methods.map((m) => (
            <li key={m.id} className="flex items-center gap-4 border-t border-rule px-4 py-3 first:border-t-0">
              <div className="min-w-0 flex-1">
                <p className="text-base font-medium">{methodTitle(m)}</p>
                <p className="truncate text-sm text-ink-2">
                  {m.kind === "qr" ? "Uploaded QR code" : methodRows(m).map(([, v]) => v).join(", ")}
                </p>
              </div>
              {m.kind === "qr" && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.image} alt="" className="size-10 rounded-sm object-contain" />
              )}
              <IconButton label={`Edit ${methodTitle(m)}`} onClick={() => setEditing(m)}>
                <Pencil />
              </IconButton>
              <IconButton
                label={`Remove ${methodTitle(m)}`}
                onClick={() => {
                  removeMethod(m.id);
                  toast(`${methodTitle(m)} removed`, { label: "Undo", run: () => saveMethod(m) });
                }}
              >
                <Trash2 />
              </IconButton>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-panel px-5 py-6 text-sm text-ink-2 shadow-inset">
          No payment methods yet. Add one so people know how to pay you.
        </p>
      )}
      <div>
        <Button size="sm" icon={<Plus />} onClick={() => setEditing("new")}>
          Add payment method
        </Button>
      </div>
      <MethodDialog
        open={editing !== null}
        initial={editing === "new" || editing === null ? undefined : editing}
        defaultName={name}
        onClose={() => setEditing(null)}
        onSave={(m) => {
          saveMethod(m);
          setEditing(null);
          toast(editing === "new" ? "Payment method added" : "Payment method saved");
        }}
      />
    </>
  );
}

function DataControls() {
  const count = usePayup((s) => s.bills.length);
  const resetDemo = usePayup((s) => s.resetDemo);
  const [confirm, setConfirm] = useState<"reset" | "clear" | null>(null);

  return (
    <>
      <p className="text-sm text-ink-2">
        {count} {count === 1 ? "bill" : "bills"} stored here.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => setConfirm("reset")}>
          Restore sample bills
        </Button>
        <Button size="sm" variant="danger" onClick={() => setConfirm("clear")}>
          Delete all bills
        </Button>
      </div>
      <Dialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === "clear" ? "Delete every bill?" : "Replace everything with sample bills?"}
        description={
          confirm === "clear"
            ? "All bills and their payment history will be deleted from this browser. This can't be undone."
            : "Your bills and settings will be replaced with the sample data. This can't be undone."
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(null)}>
              Keep my data
            </Button>
            <Button
              variant="primary"
              className="bg-overdue hover:bg-overdue/90"
              onClick={() => {
                if (confirm === "clear") usePayup.setState({ bills: [] });
                else resetDemo();
                toast(confirm === "clear" ? "All bills deleted" : "Sample bills restored");
                setConfirm(null);
              }}
            >
              {confirm === "clear" ? "Delete all bills" : "Replace with samples"}
            </Button>
          </>
        }
      />
    </>
  );
}
