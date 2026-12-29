/**
 * Builds and downloads the quotation / proforma invoice PDF (A4), in the style of the invoice PDF.
 *
 * The built-in PDF fonts have no rupee sign, so amounts print as "INR".
 *
 * Used by: pages/SalesDocumentsPage.jsx
 */

import logoMain from "../assets/home/DigidentLogo.png";
import logoWatermark from "../assets/home/DigidentLogoWatermark.png";
import bankQR from "../assets/home/BankQr.png";
import { BANK, COMPANY } from "../constants/Company.js";
import { DOCUMENT_TYPES } from "../constants/SalesDocuments.js";
import { formatDay, gstText } from "./SalesDocumentHelpers.js";

const ORANGE = [230, 135, 54];
const BLACK = [0, 0, 0];
const WHITE = [255, 255, 255];
const LIGHT = [245, 240, 235];
const LEFT = 14;
const RIGHT_COLUMN = 112;
const TOP_NEXT_PAGE = 44;
const FOOTER_SPACE = 36;
const LINE = 5;

const number = (amount) =>
  Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const addImage = (doc, ...args) => {
  try {
    doc.addImage(...args);
  } catch {
    // Images are decorative: the document is still valid without them.
  }
};

const drawPageFrame = (doc, record) => {
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  doc.saveGraphicsState();
  doc.setGState(new doc.GState({ opacity: 0.03 }));
  addImage(doc, logoWatermark, "PNG", 20, 60, 170, 140, "watermark", "FAST");
  doc.restoreGraphicsState();
  doc.setFillColor(...ORANGE);
  doc.rect(0, 4, 45, 4, "F");
  doc.rect(0, 10, 34, 4, "F");
  doc.setFillColor(...BLACK);
  doc.rect(108, 0, width - 108, 14, "F");
  doc.triangle(108, 0, 108, 14, 93, 0, "F");
  doc.setFont("helvetica", "bold").setFontSize(26).setTextColor(0);
  doc.text(DOCUMENT_TYPES[record.type].pdfTitle, LEFT, 32);
  addImage(doc, logoMain, "PNG", 148, 16, 47, 18, "logo", "FAST");

  doc.rect(0, height - 13, 100, 13, "F");
  doc.triangle(100, height - 13, 100, height, 116, height, "F");
  doc.setFillColor(...ORANGE);
  doc.rect(158, height - 7, width - 158, 7, "F");
  doc.triangle(158, height - 7, 158, height, 143, height, "F");
  doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(0);
  doc.text("DIGIDENT INDIA PRIVATE LIMITED.", LEFT, height - 26);
  doc.setFont("helvetica", "normal").setFontSize(8.5);
  doc.text(doc.splitTextToSize(record.seller?.address || "", 180), LEFT, height - 21.5);
  doc.setFontSize(9).setTextColor(...WHITE);
  doc.text(
    `Email: ${record.seller?.email || ""}  |  Contact: ${record.seller?.contactNumber || ""}`,
    LEFT,
    height - 5
  );
};

const drawBlock = (doc, title, lines, left, top, width) => {
  doc
    .setFont("helvetica", "bold")
    .setFontSize(9)
    .setTextColor(...ORANGE);
  doc.text(title, left, top);
  let line = top + LINE;
  lines
    .filter(({ text }) => text)
    .forEach(({ text, isBold }) => {
      doc.setFont("helvetica", isBold ? "bold" : "normal").setFontSize(9.5);
      doc.setTextColor(30, 30, 30);
      const wrapped = doc.splitTextToSize(text, width);
      doc.text(wrapped, left, line);
      line += wrapped.length * LINE;
    });
  return line;
};

const drawIntro = (doc, record) => {
  const { billTo, seller } = record;
  const details = drawBlock(
    doc,
    "DETAILS",
    [
      { text: `No. : ${record.number}`, isBold: true },
      { text: `Date : ${formatDay(record.documentDate)}` },
      { text: record.validUntil && `Valid until : ${formatDay(record.validUntil)}`, isBold: true },
      { text: record.createdFrom && `Quotation : ${record.createdFrom.number}` },
      { text: `Our GSTIN : ${seller?.gstin || ""}` },
      { text: record.createdByName && `Contact person : ${record.createdByName}` },
    ],
    LEFT,
    46,
    90
  );
  const customer = drawBlock(
    doc,
    record.type === "quotation" ? "QUOTATION FOR" : "BILL TO",
    [
      { text: billTo.companyName, isBold: true },
      { text: billTo.contactPerson !== billTo.companyName && billTo.contactPerson },
      { text: billTo.contactNumber },
      { text: billTo.address },
      { text: billTo.gstin && `GSTIN : ${billTo.gstin}`, isBold: true },
      { text: record.clientId && `Client ID : ${record.clientId}` },
    ],
    RIGHT_COLUMN,
    46,
    84
  );
  return Math.max(details, customer) + 3;
};

const drawItems = (doc, autoTable, record, startY, frame) =>
  autoTable(doc, {
    startY,
    margin: { left: LEFT, right: LEFT, top: TOP_NEXT_PAGE, bottom: FOOTER_SPACE },
    head: [["#", "Description", "HSN", "Qty", "Price\n(incl. GST)", "Disc.", "GST", "Amount"]],
    body: record.items.map((item, index) => [
      index + 1,
      item.description,
      item.hsnCode,
      item.qty,
      number(item.price),
      item.discountPercent ? `${item.discountPercent}%` : "-",
      gstText(item),
      number(item.totalAmount),
    ]),
    theme: "plain",
    rowPageBreak: "avoid",
    headStyles: { fillColor: ORANGE, textColor: WHITE, fontSize: 8.5, valign: "middle" },
    bodyStyles: {
      fontSize: 8.5,
      cellPadding: 2.6,
      lineColor: [225, 225, 225],
      lineWidth: { bottom: 0.2 },
    },
    columnStyles: {
      0: { cellWidth: 11 },
      2: { cellWidth: 20 },
      3: { cellWidth: 11, halign: "right" },
      4: { cellWidth: 24, halign: "right" },
      5: { cellWidth: 14, halign: "right" },
      6: { cellWidth: 31, halign: "center" },
      7: { cellWidth: 26, halign: "right", fontStyle: "bold" },
    },
    didParseCell: ({ section, column, cell }) => {
      if (section === "head" && [3, 4, 5, 7].includes(column.index)) cell.styles.halign = "right";
      if (section === "head" && column.index === 6) cell.styles.halign = "center";
    },
    didDrawPage: frame,
  });

const drawTotals = (doc, autoTable, { summary }, frame) =>
  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 4,
    margin: { left: RIGHT_COLUMN, right: LEFT, top: TOP_NEXT_PAGE, bottom: FOOTER_SPACE },
    pageBreak: "avoid",
    body: [
      ...(summary.totalDiscount > 0 ? [["Discount given", number(summary.totalDiscount)]] : []),
      ["Net value (before GST)", number(summary.totalNet)],
      ["GST", number(summary.totalTax)],
      ...(summary.freightCost > 0 ? [["Freight", number(summary.freightCost)]] : []),
      ["Total (INR)", number(summary.totalPayAmount)],
    ],
    theme: "plain",
    bodyStyles: { fontSize: 9.5, cellPadding: 2 },
    columnStyles: { 1: { halign: "right" } },
    didParseCell: ({ row, table, cell }) => {
      if (row.index !== table.body.length - 1) return;
      Object.assign(cell.styles, { fontStyle: "bold", fontSize: 11, fillColor: LIGHT });
    },
    didDrawPage: frame,
  });

const drawBank = (doc, record, top) => {
  addImage(doc, bankQR, "PNG", LEFT, top, 28, 28, "qr", "FAST");
  const bank = record.bankDetails;
  return Math.max(
    drawBlock(
      doc,
      "BANK DETAILS",
      [
        { text: `Account No : ${bank.accountNo || "-"}` },
        { text: `Account Type : ${bank.accountType || "-"}` },
        { text: `IFSC Code : ${bank.ifscCode || "-"}` },
        { text: `Holder Name : ${bank.holderName || "-"}` },
      ],
      LEFT + 34,
      top + 4,
      110
    ),
    top + 30
  );
};

const getTerms = (record) => [
  { text: record.paymentTerms && `Payment : ${record.paymentTerms}` },
  { text: record.termsOfDelivery && `Delivery : ${record.termsOfDelivery}` },
  { text: record.notes },
  { text: `This is a ${DOCUMENT_TYPES[record.type].single.toLowerCase()}, not a tax invoice.` },
];

/** Never prints blank company or bank lines; a saved bank account is never mixed with the default. */
const withCompanyDetails = (record) => {
  const { seller, bankDetails } = record;
  return {
    ...record,
    seller: {
      address: seller?.address || COMPANY.address,
      gstin: seller?.gstin || COMPANY.gstin,
      email: seller?.email || COMPANY.email,
      contactNumber: seller?.contactNumber || COMPANY.contactNumber,
    },
    bankDetails: bankDetails?.accountNo ? bankDetails : BANK,
  };
};

/**
 * @param {object} savedRecord Document from salesDocumentService.
 * @returns {Promise<object>} The jsPDF document.
 */
export async function buildSalesDocumentPdf(savedRecord) {
  const record = withCompanyDetails(savedRecord);
  const { default: jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const framed = new Set();
  const frame = () => {
    const page = doc.internal.getCurrentPageInfo().pageNumber;
    if (framed.has(page)) return;
    framed.add(page);
    drawPageFrame(doc, record);
  };
  const bottom = doc.internal.pageSize.getHeight() - FOOTER_SPACE;
  /* Moves to a new page when the next block does not fit. */
  const place = (top, needed) => {
    if (top + needed <= bottom) return top;
    doc.addPage();
    frame();
    return TOP_NEXT_PAGE;
  };

  frame();
  drawItems(doc, autoTable, record, drawIntro(doc, record), frame);
  drawTotals(doc, autoTable, record, frame);

  let top = doc.lastAutoTable.finalY + 8;
  top = drawBank(doc, record, place(top, 34)) + 4;
  doc.setFont("helvetica", "normal").setFontSize(9.5);
  const terms = getTerms(record);
  const termLines = terms.reduce(
    (count, { text }) => count + (text ? doc.splitTextToSize(text, 180).length : 0),
    1
  );
  drawBlock(doc, "TERMS", terms, LEFT, place(top, termLines * LINE), 180);

  const pages = doc.internal.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc
      .setFont("helvetica", "normal")
      .setFontSize(8)
      .setTextColor(...WHITE);
    doc.text(`${record.number}  |  Page ${page} of ${pages}`, 196, 8.5, { align: "right" });
  }
  return doc;
}

export async function downloadSalesDocumentPdf(record) {
  const doc = await buildSalesDocumentPdf(record);
  doc.save(`Digident_${record.number}.pdf`);
}
