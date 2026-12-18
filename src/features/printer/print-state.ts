import gsap from "gsap";

/**
 * The whole print, as numbers. GSAP writes them, the 3D scene reads them every
 * frame. Nothing here touches React state, so the animation never re-renders.
 */
export type PrintState = {
  press: number; // feed button travel, 0..1
  power: number; // LED warm-up, 0..1
  ready: number; // LED amber → green, 0..1
  feed: number; // fraction of the receipt that has left the slot, 0..1
  motor: number; // vibration intensity while feeding, 0..1
  cut: number; // cutter stroke, 0..1..0
  drop: number; // torn receipt falling to the desk, 0..1
  reveal: number; // final camera pull-back and side panel, 0..1
};

export const initialPrintState = (): PrintState => ({
  press: 0,
  power: 0,
  ready: 0,
  feed: 0,
  motor: 0,
  cut: 0,
  drop: 0,
  reveal: 0,
});

/** Seconds of feed for a receipt `lengthCm` long. Longer bills print longer, within reason. */
export function feedDuration(lengthCm: number) {
  return gsap.utils.clamp(2.4, 4.2, lengthCm * 0.19);
}

export function buildPrintTimeline(s: PrintState, lengthCm: number, onComplete: () => void) {
  const feed = feedDuration(lengthCm);
  const tl = gsap.timeline({ onComplete, defaults: { ease: "power2.out" } });

  tl
    // A press of the feed button wakes the printer.
    .to(s, { press: 1, duration: 0.12, ease: "power2.in" }, 0.25)
    .to(s, { press: 0, duration: 0.28, ease: "power3.out" }, ">")
    .to(s, { power: 1, duration: 0.25 }, 0.33)
    .to(s, { ready: 1, duration: 0.3, ease: "power1.inOut" }, 0.62)
    // Feed. Linear here: the scene turns it into line-by-line steps.
    .to(s, { motor: 1, duration: 0.12, ease: "none" }, 0.92)
    .to(s, { feed: 1, duration: feed, ease: "none" }, 0.98)
    .to(s, { motor: 0, duration: 0.1, ease: "none" }, `>-0.05`)
    // Cutter stroke.
    .to(s, { cut: 1, duration: 0.09, ease: "power3.in" }, "+=0.22")
    .to(s, { cut: 0, duration: 0.22, ease: "power2.out" }, ">")
    // The receipt drops and settles on the desk.
    .to(s, { drop: 1, duration: 0.95, ease: "none" }, "-=0.18")
    .to(s, { reveal: 1, duration: 1.1, ease: "power3.inOut" }, "-=0.55")
    .to(s, { power: 0.45, duration: 0.8 }, "-=0.6");

  return tl;
}
