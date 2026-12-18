import type { Metadata } from "next";
import { BillsList } from "@/features/bills/bills-list";

export const metadata: Metadata = { title: "Bills" };

export default function BillsPage() {
  return <BillsList />;
}
