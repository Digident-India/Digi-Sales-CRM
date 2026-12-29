/**
 * Form values, totals and texts for quotations and proforma invoices.
 *
 * Used by: pages/SalesDocumentsPage.jsx, components/salesdocument/*, utils/SalesDocumentPdf.js
 */

import { billToFromClient } from "./InvoiceFormHelpers.js";
import { dayKey } from "./FollowupPriority.js";
import {
  DEFAULT_GST_PERCENT,
  DEFAULT_HSN,
  GST_TYPES,
  VALID_FOR_DAYS,
} from "../constants/SalesDocuments.js";

const DAY_MS = 86400000;
const round2 = (amount) => Math.round((Number(amount) || 0) * 100) / 100;

/** 1234.5 -> "₹1,234.50" */
export const formatMoney = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** "24 Dec 2026", or "—" when empty. */
export const formatDay = (date) =>
  date
    ? new Date(date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

export const gstText = (item) => {
  const type = GST_TYPES.find((entry) => entry.value === item.gstType)?.label || item.gstType;
  return `${type} ${item.gstPercent}%`;
};

export const blankItem = () => ({
  description: "",
  hsnCode: DEFAULT_HSN,
  qty: "1",
  price: "",
  discountPercent: "0",
  gstType: "IGST",
  gstPercent: DEFAULT_GST_PERCENT,
});

/** Start values of the form: an existing document, or an empty one valid for 15 days. */
export const toFormValues = (document) => ({
  leadId: document?.leadId || null,
  documentDate: dayKey(document?.documentDate || new Date()),
  validUntil: document
    ? document.validUntil
      ? dayKey(document.validUntil)
      : ""
    : dayKey(Date.now() + VALID_FOR_DAYS * DAY_MS),
  paymentTerms: document?.paymentTerms ?? "100% advance",
  termsOfDelivery: document?.termsOfDelivery || "",
  notes: document?.notes || "",
  freightCost: String(document?.summary?.freightCost || ""),
  billTo: {
    companyName: "",
    contactPerson: "",
    contactNumber: "",
    gstin: "",
    address: "",
    ...document?.billTo,
  },
  items: document
    ? document.items.map((item) => ({
        articleNo: item.articleNo,
        description: item.description,
        hsnCode: item.hsnCode,
        qty: String(item.qty),
        price: String(item.price),
        discountPercent: String(item.discountPercent),
        gstType: item.gstType,
        gstPercent: item.gstPercent,
      }))
    : [blankItem()],
});

/** Client shown in the picker when an existing document is edited. */
export const clientFromDocument = (document) =>
  document?.leadId
    ? {
        _id: document.leadId,
        clientId: document.clientId || "",
        doctorName: document.billTo.contactPerson,
        clinicName: document.billTo.companyName,
        contact: document.billTo.contactNumber,
      }
    : null;

export const applyClient = (values, client) => ({
  ...values,
  leadId: client?._id || null,
  billTo: client ? billToFromClient(client, values.billTo) : values.billTo,
});

/**
 * Totals shown while typing; same GST-inclusive calculation as the server.
 * Example: 2 x 1,050 with 5% GST -> net 2,000, GST 100, total 2,100.
 */
export const calculateTotals = ({ items, freightCost }) => {
  const totals = items.reduce(
    (sum, item) => {
      const gross = (Number(item.qty) || 0) * (Number(item.price) || 0);
      const discount = round2((gross * (Number(item.discountPercent) || 0)) / 100);
      const total = round2(gross - discount);
      const net = round2(total / (1 + (Number(item.gstPercent) || 0) / 100));
      return {
        discount: sum.discount + discount,
        net: sum.net + net,
        gst: sum.gst + round2(total - net),
      };
    },
    { discount: 0, net: 0, gst: 0 }
  );
  const freight = Number(freightCost) || 0;
  return {
    discount: round2(totals.discount),
    net: round2(totals.net),
    gst: round2(totals.gst),
    freight,
    total: round2(totals.net + totals.gst + freight),
  };
};

/** First problem in the form as a message, or "" when it can be saved. */
export const validateDocument = (values) => {
  if (!values.billTo.companyName.trim()) return "Enter the company / clinic name";
  if (!values.documentDate) return "Select the date";
  if (values.validUntil && values.validUntil < values.documentDate)
    return "Valid until cannot be before the date";
  const badItem = values.items.findIndex(
    (item) =>
      !item.description.trim() ||
      !Number.isInteger(Number(item.qty)) ||
      Number(item.qty) < 1 ||
      !(Number(item.price) > 0) ||
      Number(item.discountPercent) > 100
  );
  if (badItem >= 0)
    return `Item ${badItem + 1}: enter a product, a whole quantity and a price (discount up to 100%)`;
  return "";
};

export const toPayload = (type, { freightCost, ...values }) => ({
  ...values,
  type,
  validUntil: values.validUntil || null,
  items: values.items.map((item) => ({
    ...item,
    qty: Number(item.qty),
    price: Number(item.price),
    discountPercent: Number(item.discountPercent) || 0,
  })),
  summary: { freightCost: Number(freightCost) || 0 },
});

/** "open" becomes "expired" once the day in Valid until has passed. */
export const statusOf = (document) =>
  document.status === "open" &&
  document.validUntil &&
  dayKey(document.validUntil) < dayKey(new Date())
    ? "expired"
    : document.status;
