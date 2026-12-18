import { addDays } from "./dates";
import type { Bill, IsoDate, PaymentMethod } from "./types";

export const DEMO_PROFILE = { name: "Alex Carter", email: "alex@example.com" };

export const DEMO_METHODS: PaymentMethod[] = [
  {
    id: "pm-bank",
    kind: "bank",
    accountName: "Alex Carter",
    bankName: "Monzo",
    sortCode: "04-00-04",
    accountNumber: "41862093",
  },
  { id: "pm-link", kind: "link", label: "Monzo.me", url: "https://monzo.me/alexcarter" },
  { id: "pm-upi", kind: "upi", upiId: "alexcarter@okaxis", payeeName: "Alex Carter" },
];

type SeedRow = {
  n: number;
  to: string;
  email?: string;
  title: string;
  amount: number;
  issued: number; // days from today (negative = past)
  due?: number;
  notes?: string;
  paid?: { amount: number; day: number; ref?: string; method?: string }[];
  claim?: { day: number; note?: string };
  cancelled?: { day: number; reason: string };
};

const ROWS: SeedRow[] = [
  {
    n: 4,
    to: "Nadia Rahman",
    email: "nadia@example.com",
    title: "Logo and menu design for the café",
    amount: 15000,
    issued: -64,
    due: -50,
    paid: [{ amount: 15000, day: -52, ref: "NR-CAFE", method: "Bank transfer" }],
  },
  {
    n: 5,
    to: "Chris Okafor",
    title: "Pizza night, you forgot your card",
    amount: 2380,
    issued: -41,
    due: -34,
    cancelled: { day: -38, reason: "Chris covered the next one" },
  },
  {
    n: 6,
    to: "Sophie Bell",
    title: "Share of Jess and Tom's wedding gift",
    amount: 4000,
    issued: -33,
    due: -19,
    paid: [{ amount: 4000, day: -30, method: "Monzo.me" }],
  },
  {
    n: 7,
    to: "Dan Whitlock",
    title: "Moving day: van hire and fuel",
    amount: 4500,
    issued: -26,
    due: -12,
    notes: "Van was £38, fuel £7. Back still hurts.",
  },
  {
    n: 8,
    to: "Leo Martins",
    email: "leo@example.com",
    title: "Broadband, November share",
    amount: 1425,
    issued: -19,
    due: -5,
    paid: [{ amount: 1425, day: -6, ref: "BB-NOV", method: "Bank transfer" }],
  },
  {
    n: 9,
    to: "Priya Nair",
    title: "Mum's birthday cake, split three ways",
    amount: 1840,
    issued: -16,
    due: -2,
  },
  {
    n: 10,
    to: "Tom Hughes",
    email: "tom@example.com",
    title: "Half of the Lisbon Airbnb",
    amount: 31250,
    issued: -12,
    due: 9,
    notes: "Rest whenever payday lands.",
    paid: [{ amount: 15000, day: -8, ref: "LISBON1", method: "Bank transfer" }],
  },
  {
    n: 11,
    to: "Maya Chen",
    title: "Two tickets for Fontaines D.C.",
    amount: 13600,
    issued: -6,
    due: 8,
    paid: [{ amount: 13600, day: -4, method: "Monzo.me" }],
  },
  {
    n: 12,
    to: "Arjun Carter",
    title: "Airport run and short-stay parking",
    amount: 2000,
    issued: -3,
    due: 11,
    notes: "No rush. But also, rush.",
    claim: { day: -1, note: "Sent it last night" },
  },
  {
    n: 13,
    to: "Hana Ito",
    email: "hana@example.com",
    title: "Climbing gym day passes",
    amount: 2650,
    issued: -1,
    due: 13,
  },
];

const stamp = (iso: IsoDate, hour: number) => `${iso}T${String(hour).padStart(2, "0")}:12:00`;

export function seedBills(now: IsoDate): Bill[] {
  return ROWS.map((r) => {
    const issueDate = addDays(now, r.issued);
    return {
      id: `demo${r.n}`,
      number: `PU-${String(r.n).padStart(4, "0")}`,
      recipient: { name: r.to, email: r.email },
      title: r.title,
      amount: r.amount,
      currency: "GBP",
      issueDate,
      dueDate: r.due === undefined ? undefined : addDays(now, r.due),
      notes: r.notes,
      paymentMethods: DEMO_METHODS.filter((m) => m.kind !== "upi"),
      from: DEMO_PROFILE,
      createdAt: stamp(issueDate, 9),
      payments: (r.paid ?? []).map((p, i) => ({
        id: `demo${r.n}-p${i}`,
        amount: p.amount,
        date: addDays(now, p.day),
        reference: p.ref,
        method: p.method,
        recordedAt: stamp(addDays(now, p.day), 18),
      })),
      claims: r.claim
        ? [{ id: `demo${r.n}-c`, at: stamp(addDays(now, r.claim.day), 21), note: r.claim.note }]
        : [],
      cancelled: r.cancelled
        ? { at: stamp(addDays(now, r.cancelled.day), 12), reason: r.cancelled.reason }
        : undefined,
    } satisfies Bill;
  });
}
