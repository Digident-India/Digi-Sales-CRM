/**
 * Admin settings of the "no contact" rule: on/off, days, and how many inquiries run per agent.
 *
 * Used by: pages/LeadRulesPage.jsx
 * API: leadPolicyService.update
 */

import { useState } from "react";
import { leadPolicyService } from "../../backend/ApiService.js";
import { showError, showToast } from "../ui/Alert";
import { FieldLabel, Section } from "../creditnote/CreditNoteUi.jsx";

const WORKING_DAYS_PER_MONTH = 26;
const DAYS_PER_MONTH = 30;

export function LeadRuleForm({ settings, onSaved }) {
  const [values, setValues] = useState({
    enabled: settings.enabled,
    inactiveDays: String(settings.inactiveDays),
    activeLimit: String(settings.activeLimit),
    dailyTarget: String(settings.dailyTarget),
  });
  const [isSaving, setIsSaving] = useState(false);
  const workingDays = Math.max(
    1,
    Math.round((Number(values.inactiveDays) * WORKING_DAYS_PER_MONTH) / DAYS_PER_MONTH)
  );
  const perDay = Math.ceil(Number(values.activeLimit) / workingDays);

  const setField = (key, value) => setValues((previous) => ({ ...previous, [key]: value }));

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const response = await leadPolicyService.update({
        enabled: values.enabled,
        inactiveDays: Number(values.inactiveDays),
        activeLimit: Number(values.activeLimit),
        dailyTarget: Number(values.dailyTarget),
      });
      onSaved(response.data);
      showToast("success", "Lead rule saved");
    } catch (error) {
      showError(error.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Section title="Rule">
      <div className="so-grid">
        <label className="tg-check so-wide">
          <input
            type="checkbox"
            checked={values.enabled}
            onChange={(event) => setField("enabled", event.target.checked)}
          />
          Mark inquiries without contact as Not interested
        </label>
        <label>
          <FieldLabel>Days without contact</FieldLabel>
          <input
            className="input"
            type="number"
            min="1"
            max="365"
            value={values.inactiveDays}
            onChange={(event) => setField("inactiveDays", event.target.value)}
          />
        </label>
        <label>
          <FieldLabel>Running inquiries per agent</FieldLabel>
          <input
            className="input"
            type="number"
            min="10"
            max="5000"
            value={values.activeLimit}
            onChange={(event) => setField("activeLimit", event.target.value)}
          />
        </label>
        <label>
          <FieldLabel>New leads per agent per day</FieldLabel>
          <input
            className="input"
            type="number"
            min="5"
            max="300"
            value={values.dailyTarget}
            onChange={(event) => setField("dailyTarget", event.target.value)}
          />
        </label>
      </div>
      {values.enabled && Number(values.dailyTarget) < perDay && (
        <p className="tg-note rule-warning">
          {values.dailyTarget} new leads a day are too few for this rule: some leads would become
          Not interested before the agent sees them. Use at least {perDay}.
        </p>
      )}
      <p className="tg-note">
        With these numbers each agent has to contact about <b>{perDay} inquiries a day</b> (
        {workingDays} working days). The timer of all other inquiries starts later, when a place
        gets free.
      </p>
      <button className="btn btn-primary" onClick={handleSave} disabled={isSaving}>
        {isSaving ? "Saving..." : "Save rule"}
      </button>
    </Section>
  );
}
