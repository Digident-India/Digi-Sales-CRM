/**
 * Admin pop-up: choose who made the old invoices that were saved without a creator. Invoices whose
 * name was entered here stay in the list, so a mistake can be corrected.
 *
 * Used by: pages/AgentPerformancePage.jsx
 * API: invoiceService.setOwner
 */

import { useState } from "react";
import { Loader2, UserCheck } from "lucide-react";
import { invoiceService } from "../../backend/ApiService.js";
import { ROLE_LABELS } from "../../constants/UserRoles";
import { fmtDate, inr } from "../../utils/AgentPerformanceHelpers";
import { CnModal, FieldLabel, GhostBtn, PrimaryBtn } from "../creditnote/CreditNoteUi.jsx";

const OwnerRow = ({ invoice, isChecked, onToggle }) => (
  <label className="io-row">
    <input type="checkbox" checked={isChecked} onChange={() => onToggle(invoice._id)} />
    <div className="io-main">
      <div>
        <b>{invoice.invoiceNumber}</b> {invoice.company}
      </div>
      <div className="so-row-meta">
        {[
          fmtDate(invoice.invoiceDate),
          invoice.contactPerson && `contact person on invoice: ${invoice.contactPerson}`,
        ]
          .filter(Boolean)
          .join(" · ")}
        {invoice.ownerName && <span className="io-owner"> · {invoice.ownerName}</span>}
      </div>
    </div>
    <b>{inr(invoice.total)}</b>
  </label>
);

/** data = { invoices, employees } from invoiceService.getOwnerList. */
export default function InvoiceOwnerModal({ data, onClose, onSaved }) {
  const [employeeId, setEmployeeId] = useState("");
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [searchText, setSearchText] = useState("");
  const [isOnlyUnnamed, setIsOnlyUnnamed] = useState(true);
  const [message, setMessage] = useState({ text: "", isError: false });
  const [isSaving, setIsSaving] = useState(false);

  const term = searchText.trim().toLowerCase();
  const visible = data.invoices.filter(
    ({ invoiceNumber, company, contactPerson, ownerName }) =>
      !(isOnlyUnnamed && ownerName) &&
      `${invoiceNumber} ${company} ${contactPerson}`.toLowerCase().includes(term)
  );
  const isAllSelected = visible.length > 0 && visible.every(({ _id }) => selectedIds.has(_id));
  const person = data.employees.find(({ _id }) => _id === employeeId);
  const count = selectedIds.size;

  const toggle = (ids, isSelected) =>
    setSelectedIds((previous) => {
      const next = new Set(previous);
      ids.forEach((id) => (isSelected ? next.add(id) : next.delete(id)));
      return next;
    });
  /* Hidden rows must never stay selected, so changing the list clears the selection. */
  const changeList = (action) => {
    action();
    setSelectedIds(new Set());
  };

  const handleSave = async () => {
    setMessage({ text: "", isError: false });
    setIsSaving(true);
    try {
      const response = await invoiceService.setOwner([...selectedIds], employeeId);
      await onSaved();
      setSelectedIds(new Set());
      setMessage({ text: `${response.data.updated} invoices saved for ${person.name}.` });
    } catch (error) {
      setMessage({ text: error.message, isError: true });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <CnModal
      title="Who made these invoices?"
      subtitle="Old invoices without a name. Tick them, choose the person and save."
      icon={UserCheck}
      width={620}
      onClose={onClose}
      footer={
        <>
          <GhostBtn onClick={onClose} disabled={isSaving}>
            Close
          </GhostBtn>
          <PrimaryBtn onClick={handleSave} disabled={isSaving || !person || !count}>
            {isSaving && <Loader2 size={14} className="cn-spin" />}
            {person && count ? `Save ${count} for ${person.name}` : "Save"}
          </PrimaryBtn>
        </>
      }
    >
      <div className="io-tools">
        <label>
          <FieldLabel>Made by</FieldLabel>
          <select
            className="input"
            value={employeeId}
            onChange={(event) => setEmployeeId(event.target.value)}
          >
            <option value="">Choose a person</option>
            {data.employees.map(({ _id, name, role }) => (
              <option key={_id} value={_id}>
                {name} ({ROLE_LABELS[role] ?? "—"})
              </option>
            ))}
          </select>
        </label>
        <input
          className="input"
          placeholder="Search invoice no. or customer"
          value={searchText}
          onChange={(event) => changeList(() => setSearchText(event.target.value))}
        />
        <label className="tg-check">
          <input
            type="checkbox"
            checked={!isOnlyUnnamed}
            onChange={(event) => changeList(() => setIsOnlyUnnamed(!event.target.checked))}
          />
          Also show the ones I already gave a name
        </label>
        <label className="tg-check">
          <input
            type="checkbox"
            checked={isAllSelected}
            onChange={() =>
              toggle(
                visible.map(({ _id }) => _id),
                !isAllSelected
              )
            }
          />
          <b>Select all {visible.length}</b>
        </label>
      </div>
      {message.text && (
        <div className={message.isError ? "so-error" : "tg-note"} role="status">
          {message.text}
        </div>
      )}
      {!visible.length && <div className="so-empty">No invoice here.</div>}
      {visible.map((invoice) => (
        <OwnerRow
          key={invoice._id}
          invoice={invoice}
          isChecked={selectedIds.has(invoice._id)}
          onToggle={(id) => toggle([id], !selectedIds.has(id))}
        />
      ))}
    </CnModal>
  );
}
