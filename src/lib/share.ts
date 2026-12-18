import { paidTotal } from "./bill";
import type { Bill, PaymentMethod } from "./types";

/**
 * Without a server, a public link has to carry the bill itself. It goes in the
 * URL fragment, which browsers never send to a server, so it stays between you
 * and whoever you send it to.
 */
export type SharedBill = Omit<Bill, "payments" | "claims" | "paymentMethods" | "cancelled"> & {
  paymentMethods: PaymentMethod[];
  paid: number;
  cancelled: boolean;
};

export function toShared(bill: Bill): SharedBill {
  const rest: Partial<Bill> = { ...bill };
  delete rest.payments;
  delete rest.claims;
  delete rest.cancelled;
  return {
    ...(rest as Omit<Bill, "payments" | "claims" | "cancelled">),
    // Uploaded QR images are too large for a link.
    paymentMethods: bill.paymentMethods.filter((m) => m.kind !== "qr"),
    paid: paidTotal(bill),
    cancelled: !!bill.cancelled,
  };
}

function toBase64Url(text: string) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string) {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function shareUrl(bill: Bill, origin = window.location.origin) {
  return `${origin}/i/${bill.id}#${toBase64Url(JSON.stringify(toShared(bill)))}`;
}

export function readSharedBill(hash: string): SharedBill | null {
  try {
    const raw = hash.replace(/^#/, "");
    if (!raw) return null;
    const data = JSON.parse(fromBase64Url(raw)) as SharedBill;
    return typeof data.amount === "number" && data.recipient?.name ? data : null;
  } catch {
    return null;
  }
}

export function hasUnsharableMethods(bill: Bill) {
  return bill.paymentMethods.some((m) => m.kind === "qr");
}
