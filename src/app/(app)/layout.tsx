import { Suspense } from "react";
import { StoreGate } from "@/components/store-gate";
import { Sidebar } from "@/components/shell/sidebar";
import { Toaster } from "@/components/ui/toaster";
import { ShellSkeleton } from "@/components/shell/skeleton";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <StoreGate fallback={<ShellSkeleton />}>
      <div className="flex min-h-dvh">
        <Sidebar />
        <main className="min-w-0 flex-1 px-14 pt-12 pb-24">
          <div className="mx-auto max-w-[1080px]">
            <Suspense fallback={null}>{children}</Suspense>
          </div>
        </main>
      </div>
      <Toaster />
    </StoreGate>
  );
}
