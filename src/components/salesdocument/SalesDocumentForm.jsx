/**
 * Create / edit form of a quotation or proforma invoice (pop-up).
 *
 * The client is optional here; only the tax invoice needs one. Prices include GST, like on the
 * tax invoice form.
 *
 * Used by: pages/SalesDocumentsPage.jsx
 * API: salesDocumentService.create, salesDocumentService.update
 */

import { useState } from "react";
import { FileText, Loader2, Plus } from "lucide-react";
import { salesDocumentService } from "../../backend/ApiService.js";
import { DOCUMENT_TYPES } from "../../constants/SalesDocuments.js";
import {
  applyClient,
  blankItem,
  calculateTotals,
  clientFromDocument,
  formatMoney,
  toFormValues,
  toPayload,
  validateDocument,
} from "../../utils/SalesDocumentHelpers.js";
import { CnModal, FieldLabel, GhostBtn, PrimaryBtn, Section } from "../creditnote/CreditNoteUi.jsx";
import ClientPicker from "../invoice/ClientPicker.jsx";
import { SalesDocumentItem } from "./SalesDocumentItem.jsx";

const BILL_TO_FIELDS = [
  { key: "companyName", label: "Company / Clinic *" },
  { key: "contactPerson", label: "Contact person" },
  { key: "contactNumber", label: "Mobile" },
  { key: "gstin", label: "GSTIN" },
];
const TERM_FIELDS = [
  { key: "paymentTerms", label: "Payment terms" },
  { key: "termsOfDelivery", label: "Delivery terms" },
];

const Field = ({ label, ...inputProps }) => (
  <label>
    <FieldLabel>{label}</FieldLabel>
    <input className="input" {...inputProps} />
  </label>
);

export default function SalesDocumentForm({ type, document, onClose, onSaved }) {
  const [values, setValues] = useState(() => toFormValues(document));
  const [client, setClient] = useState(() => clientFromDocument(document));
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const totals = calculateTotals(values);
  const name = DOCUMENT_TYPES[type].single;

  const setField = (key, value) => setValues((previous) => ({ ...previous, [key]: value }));
  const setBillTo = (key, value) =>
    setValues((previous) => ({ ...previous, billTo: { ...previous.billTo, [key]: value } }));
  const setItem = (index, changes) =>
    setValues((previous) => ({
      ...previous,
      items: previous.items.map((item, position) =>
        position === index ? { ...item, ...changes } : item
      ),
    }));
  const removeItem = (index) =>
    setField(
      "items",
      values.items.filter((_, position) => position !== index)
    );
  const handleClient = (nextClient) => {
    setClient(nextClient);
    setValues((previous) => applyClient(previous, nextClient));
  };

  const handleSave = async () => {
    const problem = validateDocument(values);
    setError(problem);
    if (problem) return;
    setIsSaving(true);
    try {
      const payload = toPayload(type, values);
      const response = document
        ? await salesDocumentService.update(document.documentId, payload)
        : await salesDocumentService.create(payload);
      onSaved(response.data);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <CnModal
      title={document ? `Edit ${document.number}` : `New ${name}`}
      subtitle="Prices include GST"
      icon={FileText}
      width={820}
      onClose={isSaving ? undefined : onClose}
      footer={
        <>
          <div className="so-form-total">
            Total <b>{formatMoney(totals.total)}</b>
          </div>
          <GhostBtn onClick={onClose} disabled={isSaving}>
            Close
          </GhostBtn>
          <PrimaryBtn onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 size={14} className="cn-spin" />}
            {isSaving ? "Saving..." : `Save ${name}`}
          </PrimaryBtn>
        </>
      }
    >
      <Section title="Client (needed later for the tax invoice)">
        <ClientPicker
          value={client}
          onChange={handleClient}
          hint="Not a client yet? Leave this empty and type the details below."
        />
      </Section>

      <Section title="Customer and dates">
        <div className="so-grid">
          {BILL_TO_FIELDS.map(({ key, label }) => (
            <Field
              key={key}
              label={label}
              value={values.billTo[key]}
              onChange={(event) => setBillTo(key, event.target.value)}
            />
          ))}
          <Field
            label="Date *"
            type="date"
            value={values.documentDate}
            onChange={(event) => setField("documentDate", event.target.value)}
          />
          <Field
            label="Valid until"
            type="date"
            value={values.validUntil}
            onChange={(event) => setField("validUntil", event.target.value)}
          />
          <label className="so-wide">
            <FieldLabel>Address</FieldLabel>
            <textarea
              className="input"
              rows={2}
              value={values.billTo.address}
              onChange={(event) => setBillTo("address", event.target.value)}
            />
          </label>
        </div>
      </Section>

      <Section
        title="Items"
        right={
          <button
            type="button"
            className="inq-chip orange"
            onClick={() => setField("items", [...values.items, blankItem()])}
          >
            <Plus size={12} /> Add item
          </button>
        }
      >
        {values.items.map((item, index) => (
          <SalesDocumentItem
            key={index}
            item={item}
            canRemove={values.items.length > 1}
            onChange={(changes) => setItem(index, changes)}
            onRemove={() => removeItem(index)}
          />
        ))}
        <div className="so-totals">
          <span>Net {formatMoney(totals.net)}</span>
          <span>GST {formatMoney(totals.gst)}</span>
          {totals.discount > 0 && <span>Discount {formatMoney(totals.discount)}</span>}
        </div>
      </Section>

      <Section title="Terms">
        <div className="so-grid">
          {TERM_FIELDS.map(({ key, label }) => (
            <Field
              key={key}
              label={label}
              value={values[key]}
              onChange={(event) => setField(key, event.target.value)}
            />
          ))}
          <Field
            label="Freight (₹)"
            type="number"
            min="0"
            value={values.freightCost}
            onChange={(event) => setField("freightCost", event.target.value)}
          />
          <label className="so-wide">
            <FieldLabel>Notes (printed on the PDF)</FieldLabel>
            <textarea
              className="input"
              rows={2}
              value={values.notes}
              onChange={(event) => setField("notes", event.target.value)}
            />
          </label>
        </div>
      </Section>
      {error && (
        <div className="so-error" role="alert">
          {error}
        </div>
      )}
    </CnModal>
  );
}
