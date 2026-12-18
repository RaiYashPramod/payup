export const CURRENCIES = ["GBP", "USD", "EUR", "INR"] as const;
export type Currency = (typeof CURRENCIES)[number];

/** ISO calendar date, YYYY-MM-DD. Bills deal in days, not instants. */
export type IsoDate = string;

export type UpiMethod = { id: string; kind: "upi"; upiId: string; payeeName: string };
export type QrMethod = { id: string; kind: "qr"; label: string; image: string /* data URL */ };
export type BankMethod = {
  id: string;
  kind: "bank";
  accountName: string;
  bankName?: string;
  sortCode?: string;
  accountNumber?: string;
  iban?: string;
  ifsc?: string;
};
export type LinkMethod = { id: string; kind: "link"; label: string; url: string };

export type PaymentMethod = UpiMethod | QrMethod | BankMethod | LinkMethod;
export type PaymentMethodKind = PaymentMethod["kind"];

/** A payment the bill's creator has confirmed. Only these move the status. */
export type Payment = {
  id: string;
  amount: number; // minor units
  date: IsoDate;
  reference?: string;
  method?: string;
  recordedAt: string; // ISO timestamp
};

/** The recipient saying they've paid. Informational only. */
export type Claim = {
  id: string;
  at: string; // ISO timestamp
  note?: string;
};

export type Bill = {
  id: string;
  number: string;
  recipient: { name: string; email?: string };
  title: string;
  amount: number; // minor units
  currency: Currency;
  issueDate: IsoDate;
  dueDate?: IsoDate;
  notes?: string;
  /** Snapshot taken when the bill was made, so later settings edits don't rewrite history. */
  paymentMethods: PaymentMethod[];
  from: { name: string; email?: string };
  payments: Payment[];
  claims: Claim[];
  cancelled?: { at: string; reason?: string };
  createdAt: string;
};

export type BillStatus = "pending" | "partial" | "paid" | "overdue" | "cancelled";

export type BillDraft = Pick<
  Bill,
  "recipient" | "title" | "amount" | "currency" | "issueDate" | "dueDate" | "notes" | "paymentMethods"
>;
