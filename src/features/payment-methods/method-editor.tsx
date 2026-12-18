import { useRef, useState } from "react";
import { ImageUp } from "lucide-react";
import { newId } from "@/lib/bill";
import { isMethodComplete } from "@/lib/payment";
import type { PaymentMethod, PaymentMethodKind } from "@/lib/types";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";

const KINDS: { value: PaymentMethodKind; label: string }[] = [
  { value: "bank", label: "Bank" },
  { value: "link", label: "Link" },
  { value: "upi", label: "UPI" },
  { value: "qr", label: "QR image" },
];

function blank(kind: PaymentMethodKind, name: string): PaymentMethod {
  const id = newId();
  switch (kind) {
    case "bank":
      return { id, kind, accountName: name, bankName: "", sortCode: "", accountNumber: "", iban: "", ifsc: "" };
    case "link":
      return { id, kind, label: "", url: "" };
    case "upi":
      return { id, kind, upiId: "", payeeName: name };
    case "qr":
      return { id, kind, label: "", image: "" };
  }
}

/** Add or edit a payment method. Saved methods live in settings and are copied onto each bill. */
export function MethodDialog({
  open,
  initial,
  defaultName,
  onClose,
  onSave,
}: {
  open: boolean;
  initial?: PaymentMethod;
  defaultName: string;
  onClose: () => void;
  onSave: (m: PaymentMethod) => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initial ? "Edit payment method" : "Add a payment method"}
      description="This is what people see on your bills."
    >
      {open && <MethodForm initial={initial} defaultName={defaultName} onCancel={onClose} onSave={onSave} />}
    </Dialog>
  );
}

function MethodForm({
  initial,
  defaultName,
  onCancel,
  onSave,
}: {
  initial?: PaymentMethod;
  defaultName: string;
  onCancel: () => void;
  onSave: (m: PaymentMethod) => void;
}) {
  const [m, setM] = useState<PaymentMethod>(initial ?? blank("bank", defaultName));
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<PaymentMethod>) => setM((prev) => ({ ...prev, ...patch }) as PaymentMethod);
  const complete = isMethodComplete(m);

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (complete) onSave(m);
      }}
    >
      {!initial && (
        <Segmented
          label="Method type"
          value={m.kind}
          options={KINDS}
          onChange={(k) => setM({ ...blank(k, defaultName), id: m.id })}
          className="mb-5 w-full"
        />
      )}

      <div className="flex flex-col gap-4">
        {m.kind === "bank" && (
          <>
            <Field label="Account holder" htmlFor="m-name">
              <Input id="m-name" value={m.accountName} onChange={(e) => set({ accountName: e.target.value })} />
            </Field>
            <Field label="Bank" htmlFor="m-bank" optional>
              <Input id="m-bank" value={m.bankName} placeholder="Monzo, HDFC, Chase…" onChange={(e) => set({ bankName: e.target.value })} />
            </Field>
            <div className="grid grid-cols-[120px_1fr] gap-3">
              <Field label="Sort code" htmlFor="m-sort" optional>
                <Input id="m-sort" className="tabular" placeholder="00-00-00" value={m.sortCode} onChange={(e) => set({ sortCode: e.target.value })} />
              </Field>
              <Field label="Account number" htmlFor="m-acc">
                <Input id="m-acc" className="tabular" inputMode="numeric" value={m.accountNumber} onChange={(e) => set({ accountNumber: e.target.value })} />
              </Field>
            </div>
            <div className="grid grid-cols-[1fr_120px] gap-3">
              <Field label="IBAN" htmlFor="m-iban" optional>
                <Input id="m-iban" className="tabular" value={m.iban} onChange={(e) => set({ iban: e.target.value.toUpperCase() })} />
              </Field>
              <Field label="IFSC" htmlFor="m-ifsc" optional>
                <Input id="m-ifsc" className="tabular" value={m.ifsc} onChange={(e) => set({ ifsc: e.target.value.toUpperCase() })} />
              </Field>
            </div>
          </>
        )}

        {m.kind === "link" && (
          <>
            <Field label="Name" htmlFor="m-label" hint="What people will recognise, like PayPal.me or Monzo.me.">
              <Input id="m-label" value={m.label} onChange={(e) => set({ label: e.target.value })} />
            </Field>
            <Field label="Link" htmlFor="m-url">
              <Input id="m-url" type="url" placeholder="https://" value={m.url} onChange={(e) => set({ url: e.target.value })} />
            </Field>
          </>
        )}

        {m.kind === "upi" && (
          <>
            <Field label="UPI ID" htmlFor="m-upi" hint="Payup makes a scannable QR code from this.">
              <Input id="m-upi" placeholder="name@bank" value={m.upiId} onChange={(e) => set({ upiId: e.target.value.trim() })} />
            </Field>
            <Field label="Name on the account" htmlFor="m-payee">
              <Input id="m-payee" value={m.payeeName} onChange={(e) => set({ payeeName: e.target.value })} />
            </Field>
          </>
        )}

        {m.kind === "qr" && (
          <>
            <Field label="Name" htmlFor="m-qr-label" hint="Which app it's for, like Revolut or Venmo.">
              <Input id="m-qr-label" value={m.label} onChange={(e) => set({ label: e.target.value })} />
            </Field>
            <QrUpload value={m.image} onChange={(image) => set({ image })} />
          </>
        )}
      </div>

      {tried && !complete && (
        <p role="alert" className="mt-4 text-sm text-overdue">
          {incompleteMessage(m)}
        </p>
      )}

      <div className="-mx-6 mt-6 flex justify-end gap-2 border-t border-rule px-6 py-4">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary">
          {initial ? "Save changes" : "Add method"}
        </Button>
      </div>
    </form>
  );
}

function incompleteMessage(m: PaymentMethod) {
  switch (m.kind) {
    case "bank":
      return "Add the account holder and either an account number or an IBAN.";
    case "link":
      return "Add a full link starting with https://.";
    case "upi":
      return "Add a UPI ID like name@bank and the name on the account.";
    case "qr":
      return "Upload an image of your QR code.";
  }
}

function QrUpload({ value, onChange }: { value: string; onChange: (dataUrl: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();

  async function pick(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("That file isn't an image.");
    setError(undefined);
    onChange(await downscale(file, 360));
  }

  return (
    <Field label="QR code image" error={error}>
      <div className="flex items-center gap-4">
        <div className="flex size-24 items-center justify-center rounded-control bg-stone shadow-inset">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="Your QR code" className="size-full rounded-control object-contain p-1.5" />
          ) : (
            <ImageUp className="size-5 text-ink-3" strokeWidth={1.5} />
          )}
        </div>
        <div>
          <Button size="sm" onClick={() => input.current?.click()}>
            {value ? "Replace image" : "Choose image"}
          </Button>
          <p className="mt-1.5 text-xs text-ink-3">PNG or JPG. Stored in this browser only.</p>
        </div>
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
      </div>
    </Field>
  );
}

/** Keeps uploaded QR images small enough for local storage. */
async function downscale(file: File, max: number): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false; // QR modules stay sharp
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}
