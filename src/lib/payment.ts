import type { Currency, PaymentMethod, PaymentMethodKind } from "./types";

export const METHOD_NAME: Record<PaymentMethodKind, string> = {
  upi: "UPI",
  qr: "QR code",
  bank: "Bank transfer",
  link: "Payment link",
};

export function methodTitle(m: PaymentMethod) {
  switch (m.kind) {
    case "upi":
      return "UPI";
    case "qr":
      return m.label || "QR code";
    case "bank":
      return m.bankName ? `Bank transfer, ${m.bankName}` : "Bank transfer";
    case "link":
      return m.label || "Payment link";
  }
}

/** Human-readable detail lines, label + value. Used by the receipt, copy, and PDF. */
export function methodRows(m: PaymentMethod): [string, string][] {
  switch (m.kind) {
    case "upi":
      return [
        ["UPI ID", m.upiId],
        ["Name", m.payeeName],
      ];
    case "qr":
      return [];
    case "bank":
      return (
        [
          ["Name", m.accountName],
          ["Sort code", m.sortCode],
          ["Account", m.accountNumber],
          ["IBAN", m.iban],
          ["IFSC", m.ifsc],
        ] as [string, string | undefined][]
      ).filter((r): r is [string, string] => !!r[1]);
    case "link":
      return [["Link", prettyUrl(m.url)]];
  }
}

export function prettyUrl(url: string) {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

/** Standard UPI deep link. Amount is only set for INR bills; UPI settles in rupees. */
export function upiUri(m: { upiId: string; payeeName: string }, opts: { amountMinor?: number; currency?: Currency; note?: string }) {
  const params = new URLSearchParams({ pa: m.upiId, pn: m.payeeName, cu: "INR" });
  if (opts.currency === "INR" && opts.amountMinor) params.set("am", (opts.amountMinor / 100).toFixed(2));
  if (opts.note) params.set("tn", opts.note.slice(0, 50));
  return `upi://pay?${params.toString()}`;
}

export function paymentDetailsText(methods: PaymentMethod[]) {
  return methods
    .filter((m) => m.kind !== "qr")
    .map((m) => [methodTitle(m), ...methodRows(m).map(([k, v]) => `${k}: ${v}`)].join("\n"))
    .join("\n\n");
}

export function isMethodComplete(m: PaymentMethod) {
  switch (m.kind) {
    case "upi":
      return /^[\w.-]+@[\w.-]+$/.test(m.upiId.trim()) && !!m.payeeName.trim();
    case "qr":
      return !!m.image;
    case "bank":
      return !!m.accountName.trim() && !!(m.accountNumber?.trim() || m.iban?.trim());
    case "link":
      return /^https?:\/\/\S+\.\S+/.test(m.url.trim());
  }
}
