"use client";

import { Fragment, type CSSProperties, type Ref } from "react";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { methodRows, methodTitle, upiUri } from "@/lib/payment";
import type { Bill, PaymentMethod } from "@/lib/types";
import { useQrSvg } from "@/lib/use-qr";
import { cn } from "@/lib/cn";

/** Design width of the paper in CSS px. Everything that maps the receipt into 3D reads this. */
export const RECEIPT_WIDTH = 304;

export type ReceiptData = Pick<
  Bill,
  "number" | "from" | "recipient" | "title" | "amount" | "currency" | "issueDate" | "dueDate" | "notes" | "paymentMethods"
> & { footer?: string; paidOn?: string };

/**
 * The bill as thermal paper. Mono type, dotted rules, a printed QR.
 * `surface="paper"` draws its own paper with torn edges; `"bare"` leaves the
 * background to whatever it sits on (the 3D paper in the printer scene).
 */
export function Receipt({
  data,
  surface = "paper",
  className,
  style,
  ref,
}: {
  data: ReceiptData;
  surface?: "paper" | "bare";
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLDivElement>;
}) {
  const fmt = (n: number) => formatMoney(n, data.currency);
  return (
    <div
      ref={ref}
      style={{ width: RECEIPT_WIDTH, ...style }}
      className={cn(
        "relative font-receipt text-[12.5px] leading-[1.6] text-thermal tabular",
        surface === "paper" && "receipt-paper bg-paper",
        className,
      )}
    >
      <div className="px-6 pt-8 pb-7">
        <header className="text-center">
          <p className="text-[15px] font-semibold tracking-[0.06em] uppercase">{data.from.name || "Your name"}</p>
          {data.from.email && <p className="text-thermal-3">{data.from.email}</p>}
        </header>

        <Rule />

        <Rows
          rows={[
            ["Bill", data.number],
            ["Issued", formatDate(data.issueDate)],
            ["Due", data.dueDate ? formatDate(data.dueDate) : "On receipt"],
          ]}
        />

        <Rule />

        <p className="text-thermal-3 uppercase">Billed to</p>
        <p className="font-medium">{data.recipient.name || "Someone"}</p>
        {data.recipient.email && <p className="text-thermal-3">{data.recipient.email}</p>}

        <Rule />

        <div className="flex items-start justify-between gap-4">
          <p className="min-w-0 break-words">{data.title || "What it's for"}</p>
          <p className="shrink-0">{fmt(data.amount)}</p>
        </div>

        <div className="my-3 border-t-[1.5px] border-b-[1.5px] border-thermal py-2">
          <div className="flex items-baseline justify-between text-[15px] font-semibold">
            <span>TOTAL</span>
            <span>{fmt(data.amount)}</span>
          </div>
        </div>

        {data.paidOn && <p className="text-center font-medium">*** PAID {formatDate(data.paidOn).toUpperCase()} ***</p>}

        {data.notes && <p className="mt-3 break-words whitespace-pre-line text-thermal-2">{data.notes}</p>}

        {data.paymentMethods.length > 0 && (
          <>
            <Rule />
            <p className="text-thermal-3 uppercase">How to pay</p>
            <div className="mt-2 flex flex-col gap-3">
              {data.paymentMethods.map((m) => (
                <MethodBlock key={m.id} method={m} data={data} />
              ))}
            </div>
          </>
        )}

        <Rule />

        <footer className="text-center">
          {data.footer && <p className="break-words">{data.footer}</p>}
          <p className="mt-3 text-[11px] tracking-[0.2em] text-thermal-4 uppercase">payup</p>
        </footer>
      </div>
    </div>
  );
}

function Rule() {
  return <div aria-hidden className="my-3 border-t border-dashed border-thermal-rule" />;
}

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4">
      {rows.map(([k, v]) => (
        <Fragment key={k}>
          <dt className="text-thermal-3 uppercase">{k}</dt>
          <dd className="text-right">{v}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

function MethodBlock({ method, data }: { method: PaymentMethod; data: ReceiptData }) {
  const upi =
    method.kind === "upi" && method.upiId
      ? upiUri(method, { amountMinor: data.amount, currency: data.currency, note: data.title })
      : null;
  const svg = useQrSvg(upi, "#232323");
  return (
    <div>
      <p className="font-medium">{methodTitle(method)}</p>
      {methodRows(method).map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 text-thermal-2">
          <span className="text-thermal-3">{k}</span>
          <span className="min-w-0 truncate">{v}</span>
        </div>
      ))}
      {method.kind === "upi" && (
        <div className="mt-2 flex items-center gap-3">
          <div className="size-[84px] shrink-0 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
          <p className="text-[11.5px] leading-[1.5] text-thermal-3">
            Scan with any UPI app.
            {data.currency !== "INR" && " Pays in rupees."}
          </p>
        </div>
      )}
      {method.kind === "qr" && method.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={method.image} alt={`${methodTitle(method)} QR code`} className="mt-2 size-[84px] object-contain grayscale contrast-125" />
      )}
    </div>
  );
}
