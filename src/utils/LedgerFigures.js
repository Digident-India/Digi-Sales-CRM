/**
 * Pure calculations for the ledger PDF: amounts, GST label, GSTIN check and status of one invoice.
 *
 * Kept the same as manage.digident.in (Monthyearexcelexport.jsx) so that both sites give the same
 * ledger for the same month. Paid and balance are therefore read straight from invoice.summary and
 * NOT from getInvoiceFigures() (utils/InvoiceMath.js). Change both repos together.
 *
 * Used by: utils/LedgerPdf.js, components/invoice/LedgerExport.jsx
 */

// ─── Constants ────────────────────────────────────────────────────────────────
export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
export const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// ─── Financial year (1 April - 31 March) ──────────────────────────────────────
const APRIL = 3; // getMonth() counts from 0

/** Year in which the financial year of a date starts: 15 Feb 2027 -> 2026. */
export const getFinancialYear = (date) => {
  const day = new Date(date);
  return day.getMonth() >= APRIL ? day.getFullYear() : day.getFullYear() - 1;
};

/** 2026 -> "2026-27" */
export const getFinancialYearLabel = (startYear) =>
  `${startYear}-${String(startYear + 1).slice(-2)}`;

/** April to March, in order, with the calendar year of each month. */
export const getFinancialYearMonths = (startYear) =>
  MONTH_NAMES.map((_, offset) => {
    const month = (APRIL + offset) % MONTH_NAMES.length;
    const year = month >= APRIL ? startYear : startYear + 1;
    return { month, label: `${MONTH_NAMES[month]} ${year}` };
  });

// Same colours as the customer statement
export const ORA = [230, 135, 54];
export const ORA_D = [212, 112, 42];
export const BLK = [0, 0, 0];
export const WHT = [255, 255, 255];
export const GRY = [243, 243, 243];
export const RED = [210, 59, 59];
export const GREEN = [22, 163, 74];
export const AMBER = [202, 138, 4];
export const MUTED = [136, 136, 136];
export const TEXT = [25, 25, 25];

// GST state codes (first 2 digits of a GSTIN)
export const STATES = {
  "01": "Jammu & Kashmir",
  "02": "Himachal Pradesh",
  "03": "Punjab",
  "04": "Chandigarh",
  "05": "Uttarakhand",
  "06": "Haryana",
  "07": "Delhi",
  "08": "Rajasthan",
  "09": "Uttar Pradesh",
  10: "Bihar",
  11: "Sikkim",
  12: "Arunachal Pradesh",
  13: "Nagaland",
  14: "Manipur",
  15: "Mizoram",
  16: "Tripura",
  17: "Meghalaya",
  18: "Assam",
  19: "West Bengal",
  20: "Jharkhand",
  21: "Odisha",
  22: "Chhattisgarh",
  23: "Madhya Pradesh",
  24: "Gujarat",
  26: "Dadra & Nagar Haveli and Daman & Diu",
  27: "Maharashtra",
  29: "Karnataka",
  30: "Goa",
  31: "Lakshadweep",
  32: "Kerala",
  33: "Tamil Nadu",
  34: "Puducherry",
  35: "Andaman & Nicobar",
  36: "Telangana",
  37: "Andhra Pradesh",
  38: "Ladakh",
  97: "Other Territory",
};
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

// ─── Helpers ──────────────────────────────────────────────────────────────────
export const fmtDate = (d) => {
  if (!d) return "-";
  const dt = new Date(d);
  return `${String(dt.getDate()).padStart(2, "0")}-${MONTH_SHORT[dt.getMonth()]}-${dt.getFullYear()}`;
};
export const lastDayOf = (m, y) => new Date(y, m, 0).getDate();
export const sum = (arr, fn) => arr.reduce((s, x) => s + (Number(fn(x)) || 0), 0);
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// 4,88,217.50
export const num = (n) =>
  Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// INR 4,88,217.50  |  INR 60,800
export const inr = (n) => {
  const v = r2(n);
  return `INR ${Number.isInteger(v) ? v.toLocaleString("en-IN") : num(v)}`;
};

export const getCity = (inv) =>
  inv.billTo?.city || inv.billTo?.address?.split("\n")[0]?.split(",").pop()?.trim() || "";
export const invNo = (inv) =>
  inv.invoiceNumber ? `#${String(inv.invoiceNumber).replace(/^#+/, "")}` : "-";
export const isCancelled = (inv) => String(inv.status || "").toLowerCase() === "cancelled";

// "IGST" | "CGST+SGST"
export const taxType = (t) => {
  const s = String(t || "").toUpperCase();
  if (s.includes("IGST")) return "IGST";
  if (s.includes("CGST") || s.includes("SGST") || s.includes("UTGST")) return "CGST+SGST";
  return s || "GST";
};

// e.g. "IGST 5%"  /  "IGST 5/12%"
const gstLabel = (inv) => {
  const items = inv.items || [];
  const taxed = items.filter((it) => Number(it.gstAmount) > 0);
  const use = taxed.length ? taxed : items;
  if (!use.length) return "-";
  const byType = {};
  use.forEach((it) => {
    const t = taxType(it.gstType);
    (byType[t] = byType[t] || new Set()).add(Number(it.gstPercent) || 0);
  });
  return Object.entries(byType)
    .map(([t, rates]) => `${t} ${[...rates].sort((a, b) => a - b).join("/")}%`)
    .join(", ");
};

// Paid / balance straight from the invoice summary
const paidAndBalance = (inv) => ({
  paid: Number(inv.summary?.paidAmount || 0),
  balance: Number(inv.summary?.amountToPay || 0),
});

// Every number the ledger needs for one invoice
export const invoiceFigures = (inv) => {
  const s = inv.summary || {};
  const items = inv.items || [];
  const pay = paidAndBalance(inv);
  const gstin = String(inv.billTo?.gstin || "")
    .trim()
    .toUpperCase();
  const due = inv.dueDate ? new Date(inv.dueDate) : null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const overdueDays = due && pay.balance > 0.01 ? Math.floor((today - due) / 86400000) : 0;
  return {
    gross: Number(s.totalGrossValue ?? sum(items, (it) => it.grossAmount ?? it.qty * it.price)),
    discount: Number(s.totalDiscount ?? sum(items, (it) => it.discountValue)),
    taxable: Number(s.totalNet ?? sum(items, (it) => it.totalNet)),
    tax: Number(s.totalTax ?? sum(items, (it) => it.gstAmount)),
    total: Number(s.totalPayAmount || 0),
    paid: pay.paid,
    balance: pay.balance,
    gstin,
    gstinOk: !gstin || GSTIN_RE.test(gstin),
    state: STATES[gstin.slice(0, 2)] || "",
    gstText: gstLabel(inv),
    overdueDays,
  };
};

// Status from the amounts (an invoice marked "paid" with a balance left shows PARTIAL)
export const statusOf = (inv, f) => {
  const st = String(inv.status || "").toLowerCase();
  if (st === "cancelled") return ["CANCELLED", MUTED];
  if (st === "draft") return ["DRAFT", MUTED];
  if (f.balance <= 0.01) return ["PAID", GREEN];
  if (f.paid > 0.01) return ["PARTIAL", AMBER];
  if (f.overdueDays > 0) return ["OVERDUE", RED];
  return ["UNPAID", [234, 88, 12]];
};
