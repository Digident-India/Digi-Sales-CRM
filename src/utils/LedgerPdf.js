/**
 * Builds the monthly / yearly sales ledger PDF (A4 landscape): summary cards, one row per invoice,
 * month-wise totals (yearly only) and the rate-wise, B2B / B2C and HSN-wise GST summary.
 *
 * Same figures as manage.digident.in (Monthyearexcelexport.jsx); the table layout here is newer.
 * The built-in PDF fonts have no rupee sign, so amounts print as "INR".
 *
 * Used by: components/invoice/LedgerExport.jsx
 */

import logoMain from "../assets/home/DigidentLogo.png";
import logoWatermark from "../assets/home/DigidentLogoWatermark.png";
import {
  MONTH_NAMES,
  MONTH_SHORT,
  ORA,
  ORA_D,
  BLK,
  WHT,
  GRY,
  RED,
  GREEN,
  AMBER,
  MUTED,
  TEXT,
  STATES,
  fmtDate,
  lastDayOf,
  getFinancialYearLabel,
  getFinancialYearMonths,
  sum,
  num,
  inr,
  getCity,
  invNo,
  isCancelled,
  taxType,
  invoiceFigures,
  statusOf,
} from "./LedgerFigures.js";

const GRID = { lineColor: [226, 221, 216], lineWidth: 0.15 };
const EDGE = 3; // free space at the left and right end of a table row

/** Keeps the first and last column away from the table border. */
const padEdges = ({ cell, column, table }) => {
  if (column.index === 0) cell.styles.cellPadding = { ...toSides(cell), left: EDGE };
  if (column.index + cell.colSpan === table.columns.length) {
    cell.styles.cellPadding = { ...toSides(cell), right: EDGE };
  }
};
const toSides = ({ styles: { cellPadding } }) =>
  typeof cellPadding === "number"
    ? { top: cellPadding, bottom: cellPadding, left: cellPadding, right: cellPadding }
    : cellPadding;

/**
 * Creates the ledger and downloads it.
 *
 * @param {object[]} rawInvoices Full invoices from invoiceService.getByMonthYear.
 * @param {number|null} month 1-12 for a monthly ledger, null for a financial year (Apr - Mar).
 * @param {number} year Calendar year; for a financial year the year in which it starts.
 * @returns {Promise<void>}
 */
export const generateLedgerPdf = async (rawInvoices, month, year) => {
  const invoices = [...rawInvoices].sort(
    (a, b) => new Date(b.invoiceDate) - new Date(a.invoiceDate)
  );

  const { default: jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
  const PW = doc.internal.pageSize.getWidth(); // 297
  const PH = doc.internal.pageSize.getHeight(); // 210
  const M = 14;
  const W = PW - 2 * M; // 269

  const isYearly = !month;
  const periodLabel = isYearly
    ? `FY ${getFinancialYearLabel(year)}`
    : `${MONTH_NAMES[month - 1]} ${year}`;
  const periodRange = isYearly
    ? `01 Apr ${year} - 31 Mar ${year + 1}`
    : `01 ${MONTH_SHORT[month - 1]} ${year} - ${lastDayOf(month, year)} ${MONTH_SHORT[month - 1]} ${year}`;
  const seller = invoices[0]?.seller || {};
  const sellerGstin = String(seller.gstin || "").toUpperCase();

  // ── Figures ──
  const figs = invoices.map(invoiceFigures);
  const active = invoices.map((inv) => !isCancelled(inv));
  const tot = (key) => figs.reduce((s, f, i) => s + (active[i] ? f[key] : 0), 0);
  const T = {
    gross: tot("gross"),
    discount: tot("discount"),
    taxable: tot("taxable"),
    tax: tot("tax"),
    total: tot("total"),
    paid: tot("paid"),
    balance: tot("balance"),
  };
  const activeInv = invoices.filter((_, i) => active[i]);
  const cancelledCount = invoices.length - activeInv.length;
  const overdueAmt = figs.reduce(
    (s, f, i) => s + (active[i] && f.overdueDays > 0 ? f.balance : 0),
    0
  );
  const customerCount = new Set(
    activeInv.map((i) => i.billTo?.companyName || i.billTo?.contactPerson || "Unknown")
  ).size;

  /* ── Page chrome ── */
  const drawWatermark = () => {
    doc.saveGraphicsState();
    doc.setGState(new doc.GState({ opacity: 0.05 }));
    try {
      doc.addImage(logoWatermark, "PNG", (PW - 130) / 2, 52, 130, 101, undefined, "FAST");
    } catch {
      // The watermark is decorative: the ledger is still valid without it.
    }
    doc.restoreGraphicsState();
  };

  const drawHeader = () => {
    drawWatermark();
    doc.setFillColor(...ORA);
    doc.rect(0, 4, 44, 3.6, "F");
    doc.rect(0, 10, 33, 3.6, "F");
    doc.setFillColor(...BLK);
    doc.rect(PW - 92, 0, 92, 14, "F");
    doc.triangle(PW - 92, 0, PW - 92, 14, PW - 107, 0, "F");
    doc.setFont("helvetica", "bold").setFontSize(26).setTextColor(0);
    doc.text("STATEMENT", M, 30);
    try {
      doc.addImage(logoMain, "PNG", PW - 13 - 38, 15, 38, 19.7, "lg");
    } catch {
      doc.setFontSize(15).setTextColor(...ORA);
      doc.text("Digident", PW - M, 26, { align: "right" });
    }
  };

  const drawFooter = () => {
    doc.setFillColor(...BLK);
    doc.rect(0, PH - 11, 92, 11, "F");
    doc.triangle(92, PH - 11, 92, PH, 103, PH, "F");
    doc.setFillColor(...ORA);
    doc.rect(PW - 60, PH - 6, 60, 6, "F");
    doc.triangle(PW - 60, PH - 6, PW - 60, PH, PW - 70, PH, "F");

    doc.setFont("helvetica", "bold").setFontSize(8.5).setTextColor(0);
    doc.text(
      `${(seller.companyName || "DIGIDENT INDIA PRIVATE LIMITED").toUpperCase()}${sellerGstin ? `   |   GSTIN: ${sellerGstin}` : ""}`,
      M,
      PH - 20
    );
    const addr =
      seller.address ||
      "Digident India Pvt Ltd, 314, Professor Colony, Near Matlani Garden, Behind Agrawal Sweets, Sapna Sangita Road,Indore, (M.P.) 452001.";
    doc.setFont("helvetica", "normal").setFontSize(7.3).setTextColor(50, 50, 50);
    doc.text(doc.splitTextToSize(addr, W), M, PH - 15.8);

    doc
      .setFont("helvetica", "normal")
      .setFontSize(8)
      .setTextColor(...WHT);
    doc.text(
      `Email: ${seller.email || "info@digident.in"}  |  Contact: ${seller.contactNumber || "+91 9294503001"}`,
      M,
      PH - 4.3
    );
  };

  const decorated = new Set();
  const decorate = () => {
    const p = doc.internal.getCurrentPageInfo().pageNumber;
    if (decorated.has(p)) return;
    decorated.add(p);
    drawHeader();
    drawFooter();
  };

  const TOP_NEXT = 37; // table top on page 2+
  const BOTTOM = 28; // keeps the last row clear of the footer block

  /* ══════════ PAGE 1 TOP ══════════ */
  decorate();

  // Left: what this statement is
  doc.setFillColor(...ORA);
  doc.rect(M, 37, 1.8, 21, "F");
  doc.setFont("helvetica", "bold").setFontSize(12.5).setTextColor(0);
  doc.text(
    isYearly ? `Yearly Sales Ledger - ${periodLabel}` : `Monthly Sales Ledger - ${periodLabel}`,
    20,
    42
  );
  doc.setFont("helvetica", "normal").setFontSize(8.3).setTextColor(85, 85, 85);
  doc.text(`All Customers (${customerCount})   |   Period: ${periodRange}`, 20, 48);
  if (sellerGstin) {
    const st = STATES[sellerGstin.slice(0, 2)];
    doc.text(
      `Seller GSTIN: ${sellerGstin}${st ? `   |   State: ${st} (${sellerGstin.slice(0, 2)})` : ""}`,
      20,
      53
    );
  }
  doc.text("All amounts in INR.   Net Value (before GST) + GST = Gross Value (after GST).", 20, 58);

  // Right: statement date
  doc
    .setFont("helvetica", "bold")
    .setFontSize(7.3)
    .setTextColor(...ORA);
  doc.text("STATEMENT DATE", PW - M, 41, { align: "right" });
  doc.setFont("helvetica", "normal").setFontSize(9.3).setTextColor(0);
  doc.text(
    new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" }),
    PW - M,
    47,
    { align: "right" }
  );

  doc.setDrawColor(155, 155, 155).setLineWidth(0.25);
  doc.line(M, 62, PW - M, 62);

  // Summary cards
  const cardY = 66,
    cardH = 18,
    gap = 4;
  const cards = [
    { label: "TOTAL INVOICES", value: String(activeInv.length), accent: ORA },
    { label: "NET VALUE (BEFORE GST)", value: inr(T.taxable), accent: ORA },
    { label: "GST", value: inr(T.tax), accent: ORA },
    { label: "GROSS VALUE (AFTER GST)", value: inr(T.total), accent: ORA },
    { label: "RECEIVED", value: inr(T.paid), accent: GREEN },
    { label: "BALANCE DUE", value: inr(T.balance), accent: T.balance > 0.01 ? RED : GREEN },
  ];
  const cardW = (W - gap * (cards.length - 1)) / cards.length;
  cards.forEach((c, i) => {
    const cx = M + i * (cardW + gap);
    doc.setFillColor(...GRY);
    doc.roundedRect(cx, cardY, cardW, cardH, 1.5, 1.5, "F");
    doc.setFillColor(...c.accent);
    doc.roundedRect(cx, cardY, cardW, 1.4, 0.7, 0.7, "F");
    doc.setFont("helvetica", "bold").setFontSize(6.2).setTextColor(110, 110, 110);
    doc.text(c.label, cx + cardW / 2, cardY + 7, { align: "center" });
    doc
      .setFont("helvetica", "bold")
      .setFontSize(9.8)
      .setTextColor(...c.accent);
    doc.text(c.value, cx + cardW / 2, cardY + 13.8, { align: "center" });
  });

  const notes = [
    `List value (before discount): ${inr(T.gross)}`,
    `Discount: ${inr(T.discount)}`,
    overdueAmt > 0.01 ? `Overdue now: ${inr(overdueAmt)}` : "",
    cancelledCount ? `Cancelled: ${cancelledCount} (not in totals)` : "",
  ]
    .filter(Boolean)
    .join("   |   ");
  doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(105, 105, 105);
  doc.text(notes, PW - M, cardY + cardH + 4.8, { align: "right" });

  /* ══════════ LEDGER TABLE ══════════ */
  // widths sum to W (269mm) and fit amounts up to 99,99,99,999.99
  const colStyles = {
    0: { cellWidth: 20, halign: "left" }, // Inv No.
    1: { cellWidth: 22, halign: "left" }, // Date / Due
    2: { cellWidth: 70, halign: "left" }, // Customer / GSTIN
    3: { cellWidth: 19, halign: "right" }, // Discount
    4: { cellWidth: 25, halign: "right" }, // Net Value (before GST)  = summary.totalNet
    5: { cellWidth: 20, halign: "right" }, // GST                      = summary.totalTax
    6: { cellWidth: 25, halign: "right" }, // Gross Value (after GST)  = summary.totalPayAmount
    7: { cellWidth: 23, halign: "right" }, // Paid
    8: { cellWidth: 24, halign: "right" }, // Balance
    9: { cellWidth: 21, halign: "center" }, // Status
  };

  const meta = invoices.map((inv, i) => {
    const f = figs[i];
    const [label, color] = statusOf(inv, f);
    const city = getCity(inv);
    let sub2;
    if (f.gstin)
      sub2 = `GSTIN ${f.gstin}${f.state ? ` | ${f.state}` : ""}${f.gstinOk ? "" : "  (check GSTIN)"}`;
    else sub2 = `Unregistered${city ? ` | ${city}` : ""}`;
    return {
      label,
      color,
      f,
      cancelled: !active[i],
      sub1: f.overdueDays > 0 ? `${f.overdueDays} days overdue` : `Due ${fmtDate(inv.dueDate)}`,
      sub1Color: f.overdueDays > 0 ? RED : MUTED,
      sub2,
      sub2Color: f.gstin && !f.gstinOk ? AMBER : MUTED,
      sub6: f.gstText,
    };
  });

  const body = invoices.map((inv, i) => {
    const f = figs[i];
    return [
      invNo(inv),
      fmtDate(inv.invoiceDate),
      inv.billTo?.companyName || inv.billTo?.contactPerson || "-",
      f.discount > 0 ? num(f.discount) : "-",
      num(f.taxable),
      num(f.tax),
      num(f.total),
      f.paid > 0 ? num(f.paid) : "-",
      num(f.balance),
      meta[i].label,
    ];
  });

  const PAD2 = { top: 2.2, bottom: 5, left: 1.8, right: 1.8 }; // room for a 2nd line

  autoTable(doc, {
    startY: cardY + cardH + 8,
    head: [
      [
        "Inv No.",
        "Date / Due",
        "Customer / GSTIN",
        "Discount",
        "Net Value\n(before GST)",
        "GST",
        "Gross Value\n(after GST)",
        "Paid",
        "Balance",
        "Status",
      ],
    ],
    body,
    // the total is part of this table, so it never moves to a page of its own
    foot: [
      [
        { content: `Grand Total  (${activeInv.length} invoices)`, colSpan: 3 },
        num(T.discount),
        num(T.taxable),
        num(T.tax),
        num(T.total),
        num(T.paid),
        num(T.balance),
        "",
      ],
    ],
    showFoot: "lastPage",
    theme: "plain",
    rowPageBreak: "avoid",
    styles: GRID,
    margin: { left: M, right: M, top: TOP_NEXT, bottom: BOTTOM },
    headStyles: {
      fillColor: ORA,
      textColor: WHT,
      fontSize: 7.2,
      fontStyle: "bold",
      valign: "middle",
      cellPadding: { top: 2.4, bottom: 2.4, left: 1.8, right: 1.8 },
    },
    footStyles: {
      fillColor: [245, 240, 235],
      fontSize: 7.5,
      fontStyle: "bold",
      cellPadding: { top: 3, bottom: 3, left: 1.8, right: 1.8 },
    },
    bodyStyles: { fontSize: 7.5, textColor: TEXT, valign: "top", cellPadding: PAD2 },
    alternateRowStyles: { fillColor: [250, 246, 242] },
    columnStyles: colStyles,
    didParseCell: (d) => {
      const c = d.column.index;
      padEdges(d);
      if (d.section !== "body") d.cell.styles.halign = colStyles[c].halign;
      if (d.section === "foot") {
        const footColors = { 0: ORA, 3: AMBER, 7: GREEN, 8: T.balance > 0.01 ? RED : GREEN };
        d.cell.styles.textColor = footColors[c] || BLK;
      }
      if (d.section !== "body") return;
      const m = meta[d.row.index];
      if (c === 0) {
        d.cell.styles.fontStyle = "bold";
        d.cell.styles.textColor = ORA_D;
      }
      if (c === 2) d.cell.styles.fontStyle = "bold";
      if (c === 3 && m.f.discount > 0) d.cell.styles.textColor = AMBER;
      if (c === 6) d.cell.styles.fontStyle = "bold";
      if (c === 7 && m.f.paid > 0) d.cell.styles.textColor = GREEN;
      if (c === 8) {
        d.cell.styles.fontStyle = "bold";
        d.cell.styles.textColor = m.f.balance > 0.01 ? RED : GREEN;
      }
      if (c === 9) {
        d.cell.styles.fontStyle = "bold";
        d.cell.styles.fontSize = 6.4;
        d.cell.styles.textColor = m.color;
      }
      if (m.cancelled) d.cell.styles.textColor = MUTED;
    },
    didDrawCell: (d) => {
      if (d.section !== "body") return;
      const m = meta[d.row.index];
      const c = d.column.index;
      const subY = d.cell.y + d.cell.height - 2;
      const subLine = (text, color, align = "left") => {
        doc
          .setFont("helvetica", "normal")
          .setFontSize(6.2)
          .setTextColor(...color);
        const maxW = d.cell.width - 3.6;
        let t = doc.splitTextToSize(text, maxW)[0] || "";
        if (t.length < text.length) t = t.replace(/.{0,3}$/, "...");
        const x = align === "right" ? d.cell.x + d.cell.width - 1.8 : d.cell.x + 1.8;
        doc.text(t, x, subY, { align });
      };
      if (c === 1) subLine(m.sub1, m.sub1Color);
      if (c === 2) subLine(m.sub2, m.sub2Color);
      if (c === 5) subLine(m.sub6, MUTED, "right");
    },
    didDrawPage: decorate,
  });

  /* ══════════ MONTH-WISE SUMMARY (yearly ledger only) ══════════ */
  if (isYearly) {
    const months = getFinancialYearMonths(year).map((monthOfYear) => ({
      ...monthOfYear,
      n: 0,
      taxable: 0,
      tax: 0,
      total: 0,
      paid: 0,
      balance: 0,
    }));
    invoices.forEach((inv, i) => {
      if (!active[i] || !inv.invoiceDate) return;
      const invoiceMonth = new Date(inv.invoiceDate).getMonth();
      const row = months.find(({ month: rowMonth }) => rowMonth === invoiceMonth);
      const f = figs[i];
      row.n += 1;
      row.taxable += f.taxable;
      row.tax += f.tax;
      row.total += f.total;
      row.paid += f.paid;
      row.balance += f.balance;
    });
    let my = doc.lastAutoTable.finalY + 8;
    if (my + 108 > PH - BOTTOM) {
      doc.addPage();
      decorate();
      my = TOP_NEXT;
    }
    doc
      .setFont("helvetica", "bold")
      .setFontSize(9)
      .setTextColor(...ORA);
    doc.text("MONTH-WISE SUMMARY", M, my);
    doc.setDrawColor(...ORA).setLineWidth(0.3);
    doc.line(M + doc.getTextWidth("MONTH-WISE SUMMARY") + 3, my - 1.2, PW - M, my - 1.2);
    autoTable(doc, {
      startY: my + 3,
      theme: "plain",
      styles: GRID,
      margin: { left: M, right: M, top: TOP_NEXT, bottom: BOTTOM },
      head: [
        [
          "Month",
          "Invoices",
          "Net Value (before GST)",
          "GST",
          "Gross Value (after GST)",
          "Received",
          "Balance",
        ],
      ],
      body: months.map((r) => [
        r.label,
        r.n || "-",
        ...[r.taxable, r.tax, r.total, r.paid, r.balance].map((x) => (r.n ? num(x) : "-")),
      ]),
      foot: [
        [
          "Total",
          activeInv.length,
          num(T.taxable),
          num(T.tax),
          num(T.total),
          num(T.paid),
          num(T.balance),
        ],
      ],
      showFoot: "lastPage",
      headStyles: {
        fillColor: [252, 236, 222],
        textColor: [120, 60, 20],
        fontSize: 7.8,
        fontStyle: "bold",
        cellPadding: 2.1,
      },
      bodyStyles: { fontSize: 8, textColor: TEXT, cellPadding: 2.1 },
      footStyles: {
        fillColor: [245, 240, 235],
        textColor: [0, 0, 0],
        fontSize: 8,
        fontStyle: "bold",
        cellPadding: 2.1,
      },
      columnStyles: {
        0: { fontStyle: "bold", cellWidth: 41 },
        1: { halign: "center", cellWidth: 23 },
        2: { halign: "right", cellWidth: 41 },
        3: { halign: "right", cellWidth: 41 },
        4: { halign: "right", cellWidth: 41 },
        5: { halign: "right", cellWidth: 41 },
        6: { halign: "right", cellWidth: 41 },
      },
      didParseCell: (d) => {
        const c = d.column.index;
        padEdges(d);
        if (d.section !== "body")
          d.cell.styles.halign = c >= 2 ? "right" : c === 1 ? "center" : "left";
        if (d.section === "body" && months[d.row.index].n === 0) d.cell.styles.textColor = MUTED;
      },
      didDrawPage: decorate,
    });
  }

  /* ══════════ GST SUMMARY ══════════ */
  const rateMap = {},
    hsnMap = {};
  const reg = { n: 0, taxable: 0, tax: 0, total: 0 },
    unreg = { n: 0, taxable: 0, tax: 0, total: 0 };
  invoices.forEach((inv, i) => {
    if (!active[i]) return;
    const f = figs[i];
    const bucket = f.gstin ? reg : unreg;
    bucket.n += 1;
    bucket.taxable += f.taxable;
    bucket.tax += f.tax;
    bucket.total += f.total;
    (inv.items || []).forEach((it) => {
      const type = taxType(it.gstType);
      const rate = Number(it.gstPercent) || 0;
      const taxable = Number(it.totalNet) || 0;
      const tax = Number(it.gstAmount) || 0;
      const k = `${type}|${rate}`;
      const row = (rateMap[k] = rateMap[k] || {
        type,
        rate,
        taxable: 0,
        igst: 0,
        cgst: 0,
        sgst: 0,
      });
      row.taxable += taxable;
      if (type === "IGST") row.igst += tax;
      else {
        row.cgst += tax / 2;
        row.sgst += tax / 2;
      }
      const h = String(it.hsnCode || "-");
      const hr = (hsnMap[h] = hsnMap[h] || {
        qty: 0,
        taxable: 0,
        tax: 0,
        total: 0,
        rates: new Set(),
      });
      hr.qty += Number(it.qty) || 0;
      hr.taxable += taxable;
      hr.tax += tax;
      hr.total += Number(it.totalAmount) || taxable + tax;
      hr.rates.add(rate);
    });
  });
  const rateRows = Object.values(rateMap).sort(
    (a, b) => a.type.localeCompare(b.type) || a.rate - b.rate
  );
  const hsnRows = Object.entries(hsnMap).sort(([a], [b]) => a.localeCompare(b));

  let y = doc.lastAutoTable.finalY + 8;
  // keep the whole section on one page when it can fit there
  const need = 20 + 7.2 * (Math.max(rateRows.length + 2, 4) + hsnRows.length + 2);
  if (y + need > PH - BOTTOM) {
    doc.addPage();
    decorate();
    y = TOP_NEXT;
  }

  const sectionTitle = (text, yy) => {
    doc
      .setFont("helvetica", "bold")
      .setFontSize(9)
      .setTextColor(...ORA);
    doc.text(text, M, yy);
    doc.setDrawColor(...ORA).setLineWidth(0.3);
    doc.line(M + doc.getTextWidth(text) + 3, yy - 1.2, PW - M, yy - 1.2);
  };
  sectionTitle("GST SUMMARY", y);
  y += 3;

  const small = {
    theme: "plain",
    styles: GRID,
    headStyles: {
      fillColor: [252, 236, 222],
      textColor: [120, 60, 20],
      fontSize: 7.2,
      fontStyle: "bold",
      cellPadding: { top: 2, bottom: 2, left: 1.7, right: 1.7 },
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: TEXT,
      cellPadding: { top: 2, bottom: 2, left: 1.7, right: 1.7 },
    },
    footStyles: {
      fillColor: [245, 240, 235],
      textColor: [0, 0, 0],
      fontSize: 7.5,
      fontStyle: "bold",
      cellPadding: { top: 2, bottom: 2, left: 1.7, right: 1.7 },
    },
    didDrawPage: decorate,
  };
  const rightCols = (from, n) =>
    Object.fromEntries(Array.from({ length: n }, (_, i) => [from + i, { halign: "right" }]));

  // 1) Rate-wise
  const startPage = doc.internal.getCurrentPageInfo().pageNumber;
  const leftW = 151;
  autoTable(doc, {
    ...small,
    startY: y,
    margin: { left: M, right: PW - M - leftW, top: TOP_NEXT, bottom: BOTTOM },
    tableWidth: leftW,
    head: [["Tax Type", "Rate", "Net Value\n(before GST)", "IGST", "CGST", "SGST", "Total GST"]],
    body: rateRows.map((r) => [
      r.type,
      `${r.rate}%`,
      num(r.taxable),
      num(r.igst),
      num(r.cgst),
      num(r.sgst),
      num(r.igst + r.cgst + r.sgst),
    ]),
    foot: [
      [
        "Total",
        "",
        num(sum(rateRows, (r) => r.taxable)),
        num(sum(rateRows, (r) => r.igst)),
        num(sum(rateRows, (r) => r.cgst)),
        num(sum(rateRows, (r) => r.sgst)),
        num(sum(rateRows, (r) => r.igst + r.cgst + r.sgst)),
      ],
    ],
    showFoot: "lastPage",
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 24 },
      1: { halign: "center", cellWidth: 13 },
      ...rightCols(2, 5),
    },
    didParseCell: (d) => {
      padEdges(d);
      if (d.section !== "body" && d.column.index >= 2) d.cell.styles.halign = "right";
      if (d.section === "head" && d.column.index === 1) d.cell.styles.halign = "center";
    },
  });
  const yLeft = doc.lastAutoTable.finalY;
  const pageLeft = doc.internal.getCurrentPageInfo().pageNumber;
  doc.setPage(startPage); // right-hand table starts on the same page as the left one

  // 2) Registered (B2B) vs unregistered (B2C)
  const rightX = M + leftW + 6;
  autoTable(doc, {
    ...small,
    startY: y,
    pageBreak: "avoid",
    margin: { left: rightX, right: M, top: TOP_NEXT, bottom: BOTTOM },
    head: [["Customer Type", "Inv.", "Net Value\n(before GST)", "GST", "Gross Value\n(after GST)"]],
    body: [
      ["Registered (GSTIN) - B2B", reg.n, num(reg.taxable), num(reg.tax), num(reg.total)],
      ["Unregistered - B2C", unreg.n, num(unreg.taxable), num(unreg.tax), num(unreg.total)],
    ],
    foot: [
      [
        "Total",
        reg.n + unreg.n,
        num(reg.taxable + unreg.taxable),
        num(reg.tax + unreg.tax),
        num(reg.total + unreg.total),
      ],
    ],
    // wide enough for amounts up to 9,99,99,999.99 on one line
    columnStyles: {
      0: { cellWidth: 40 },
      1: { cellWidth: 9.5, halign: "center" },
      2: { cellWidth: 21.5, halign: "right" },
      3: { cellWidth: 18, halign: "right" },
      4: { cellWidth: 23, halign: "right" },
    },
    didParseCell: (d) => {
      padEdges(d);
      if (d.section !== "body" && d.column.index >= 2) d.cell.styles.halign = "right";
      if (d.column.index === 1) d.cell.styles.halign = "center";
    },
  });
  const yRight = doc.lastAutoTable.finalY;
  const pageRight = doc.internal.getCurrentPageInfo().pageNumber;
  doc.setPage(Math.max(pageLeft, pageRight));
  y = (pageLeft >= pageRight ? yLeft : yRight) + 9;

  // 3) HSN-wise
  if (y + 24 > PH - BOTTOM) {
    doc.addPage();
    decorate();
    y = TOP_NEXT;
  }
  doc.setFont("helvetica", "bold").setFontSize(7.5).setTextColor(90, 90, 90);
  doc.text("HSN-wise Summary", M, y);
  autoTable(doc, {
    ...small,
    startY: y + 2,
    tableWidth: leftW, // same width as the table above it
    margin: { left: M, right: PW - M - leftW, top: TOP_NEXT, bottom: BOTTOM },
    head: [
      [
        "HSN Code",
        "GST Rate",
        "Total Qty",
        "Net Value\n(before GST)",
        "GST Amount",
        "Gross Value\n(after GST)",
      ],
    ],
    body: hsnRows.map(([h, r]) => [
      h === "-" ? "Not entered" : h,
      [...r.rates]
        .sort((a, b) => a - b)
        .map((x) => `${x}%`)
        .join(", "),
      r.qty,
      num(r.taxable),
      num(r.tax),
      num(r.total),
    ]),
    foot: [
      [
        "Total",
        "",
        sum(hsnRows, ([, r]) => r.qty),
        num(sum(hsnRows, ([, r]) => r.taxable)),
        num(sum(hsnRows, ([, r]) => r.tax)),
        num(sum(hsnRows, ([, r]) => r.total)),
      ],
    ],
    showFoot: "lastPage",
    columnStyles: {
      0: { fontStyle: "bold" },
      1: { halign: "center" },
      2: { halign: "center" },
      ...rightCols(3, 3),
    },
    didParseCell: (d) => {
      padEdges(d);
      const c = d.column.index;
      if (d.section !== "body")
        d.cell.styles.halign = c >= 3 ? "right" : c >= 1 ? "center" : "left";
    },
  });

  /* ── Authorised Signatory (last page; new page if no room) ── */
  const sigY = PH - 37;
  const lastPage = doc.internal.getCurrentPageInfo().pageNumber;
  // the HSN table is on the left, so only the right-hand table can be in the way
  if (pageRight === lastPage && yRight + 12 > sigY) {
    doc.addPage();
    decorate();
  }
  doc.setDrawColor(...ORA).setLineWidth(0.3);
  doc.line(PW - M - 58, sigY, PW - M, sigY);
  doc.setFont("helvetica", "normal").setFontSize(7.3).setTextColor(85, 85, 85);
  doc.text("Authorised Signatory", PW - M - 29, sigY + 4.5, { align: "center" });
  doc.setFont("helvetica", "bold").setFontSize(7.8).setTextColor(0);
  doc.text("DIGIDENT INDIA PRIVATE LIMITED.", PW - M - 29, sigY + 9.5, { align: "center" });

  /* ── Page numbers ── */
  const pages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc
      .setFont("helvetica", "normal")
      .setFontSize(7.5)
      .setTextColor(...WHT);
    doc.text(`${periodLabel}  |  Page ${p} of ${pages}`, PW - M, 8.5, { align: "right" });
  }

  doc.save(
    isYearly
      ? `Digident_${getFinancialYearLabel(year)}_Yearly_Ledger.pdf`
      : `Digident_${MONTH_NAMES[month - 1]}_${year}_Ledger.pdf`
  );
};
