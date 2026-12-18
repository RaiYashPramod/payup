import type { Metadata } from "next";
import { BillForm } from "@/features/bills/bill-form";

export const metadata: Metadata = { title: "New bill" };

export default function NewBillPage() {
  return <BillForm />;
}
