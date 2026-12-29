/**
 * One product line in the quotation / proforma form.
 *
 * Used by: components/salesdocument/SalesDocumentForm.jsx
 */

import { Trash2 } from "lucide-react";
import { GST_RATES, GST_TYPES } from "../../constants/SalesDocuments.js";
import { calculateTotals, formatMoney } from "../../utils/SalesDocumentHelpers.js";
import { FieldLabel } from "../creditnote/CreditNoteUi.jsx";

const FIELDS = [
  { key: "description", label: "Product *", className: "so-item-name" },
  { key: "hsnCode", label: "HSN" },
  { key: "qty", label: "Qty *", type: "number", min: "1" },
  { key: "price", label: "Price incl. GST *", type: "number", min: "0" },
  { key: "discountPercent", label: "Disc. %", type: "number", min: "0", max: "100" },
];

export function SalesDocumentItem({ item, canRemove, onChange, onRemove }) {
  const { total } = calculateTotals({ items: [item], freightCost: 0 });
  return (
    <div className="so-item">
      {FIELDS.map(({ key, label, className, ...inputProps }) => (
        <label key={key} className={className}>
          <FieldLabel>{label}</FieldLabel>
          <input
            className="input"
            value={item[key]}
            onChange={(event) => onChange({ [key]: event.target.value })}
            {...inputProps}
          />
        </label>
      ))}
      <label>
        <FieldLabel>GST type</FieldLabel>
        <select
          className="input"
          value={item.gstType}
          onChange={(event) => onChange({ gstType: event.target.value })}
        >
          {GST_TYPES.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <FieldLabel>GST %</FieldLabel>
        <select
          className="input"
          value={item.gstPercent}
          onChange={(event) => onChange({ gstPercent: Number(event.target.value) })}
        >
          {GST_RATES.map((rate) => (
            <option key={rate} value={rate}>
              {rate}%
            </option>
          ))}
        </select>
      </label>
      <div className="so-item-total">
        <FieldLabel>Amount</FieldLabel>
        <b>{formatMoney(total)}</b>
      </div>
      {canRemove && (
        <button type="button" className="inq-chip red icon" title="Remove item" onClick={onRemove}>
          <Trash2 size={13} />
        </button>
      )}
    </div>
  );
}
