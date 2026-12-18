import type { Metadata } from "next";
import { Suspense } from "react";
import { StoreGate } from "@/components/store-gate";
import { Toaster } from "@/components/ui/toaster";
import { PrintExperience } from "@/features/printer/print-experience";

export const metadata: Metadata = { title: "Printing" };

export default function PrintPage() {
  return (
    <div className="fixed inset-0 bg-stone-2">
      <Suspense>
        <StoreGate>
          <PrintExperience />
          <Toaster />
        </StoreGate>
      </Suspense>
    </div>
  );
}
