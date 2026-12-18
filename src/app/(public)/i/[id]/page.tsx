import type { Metadata } from "next";
import { Suspense } from "react";
import { StoreGate } from "@/components/store-gate";
import { Toaster } from "@/components/ui/toaster";
import { PublicBill } from "@/features/public/public-bill";

export const metadata: Metadata = { title: "Your bill", robots: { index: false } };

export default function PublicBillPage() {
  return (
    <Suspense>
      <StoreGate>
        <PublicBill />
        <Toaster />
      </StoreGate>
    </Suspense>
  );
}
