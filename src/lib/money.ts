import type { Currency } from "./types";

const LOCALE: Record<Currency, string> = {
  GBP: "en-GB",
  USD: "en-US",
  EUR: "en-IE",
  INR: "en-IN",
};

export const CURRENCY_LABEL: Record<Currency, string> = {
  GBP: "British pound",
  USD: "US dollar",
  EUR: "Euro",
  INR: "Indian rupee",
};

const cache = new Map<string, Intl.NumberFormat>();
function formatter(currency: Currency, compact: boolean) {
  const key = `${currency}:${compact}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE[currency], {
      style: "currency",
      currency,
      minimumFractionDigits: compact ? 0 : 2,
      maximumFractionDigits: 2,
    });
    cache.set(key, f);
  }
  return f;
}

/** 2050 → "£20.50". `compact` drops ".00" on whole amounts. */
export function formatMoney(minor: number, currency: Currency, opts: { compact?: boolean } = {}) {
  const major = minor / 100;
  const compact = opts.compact && Number.isInteger(major);
  return formatter(currency, !!compact).format(major);
}

export function currencySymbol(currency: Currency) {
  return (
    formatter(currency, true)
      .formatToParts(0)
      .find((p) => p.type === "currency")?.value ?? currency
  );
}

/** Parses user input like "1,250.5" into minor units. Returns null when it isn't a usable amount. */
export function parseMoney(input: string): number | null {
  const cleaned = input.replace(/[,\s]/g, "").replace(/^[^\d.]+/, "");
  if (!/^\d*\.?\d{0,2}$/.test(cleaned) || cleaned === "" || cleaned === ".") return null;
  const value = Math.round(parseFloat(cleaned) * 100);
  return Number.isFinite(value) ? value : null;
}

/** Minor units back to an editable string: 2050 → "20.50", 2000 → "20". */
export function toInputValue(minor: number) {
  const major = minor / 100;
  return Number.isInteger(major) ? String(major) : major.toFixed(2);
}
