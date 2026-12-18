# Payup — build plan

Stack: Next 16.5 (App Router, cacheComponents), React 19, Tailwind v4, R3F 9 + drei 10, GSAP, Zustand (localStorage), pdf-lib, qrcode, lucide.

## Design system
- Palette: stone `#F1F1EE` bg, white surface, ink `#17181A`, carbon-copy blue `#2F45C9` accent (selection/focus only), status greens/ambers/reds muted.
- Type: Schibsted Grotesk (UI + figures, tabular nums). IBM Plex Mono only on the receipt paper itself.
- Tokens in `globals.css` `@theme`: colors, type scale, radii (6/10/pill), one popover shadow, motion durations/eases.

## Stages
- [x] 1. Foundation: tokens, fonts, types, money/date utils, invoice status derivation, seed data, zustand stores (bills, settings, toasts), hydration gate
- [x] 2. App shell (sidebar) + dashboard (owed sentence, collected/pending/overdue, ledger bar, needs-attention, recent)
- [x] 3. Create bill: form sections + live receipt preview, payment methods, validation
- [x] 4. Printer: R3F top-down scene, HTML receipt overlay synced by projection, GSAP timeline, skip, reduced-motion + no-WebGL fallback
- [x] 5. Bill detail: receipt, status, record payment dialog, payment history (claims vs verified), share link (hash-encoded), copy payment details, PDF (pdf-lib), cancel
- [x] 6. Public bill page `/i/[id]#d=` (recipient view, "I've paid" claim)
- [x] 7. Bills list: status filters with counts, search, table
- [x] 8. Settings: profile, payment methods, default currency, invoice prefs, reset demo data
- [x] 9. Verify: typecheck, lint, build, browser walkthrough (claude-in-chrome)

## Honesty constraints
- No gateway. Status = pending until creator records payment. Recipient "I've paid" = claim only.
- Share link carries bill data in URL hash (works on any device, no backend). Claims made on other devices don't sync back.

## Review (2026-12-18)
- All stages built and walked through in Chrome at 1280×800: dashboard, create → print (3D) → panel, detail + record payment + undo, bills list filters, settings, public link from hash, flat fallback (`?mode=flat`).
- `tsc`, `eslint`, `next build` clean.
- Known limits: no backend (local storage, single browser); claims from recipients on other devices can't sync back (they get an email/copy-message path instead); PDF uses standard fonts so ₹ prints as "INR".
- Printer composition tuned for ~1280–1600px wide desktop; tall receipts render smaller.

## Mobile pass (2026-12-18)
- [x] Shell: top bar + bottom tabs < md; responsive padding; 16px inputs on mobile
- [x] Overview, bill detail, settings, public page: stack columns
- [x] Bills list: card list on mobile, scrollable filters
- [x] New bill: single column, fitting segmented control, preview hidden < lg
- [x] Printer: bottom-sheet panel on mobile, camera insets, flat fallback centered
- [x] Verify at 390×844 in Chrome
- Verified in 390px and 820px same-origin iframes (Chrome window couldn't be resized): overview, bills, new bill, detail, settings, public link, 3D + flat printer. Desktop printer unchanged.
