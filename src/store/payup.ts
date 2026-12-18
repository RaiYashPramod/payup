"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { newId, nextBillNumber } from "@/lib/bill";
import { today } from "@/lib/dates";
import { DEMO_METHODS, DEMO_PROFILE, seedBills } from "@/lib/seed";
import type { Bill, BillDraft, Currency, Payment, PaymentMethod } from "@/lib/types";

export type DueDefault = "none" | 7 | 14 | 30;

export type Settings = {
  profile: { name: string; email: string };
  methods: PaymentMethod[];
  defaultCurrency: Currency;
  numberPrefix: string;
  nextNumber: number;
  defaultDue: DueDefault;
  footer: string;
};

const DEFAULT_SETTINGS: Settings = {
  profile: DEMO_PROFILE,
  methods: DEMO_METHODS,
  defaultCurrency: "GBP",
  numberPrefix: "PU",
  nextNumber: 14,
  defaultDue: 14,
  footer: "Thanks. No rush, but do pay up.",
};

type State = {
  seeded: boolean;
  bills: Bill[];
  settings: Settings;
};

type Actions = {
  seedIfEmpty: () => void;
  createBill: (draft: BillDraft) => Bill;
  recordPayment: (billId: string, payment: Omit<Payment, "id" | "recordedAt">) => void;
  removePayment: (billId: string, paymentId: string) => void;
  addClaim: (billId: string, note?: string) => void;
  cancelBill: (billId: string, reason?: string) => void;
  restoreBill: (billId: string) => void;
  deleteBill: (billId: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  saveMethod: (method: PaymentMethod) => void;
  removeMethod: (id: string) => void;
  resetDemo: () => void;
};

const updateBill = (bills: Bill[], id: string, fn: (b: Bill) => Bill) =>
  bills.map((b) => (b.id === id ? fn(b) : b));

export const usePayup = create<State & Actions>()(
  persist(
    (set, get) => ({
      seeded: false,
      bills: [],
      settings: DEFAULT_SETTINGS,

      seedIfEmpty: () => {
        if (get().seeded) return;
        set({ seeded: true, bills: seedBills(today()) });
      },

      createBill: (draft) => {
        const { settings } = get();
        const bill: Bill = {
          ...draft,
          id: newId(),
          number: nextBillNumber(settings.numberPrefix, settings.nextNumber),
          from: { name: settings.profile.name, email: settings.profile.email || undefined },
          payments: [],
          claims: [],
          createdAt: new Date().toISOString(),
        };
        set((s) => ({
          bills: [...s.bills, bill],
          settings: { ...s.settings, nextNumber: s.settings.nextNumber + 1 },
        }));
        return bill;
      },

      recordPayment: (billId, payment) =>
        set((s) => ({
          bills: updateBill(s.bills, billId, (b) => ({
            ...b,
            payments: [...b.payments, { ...payment, id: newId(), recordedAt: new Date().toISOString() }],
          })),
        })),

      removePayment: (billId, paymentId) =>
        set((s) => ({
          bills: updateBill(s.bills, billId, (b) => ({
            ...b,
            payments: b.payments.filter((p) => p.id !== paymentId),
          })),
        })),

      addClaim: (billId, note) =>
        set((s) => ({
          bills: updateBill(s.bills, billId, (b) => ({
            ...b,
            claims: [...b.claims, { id: newId(), at: new Date().toISOString(), note }],
          })),
        })),

      cancelBill: (billId, reason) =>
        set((s) => ({
          bills: updateBill(s.bills, billId, (b) => ({
            ...b,
            cancelled: { at: new Date().toISOString(), reason: reason || undefined },
          })),
        })),

      restoreBill: (billId) =>
        set((s) => ({
          bills: updateBill(s.bills, billId, (b) => ({ ...b, cancelled: undefined })),
        })),

      deleteBill: (billId) => set((s) => ({ bills: s.bills.filter((b) => b.id !== billId) })),

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

      saveMethod: (method) =>
        set((s) => {
          const exists = s.settings.methods.some((m) => m.id === method.id);
          const methods = exists
            ? s.settings.methods.map((m) => (m.id === method.id ? method : m))
            : [...s.settings.methods, method];
          return { settings: { ...s.settings, methods } };
        }),

      removeMethod: (id) =>
        set((s) => ({
          settings: { ...s.settings, methods: s.settings.methods.filter((m) => m.id !== id) },
        })),

      resetDemo: () => set({ seeded: true, bills: seedBills(today()), settings: DEFAULT_SETTINGS }),
    }),
    {
      name: "payup",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: ({ seeded, bills, settings }) => ({ seeded, bills, settings }),
    },
  ),
);

export function useBill(id: string | undefined) {
  return usePayup((s) => s.bills.find((b) => b.id === id));
}
