"use client";

import { useEffect, useState } from "react";

const cache = new Map<string, string>();

/** Renders `text` as a QR code SVG string. Empty until ready. */
export function useQrSvg(text: string | null, color = "#1d1d1d") {
  const key = `${color}|${text}`;
  const [loaded, setLoaded] = useState<{ key: string; svg: string } | null>(null);
  const cached = text ? cache.get(key) : undefined;

  useEffect(() => {
    if (!text || cache.has(key)) return;
    let alive = true;
    import("qrcode")
      .then((QR) =>
        QR.toString(text, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: color, light: "#0000" } }),
      )
      .then((svg) => {
        cache.set(key, svg);
        if (alive) setLoaded({ key, svg });
      });
    return () => {
      alive = false;
    };
  }, [key, text, color]);

  if (!text) return "";
  return cached ?? (loaded?.key === key ? loaded.svg : "");
}
