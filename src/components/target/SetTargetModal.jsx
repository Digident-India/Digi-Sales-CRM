/**
 * Pop-up: set, change or remove your own target for a day, week, month or year.
 *
 * Used by: pages/TargetsPage.jsx
 * API: targetService.remove, targetService.save
 */

import { useState } from "react";
import { Loader2, Target } from "lucide-react";
import { targetService } from "../../backend/ApiService.js";
import { METRICS, PERIODS, periodLabel } from "../../utils/TargetHelpers.js";
import { CnModal, FieldLabel, GhostBtn, PrimaryBtn } from "../creditnote/CreditNoteUi.jsx";

/** target = the current target when changing it. */
export default function SetTargetModal({ period, target, onClose, onSaved }) {
  const [values, setValues] = useState(() => ({
    amount: String(target?.amount || ""),
    units: String(target?.units || ""),
    clients: String(target?.clients || ""),
    note: target?.note || "",
    repeat: target?.repeat || false,
  }));
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const { label } = PERIODS.find(({ key }) => key === period.type);
  const canRemove = Boolean(target) && !target.isInherited;

  const setField = (key, value) => setValues((previous) => ({ ...previous, [key]: value }));

  const run = async (action) => {
    setError("");
    setIsSaving(true);
    try {
      await action();
      onSaved();
    } catch (saveError) {
      setError(saveError.message);
      setIsSaving(false);
    }
  };

  const handleSave = () =>
    run(() =>
      targetService.save({
        period: period.type,
        date: period.from,
        amount: Number(values.amount) || 0,
        units: Number(values.units) || 0,
        clients: Number(values.clients) || 0,
        note: values.note,
        repeat: values.repeat,
      })
    );

  return (
    <CnModal
      title={`My ${label.toLowerCase()} target`}
      subtitle={`Target for ${periodLabel(period)}`}
      icon={Target}
      width={440}
      onClose={onClose}
      footer={
        <>
          {canRemove && (
            <button
              className="inq-chip red"
              disabled={isSaving}
              onClick={() => run(() => targetService.remove(target._id))}
            >
              Remove target
            </button>
          )}
          <GhostBtn onClick={onClose} disabled={isSaving}>
            Close
          </GhostBtn>
          <PrimaryBtn onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 size={14} className="cn-spin" />} Save target
          </PrimaryBtn>
        </>
      }
    >
      <div className="tg-form">
        {METRICS.map(({ key, label: metricLabel, isMoney }) => (
          <label key={key}>
            <FieldLabel>{isMoney ? `${metricLabel} ₹` : metricLabel}</FieldLabel>
            <input
              className="input"
              type="number"
              min="0"
              placeholder="No target"
              value={values[key]}
              onChange={(event) => setField(key, event.target.value)}
            />
          </label>
        ))}
        <label>
          <FieldLabel>Note (optional)</FieldLabel>
          <input
            className="input"
            maxLength={300}
            value={values.note}
            onChange={(event) => setField("note", event.target.value)}
          />
        </label>
        <label className="tg-check">
          <input
            type="checkbox"
            checked={values.repeat}
            onChange={(event) => setField("repeat", event.target.checked)}
          />
          Use the same target for every following {period.type} until I change it
        </label>
        {error && (
          <div className="so-error" role="alert">
            {error}
          </div>
        )}
      </div>
    </CnModal>
  );
}
