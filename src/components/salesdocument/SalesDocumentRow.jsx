/**
 * One quotation / proforma in the list, with PDF, edit, convert and cancel.
 *
 * Used by: pages/SalesDocumentsPage.jsx
 */

import { ArrowRight, Download, Pencil, XCircle } from "lucide-react";
import { DOCUMENT_STATUS, DOCUMENT_TYPES } from "../../constants/SalesDocuments.js";
import { formatDay, formatMoney, statusOf } from "../../utils/SalesDocumentHelpers.js";

export function SalesDocumentRow({ document, isBusy, onPdf, onEdit, onConvert, onCancel }) {
  const status = DOCUMENT_STATUS[statusOf(document)];
  const isOpen = document.status === "open";
  const { billTo, convertedTo, createdFrom } = document;
  return (
    <div className="so-row">
      <div className="so-row-main">
        <div className="so-row-title">
          {document.number}
          <span className={`fu-badge ${status.tone}`}>{status.label}</span>
        </div>
        <div className="so-row-name">{billTo.companyName}</div>
        <div className="so-row-meta">
          {[
            formatDay(document.documentDate),
            document.validUntil && `valid until ${formatDay(document.validUntil)}`,
            document.createdByName,
            createdFrom && `from ${createdFrom.number}`,
            convertedTo && `→ ${convertedTo.number}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </div>
      </div>
      <div className="so-row-amount">{formatMoney(document.summary.totalPayAmount)}</div>
      <div className="so-row-actions">
        <button className="inq-chip" disabled={isBusy} onClick={onPdf}>
          <Download size={13} /> PDF
        </button>
        {isOpen && (
          <>
            <button className="inq-chip" disabled={isBusy} onClick={onEdit}>
              <Pencil size={13} /> Edit
            </button>
            <button className="inq-chip solid" disabled={isBusy} onClick={onConvert}>
              {DOCUMENT_TYPES[document.type].convertLabel} <ArrowRight size={13} />
            </button>
            <button
              className="inq-chip red icon"
              title="Cancel this document"
              disabled={isBusy}
              onClick={onCancel}
            >
              <XCircle size={13} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
