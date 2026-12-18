import { useEffect, useEffectEvent, useState } from "react";
import { Receipt, RECEIPT_WIDTH, type ReceiptData } from "@/components/receipt/receipt";

const SCALE = RECEIPT_WIDTH / 8; // px per cm, matching the paper
const PRINTER = { w: 14 * SCALE, visible: 150 };

/**
 * The printer drawn flat, seen from above, for browsers without WebGL.
 * Same receipt, same line-by-line feed, no 3D.
 */
export function FlatPrinter({
  data,
  receiptPx,
  animate,
  panelPx,
  sheetPx,
  done,
  onDone,
}: {
  data: ReceiptData;
  receiptPx: number;
  animate: boolean;
  panelPx: number;
  sheetPx: number;
  done: boolean;
  onDone: () => void;
}) {
  const [fed, setFed] = useState(!animate);
  const lines = Math.max(12, Math.round(receiptPx / 20));
  const duration = Math.min(4.2, Math.max(2.4, (receiptPx / SCALE) * 0.19));

  const finish = useEffectEvent(onDone);

  useEffect(() => {
    if (!animate) {
      finish();
      return;
    }
    const start = setTimeout(() => setFed(true), 500);
    return () => clearTimeout(start);
  }, [animate]);

  return (
    <div
      className="absolute inset-y-0 left-0 overflow-x-hidden overflow-y-auto transition-[right] duration-(--duration-slow) ease-(--ease-out) max-sm:right-0! max-sm:pb-(--sheet)"
      style={{ right: done ? panelPx : 0, ["--sheet" as string]: done ? `${sheetPx}px` : "0px" }}
    >
      {/* The printer is wider than a phone; centre it and let its sides crop. */}
      <div className="relative left-1/2 -translate-x-1/2 pb-24 max-sm:mt-14" style={{ width: PRINTER.w, paddingTop: PRINTER.visible }}>
        {/* Printer, front edge only */}
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 rounded-b-[28px] bg-[#2a2b2e] shadow-[0_18px_40px_-12px_rgb(0_0_0/0.35)]"
          style={{ height: PRINTER.visible }}
        >
          <div className="absolute inset-x-5 top-0 bottom-12 rounded-b-[18px] bg-[#313236]" />
          <div className="absolute bottom-[38px] left-1/2 h-2 -translate-x-1/2 rounded-pill bg-[#0b0b0c]" style={{ width: RECEIPT_WIDTH + 40 }} />
          <div className="absolute bottom-[28px] left-1/2 h-2 -translate-x-1/2 rounded-sm bg-gradient-to-b from-[#c9cbce] to-[#8d8f93]" style={{ width: RECEIPT_WIDTH + 56 }} />
          <span
            className={`absolute right-12 bottom-[14px] size-2 rounded-pill transition-colors duration-(--duration-slow) ${fed ? "bg-[#3ddc84] shadow-[0_0_10px_#3ddc84]" : "bg-[#ffae3b] shadow-[0_0_10px_#ffae3b]"}`}
          />
        </div>

        <div className="relative mx-auto overflow-hidden" style={{ width: RECEIPT_WIDTH, height: receiptPx, marginTop: -34 }}>
          <div
            onTransitionEnd={onDone}
            className="drop-shadow-[0_8px_14px_rgb(23_24_26/0.12)]"
            style={{
              transform: fed || done ? "translateY(0)" : `translateY(-${receiptPx}px)`,
              transition: animate && !done ? `transform ${duration}s steps(${lines}, end)` : "none",
            }}
          >
            <Receipt data={data} />
          </div>
        </div>
      </div>
    </div>
  );
}
