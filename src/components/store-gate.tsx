"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePayup } from "@/store/payup";
import { today } from "@/lib/dates";

let hydration: Promise<void> | null = null;

/** Rehydrates the persisted store once per page load and seeds demo data on first visit. */
function hydrate() {
  hydration ??= Promise.resolve(usePayup.persist.rehydrate()).then(() => {
    usePayup.getState().seedIfEmpty();
  });
  return hydration;
}

/**
 * Local data only exists in the browser. Everything that reads it, or reads the
 * current date, renders inside this gate so nothing data-dependent is prerendered.
 */
export function StoreGate({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    hydrate().then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);
  return ready ? children : fallback;
}

/** Today's ISO date. Only valid inside StoreGate, which never renders on the server. */
export function useToday() {
  const [value] = useState(today);
  return value;
}
