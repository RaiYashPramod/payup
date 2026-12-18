import type { Metadata } from "next";
import { BillDetail } from "@/features/bills/bill-detail";

export const metadata: Metadata = { title: "Bill" };

export default function BillPage() {
  return <BillDetail />;
}
