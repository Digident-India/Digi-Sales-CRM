/**
 * Texts and defaults of the two offer documents: quotation and proforma invoice.
 *
 * Used by: pages/SalesDocumentsPage.jsx, components/salesdocument/*, utils/SalesDocumentPdf.js,
 * utils/SalesDocumentHelpers.js
 */

export const DOCUMENT_TYPES = {
  quotation: {
    title: "Quotations",
    single: "Quotation",
    pdfTitle: "QUOTATION",
    intro: "Step 1 of 3 · Send a price offer, then turn it into a proforma invoice",
    convertLabel: "Make Proforma",
    convertText: "A proforma invoice with the same customer, items and prices will be created.",
    nextPage: "proformas",
    nextName: "Proforma invoice",
  },
  proforma: {
    title: "Proforma Invoices",
    single: "Proforma Invoice",
    pdfTitle: "PROFORMA INVOICE",
    intro: "Step 2 of 3 · Ask for confirmation or advance payment, then create the tax invoice",
    convertLabel: "Create Invoice",
    convertText: "A real tax invoice will be created. It counts in GST, ledger and targets.",
    nextPage: "invoices",
    nextName: "Tax invoice",
  },
};

export const DOCUMENT_STATUS = {
  open: { label: "Open", tone: "orange" },
  expired: { label: "Expired", tone: "red" },
  converted: { label: "Converted", tone: "green" },
  cancelled: { label: "Cancelled", tone: "" },
};

export const STATUS_FILTERS = [
  { key: "", label: "All" },
  { key: "open", label: "Open" },
  { key: "converted", label: "Converted" },
  { key: "cancelled", label: "Cancelled" },
];

export const GST_TYPES = [
  { value: "IGST", label: "IGST" },
  { value: "CGST", label: "CGST + SGST" },
];
export const GST_RATES = [0, 5, 12, 18, 28];
export const DEFAULT_HSN = "90212900";
export const DEFAULT_GST_PERCENT = 5;
export const VALID_FOR_DAYS = 15;
export const DOCUMENTS_PER_PAGE = 20;
