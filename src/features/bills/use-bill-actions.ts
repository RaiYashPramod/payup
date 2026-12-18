"use client";

import { useState } from "react";
import { downloadBillPdf } from "@/lib/pdf";
import { formatMoney } from "@/lib/money";
import { paymentDetailsText } from "@/lib/payment";
import { remaining } from "@/lib/bill";
import { shareUrl } from "@/lib/share";
import type { Bill } from "@/lib/types";
import { usePayup } from "@/store/payup";
import { toast } from "@/store/toast";
import { useToday } from "@/components/store-gate";

async function copy(text: string, message: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(message);
  } catch {
    toast("Couldn't reach the clipboard. Check your browser's permissions.");
  }
}

export function useBillActions(bill: Bill) {
  const now = useToday();
  const footer = usePayup((s) => s.settings.footer);
  const [pdfBusy, setPdfBusy] = useState(false);

  const message = () =>
    `Hi ${bill.recipient.name.split(" ")[0]}, here's the bill for ${bill.title.toLowerCase()}: ${formatMoney(remaining(bill), bill.currency)}.\n\n${shareUrl(bill)}`;

  return {
    copyLink: () => copy(shareUrl(bill), "Link copied"),
    copyDetails: () => copy(paymentDetailsText(bill.paymentMethods), "Payment details copied"),
    canShare: typeof navigator !== "undefined" && "share" in navigator,
    share: async () => {
      try {
        await navigator.share({ title: `${bill.number} from ${bill.from.name}`, text: message() });
      } catch {
        /* dismissed */
      }
    },
    pdfBusy,
    downloadPdf: async () => {
      setPdfBusy(true);
      try {
        await downloadBillPdf(bill, now, footer);
        toast("PDF downloaded");
      } catch (e) {
        console.error(e);
        toast("The PDF couldn't be made. Try again.");
      } finally {
        setPdfBusy(false);
      }
    },
  };
}
