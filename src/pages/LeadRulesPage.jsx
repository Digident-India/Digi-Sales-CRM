/**
 * Screen "lead-rules" (admins only): contact permission requests, workload per agent, and the
 * settings of the "no contact for 30 days" rule.
 *
 * Screen key: "lead-rules" (see routes/AppRoutes.jsx)
 * Used by: routes/AppRoutes.jsx
 * API: leadPolicyService.decide, leadPolicyService.getRequests
 */

import { useCallback, useEffect, useState } from "react";
import { leadPolicyService } from "../backend/ApiService.js";
import { LeadRuleForm } from "../components/lead/LeadRuleForm.jsx";
import { LockedNotice } from "../components/lead/LockedNotice.jsx";
import { showError, showToast } from "../components/ui/Alert";
import { useCrm } from "../context/CrmContext";
import { useLeadPolicy } from "../hooks/UseLeadPolicy.js";

const COLUMNS = [
  { key: "total", label: "Inquiries" },
  { key: "toContact", label: "To contact now" },
  { key: "perDay", label: "Needed per day" },
  { key: "expiringSoon", label: "7 days or less" },
  { key: "waiting", label: "Waiting" },
  { key: "locked", label: "Not interested" },
];

export default function LeadRulesPage() {
  const { refetch } = useCrm();
  const { policy, error, setPolicy, reload } = useLeadPolicy();
  const [requests, setRequests] = useState([]);
  const [busyId, setBusyId] = useState("");

  const loadRequests = useCallback(async () => {
    try {
      setRequests((await leadPolicyService.getRequests()).data);
    } catch (loadError) {
      showError(loadError.message);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleDecide = async (lead, isAllowed) => {
    setBusyId(lead._id);
    try {
      await leadPolicyService.decide([lead._id], isAllowed);
      showToast("success", isAllowed ? "Contact allowed" : "Request refused");
      await Promise.all([loadRequests(), reload(), refetch()]);
    } catch (decideError) {
      showError(decideError.message);
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h2 className="page-title">Lead Rules</h2>
          <p className="page-sub">
            Inquiries nobody contacts in time become Not interested. Only an admin can open them
            again.
          </p>
        </div>
      </div>
      {error && (
        <div className="so-error" role="alert">
          {error}
        </div>
      )}

      <h3 className="tg-heading">Permission requests ({requests.length})</h3>
      {requests.length === 0 && <div className="so-empty">No open requests.</div>}
      {requests.map((lead) => (
        <div className="inq-card lock-card" key={lead._id}>
          <div className="so-row-title">
            {lead.doctorName || lead.clinicName}
            <span className="so-row-meta">
              {[lead.contact, lead.city, `Agent: ${lead.assignedAgent}`]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
          <LockedNotice
            lead={lead}
            isAdmin
            isBusy={busyId === lead._id}
            onDecide={(isAllowed) => handleDecide(lead, isAllowed)}
          />
        </div>
      ))}

      {!policy && !error && <div className="so-empty">Loading…</div>}
      {policy && (
        <>
          <h3 className="tg-heading">Workload per agent</h3>
          <div className="table-wrap">
            <div className="table-scroll">
              <table className="crm-table">
                <thead>
                  <tr>
                    <th>Agent</th>
                    {COLUMNS.map(({ key, label }) => (
                      <th key={key} className="tg-num">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {policy.agents.map((agent) => (
                    <tr key={agent.employeeId}>
                      <td>{agent.name}</td>
                      {COLUMNS.map(({ key }) => (
                        <td key={key} className="tg-num">
                          {agent[key]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <h3 className="tg-heading">Settings</h3>
          <LeadRuleForm settings={policy.settings} onSaved={setPolicy} />
        </>
      )}
    </div>
  );
}
