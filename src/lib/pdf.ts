import type { PDFFont, PDFPage, RGB } from "pdf-lib";
import { billStatus, paidTotal, remaining, STATUS_LABEL } from "./bill";
import { formatDate } from "./dates";
import { formatMoney } from "./money";
import { methodRows, methodTitle, upiUri } from "./payment";
import type { Bill, IsoDate } from "./types";

/**
 * A real, vector A4 PDF of the bill, built in the browser.
 * Standard PDF fonts only cover Latin-1, so symbols outside it (₹) fall back to codes.
 */
export async function downloadBillPdf(bill: Bill, now: IsoDate, footer?: string) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const QR = await import("qrcode");

  const doc = await PDFDocument.create();
  doc.setTitle(`${bill.number} for ${bill.recipient.name}`);
  doc.setAuthor(bill.from.name);
  doc.setCreator("Payup");

  const page = doc.addPage([595.28, 841.89]);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const ink = rgb(0.09, 0.094, 0.102);
  const ink2 = rgb(0.333, 0.341, 0.361);
  const ink3 = rgb(0.545, 0.553, 0.573);
  const rule = rgb(0.886, 0.886, 0.871);

  const M = 56;
  const W = page.getWidth() - M * 2;
  let y = page.getHeight() - M;

  const safe = (s: string) => s.replace(/₹/g, "INR ").replace(/[^\x20-\xFF\n]/g, "");
  const money = (n: number) => safe(formatMoney(n, bill.currency));
  const text = (s: string, x: number, yy: number, size: number, font: PDFFont = regular, color: RGB = ink) =>
    page.drawText(safe(s), { x, y: yy, size, font, color });
  const right = (s: string, xRight: number, yy: number, size: number, font: PDFFont = regular, color: RGB = ink) =>
    text(s, xRight - font.widthOfTextAtSize(safe(s), size), yy, size, font, color);
  const hr = (yy: number) => page.drawLine({ start: { x: M, y: yy }, end: { x: M + W, y: yy }, thickness: 0.75, color: rule });

  // Header
  text(bill.from.name, M, y, 20, bold);
  right("Bill", M + W, y, 20, regular, ink2);
  y -= 18;
  if (bill.from.email) text(bill.from.email, M, y, 10, regular, ink2);
  right(bill.number, M + W, y, 10, regular, ink2);

  y -= 48;
  const col2 = M + W / 2;
  text("Billed to", M, y, 9, regular, ink3);
  text("Issued", col2, y, 9, regular, ink3);
  text("Due", col2 + 120, y, 9, regular, ink3);
  y -= 15;
  text(bill.recipient.name, M, y, 12, bold);
  text(formatDate(bill.issueDate), col2, y, 12);
  text(bill.dueDate ? formatDate(bill.dueDate) : "On receipt", col2 + 120, y, 12);
  if (bill.recipient.email) text(bill.recipient.email, M, y - 15, 10, regular, ink2);

  // Line item
  y -= 56;
  text("Description", M, y, 9, regular, ink3);
  right("Amount", M + W, y, 9, regular, ink3);
  y -= 10;
  hr(y);
  y -= 22;
  const lines = wrap(safe(bill.title), regular, 12, W - 140);
  lines.forEach((l, i) => text(l, M, y - i * 16, 12));
  right(money(bill.amount), M + W, y, 12);
  y -= (lines.length - 1) * 16 + 18;
  hr(y);

  // Totals
  const paid = paidTotal(bill);
  y -= 26;
  const status = billStatus(bill, now);
  if (paid > 0 && status !== "paid") {
    right("Paid so far", M + W - 120, y, 10, regular, ink2);
    right(money(paid), M + W, y, 10, regular, ink2);
    y -= 20;
  }
  right(status === "paid" ? "Total" : "Amount due", M + W - 120, y, 12, bold);
  right(money(status === "paid" ? bill.amount : remaining(bill)), M + W, y, 18, bold);
  y -= 20;
  right(`Status: ${STATUS_LABEL[status]}`, M + W, y, 9, regular, ink3);

  if (bill.notes) {
    y -= 34;
    text("Note", M, y, 9, regular, ink3);
    y -= 16;
    wrap(safe(bill.notes), regular, 11, W * 0.7).forEach((l) => {
      text(l, M, y, 11, regular, ink2);
      y -= 15;
    });
  }

  // Payment methods
  const methods = bill.paymentMethods;
  if (methods.length && status !== "paid" && status !== "cancelled") {
    y -= 30;
    text("How to pay", M, y, 9, regular, ink3);
    y -= 8;
    hr(y);
    y -= 22;
    for (const m of methods) {
      if (y < 160) break;
      text(methodTitle(m), M, y, 11, bold);
      let rowY = y - 16;
      for (const [k, v] of methodRows(m)) {
        text(k, M, rowY, 10, regular, ink3);
        text(v, M + 90, rowY, 10);
        rowY -= 14;
      }
      const qrSize = 84;
      if (m.kind === "upi") {
        const png = await QR.toDataURL(upiUri(m, { amountMinor: remaining(bill), currency: bill.currency, note: bill.title }), { margin: 0, width: 300 });
        const img = await doc.embedPng(png);
        page.drawImage(img, { x: M + W - qrSize, y: y - qrSize + 10, width: qrSize, height: qrSize });
        rowY = Math.min(rowY, y - qrSize);
      } else if (m.kind === "qr" && m.image.startsWith("data:image/png")) {
        const img = await doc.embedPng(m.image);
        page.drawImage(img, { x: M + W - qrSize, y: y - qrSize + 10, width: qrSize, height: qrSize });
        rowY = Math.min(rowY, y - qrSize);
      }
      y = rowY - 14;
    }
  }

  // Footer
  drawFooter(page, regular, ink3, M, footer);

  const bytes = await doc.save();
  const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${bill.number} ${bill.recipient.name}.pdf`.replace(/[^\w .-]/g, "");
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function drawFooter(page: PDFPage, font: PDFFont, color: RGB, M: number, footer?: string) {
  const s = (footer ?? "").replace(/[^\x20-\xFF]/g, "");
  if (s) page.drawText(s, { x: M, y: M, size: 9, font, color });
  const mark = "Made with Payup";
  page.drawText(mark, { x: page.getWidth() - M - font.widthOfTextAtSize(mark, 9), y: M, size: 9, font, color });
}

function wrap(s: string, font: PDFFont, size: number, max: number) {
  const out: string[] = [];
  for (const para of s.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) > max && line) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}
