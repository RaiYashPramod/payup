"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Component, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { gsap } from "gsap";
import { Download, Link2, Plus, Share2, X } from "lucide-react";
import { formatMoney } from "@/lib/money";
import type { Bill } from "@/lib/types";
import { useBill, usePayup } from "@/store/payup";
import { Receipt, RECEIPT_WIDTH, type ReceiptData } from "@/components/receipt/receipt";
import { Button, ButtonLink } from "@/components/ui/button";
import { Wordmark } from "@/components/shell/logo";
import { useBillActions } from "@/features/bills/use-bill-actions";
import { buildPrintTimeline, initialPrintState } from "./print-state";
import { detectPrintMode, prefersReducedMotion, type PrintMode } from "./capability";
import { FlatPrinter } from "./flat-printer";

const PrinterScene = dynamic(() => import("./printer-scene"), { ssr: false });

const PX_PER_CM = RECEIPT_WIDTH / 8; // 80 mm paper
const PANEL_PX = 440; // desktop side panel
const SHEET_PX = 132; // phone bottom sheet, matches MobileSheet's height
const HEADER_PX = 56; // phone header height

export function PrintExperience() {
  const { id } = useParams<{ id: string }>();
  const bill = useBill(id);
  if (!bill) return <Missing />;
  return <Printing key={bill.id} bill={bill} />;
}

function Printing({ bill }: { bill: Bill }) {
  const footer = usePayup((s) => s.settings.footer);
  const data: ReceiptData = { ...bill, footer };

  const [env] = useState(() => ({ mode: detectPrintMode(), reduced: prefersReducedMotion() }));
  const [mode, setMode] = useState<PrintMode>(env.mode);
  const [receiptPx, setReceiptPx] = useState(0);
  const [done, setDone] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  const measure = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const clip = useRef<HTMLDivElement>(null);
  const snap = useRef(true);
  // Mutated by GSAP and read by the frame loop; never drives a render.
  const [state] = useState(initialPrintState);
  const timeline = useRef<gsap.core.Timeline | null>(null);

  // Measure the printed receipt once the fonts are in, so the paper is exactly as long as the bill.
  useLayoutEffect(() => {
    let alive = true;
    document.fonts.ready.then(() => {
      // QR codes render async but at a fixed size, so the height is final here.
      if (alive && measure.current) setReceiptPx(measure.current.offsetHeight);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Start once the scene has drawn its first frame.
  useEffect(() => {
    if (mode !== "3d" || !sceneReady || !receiptPx) return;
    const tl = buildPrintTimeline(state, receiptPx / PX_PER_CM, () => setDone(true));
    timeline.current = tl;
    if (env.reduced) tl.progress(1);
    return () => {
      tl.kill();
    };
  }, [mode, sceneReady, receiptPx, state, env.reduced]);

  const skip = () => {
    if (mode === "3d") timeline.current?.progress(1);
    else setDone(true);
  };

  useEffect(() => {
    if (done) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && skip();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="fixed inset-0 overflow-hidden bg-stone-2">
      <p className="sr-only" aria-live="polite">
        {done ? `Bill ${bill.number} printed.` : `Printing bill ${bill.number}.`}
      </p>

      {/* Hidden copy, measured for paper length. */}
      <div aria-hidden className="pointer-events-none invisible absolute top-0 left-0">
        <Receipt ref={measure} data={data} surface="bare" />
      </div>

      {mode === "3d" && receiptPx > 0 && (
        <SceneBoundary onError={() => setMode("2d")}>
          <PrinterScene
            state={state}
            lengthCm={receiptPx / PX_PER_CM}
            receiptPx={receiptPx}
            overlay={overlay}
            clip={clip}
            panelPx={PANEL_PX}
            sheetPx={SHEET_PX}
            headerPx={HEADER_PX}
            snap={snap}
            active={!done}
            onReady={() => setSceneReady(true)}
          />
          {/* Soft falloff at the edges of the desk */}
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_45%_40%,transparent_55%,rgb(23_24_26/0.10))]" />
          {/* The bill's type, mapped onto the paper every frame. Multiply lets it sit in the paper's light. */}
          <div className="pointer-events-none absolute inset-0 mix-blend-multiply">
            <div ref={overlay} className="absolute top-0 left-0 origin-top-left opacity-0" style={{ width: RECEIPT_WIDTH }}>
              <div ref={clip}>
                <Receipt data={data} surface="bare" />
              </div>
            </div>
          </div>
        </SceneBoundary>
      )}

      {mode === "2d" && receiptPx > 0 && (
        <FlatPrinter data={data} receiptPx={receiptPx} animate={!env.reduced} panelPx={PANEL_PX} sheetPx={SHEET_PX} done={done} onDone={() => setDone(true)} />
      )}

      <header className="absolute inset-x-0 top-0 z-10 flex h-14 items-center justify-between bg-stone-2/85 px-5 backdrop-blur-md sm:h-auto sm:bg-transparent sm:px-8 sm:py-6 sm:backdrop-blur-none">
        <Wordmark />
        <div className="flex items-center gap-3">
          {!done && (
            <Button variant="ghost" size="sm" onClick={skip} className="animate-fade">
              Skip
              <kbd className="hidden font-sans text-2xs text-ink-3 sm:inline">Esc</kbd>
            </Button>
          )}
          <Link
            href={`/bills/${bill.id}`}
            aria-label="Close and view bill"
            className="inline-flex size-9 items-center justify-center rounded-control text-ink-2 transition-colors hover:bg-black/5 hover:text-ink"
          >
            <X className="size-4.5" />
          </Link>
        </div>
      </header>

      {done && (
        <>
          <PrintedPanel bill={bill} />
          <MobileSheet bill={bill} />
        </>
      )}
    </div>
  );
}

function PrintedPanel({ bill }: { bill: Bill }) {
  const actions = useBillActions(bill);
  return (
    <aside
      aria-label="Bill printed"
      className="absolute top-1/2 right-14 hidden w-[340px] -translate-y-1/2 animate-rise [animation-delay:200ms] sm:block"
    >
      <h1 className="display text-3xl">Printed.</h1>
      <p className="mt-3 text-base text-ink-2">
        {bill.number} for {bill.recipient.name},{" "}
        <span className="text-ink">{formatMoney(bill.amount, bill.currency)}</span>. Send it their way.
      </p>

      <div className="mt-8 flex flex-col gap-2">
        <Button variant="primary" size="lg" icon={<Link2 />} onClick={actions.copyLink} className="justify-start">
          Copy link to bill
        </Button>
        {actions.canShare && (
          <Button size="lg" icon={<Share2 />} onClick={actions.share} className="justify-start">
            Share…
          </Button>
        )}
        <Button size="lg" icon={<Download />} onClick={actions.downloadPdf} disabled={actions.pdfBusy} className="justify-start">
          {actions.pdfBusy ? "Making PDF…" : "Download PDF"}
        </Button>
      </div>
      <p className="mt-3 text-xs text-ink-3">The link carries the bill itself, so it opens on any device.</p>

      <div className="mt-8 flex gap-2 border-t border-rule-strong/70 pt-6">
        <ButtonLink href={`/bills/${bill.id}`} variant="secondary">
          View bill
        </ButtonLink>
        <ButtonLink href="/bills/new" variant="ghost" icon={<Plus />}>
          Another
        </ButtonLink>
      </div>
    </aside>
  );
}

/** Phones: the same actions in one row within thumb reach. Sharing leads, since that's what phones do best. */
function MobileSheet({ bill }: { bill: Bill }) {
  const actions = useBillActions(bill);
  return (
    <section
      aria-label="Bill printed"
      className="absolute inset-x-0 bottom-0 animate-rise rounded-t-[16px] bg-surface px-5 pt-4 pb-[max(20px,env(safe-area-inset-bottom))] shadow-float sm:hidden"
      style={{ minHeight: SHEET_PX }}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-lg font-medium tracking-(--tracking-heading)">Printed.</h1>
        <Link href={`/bills/${bill.id}`} className="text-sm text-ink-2 underline decoration-ink-4 underline-offset-4">
          View bill
        </Link>
      </div>
      <div className="mt-3 flex gap-2">
        {actions.canShare ? (
          <Button variant="primary" size="lg" icon={<Share2 />} onClick={actions.share} className="flex-1">
            Share bill
          </Button>
        ) : (
          <Button variant="primary" size="lg" icon={<Link2 />} onClick={actions.copyLink} className="flex-1">
            Copy link
          </Button>
        )}
        {actions.canShare && (
          <Button size="lg" onClick={actions.copyLink} aria-label="Copy link" className="w-12 px-0">
            <Link2 />
          </Button>
        )}
        <Button size="lg" onClick={actions.downloadPdf} disabled={actions.pdfBusy} aria-label="Download PDF" className="w-12 px-0">
          <Download />
        </Button>
      </div>
    </section>
  );
}

function Missing() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 text-center">
      <p className="text-lg">This bill isn&apos;t in this browser.</p>
      <ButtonLink href="/bills" variant="secondary">
        Go to your bills
      </ButtonLink>
    </div>
  );
}

/** If WebGL fails mid-flight (context loss, driver trouble), fall back to the flat printer. */
class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("3D printer unavailable, using the flat version.", error);
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
