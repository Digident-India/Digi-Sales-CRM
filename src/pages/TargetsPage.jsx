/**
 * Screen "targets": sales targets by day, week, month or year.
 *
 * Everyone except admins fixes their own targets and sees only their own (the backend enforces this).
 * Admin: list of all agents with the targets they fixed, any agent's details, and product costs.
 *
 * Screen key: "targets" (see routes/AppRoutes.jsx)
 * Used by: routes/AppRoutes.jsx
 * API: targetService.getOverview, targetService.getProgress
 */

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, IndianRupee } from "lucide-react";
import { targetService } from "../backend/ApiService.js";
import ProductCostsModal from "../components/target/ProductCostsModal.jsx";
import SetTargetModal from "../components/target/SetTargetModal.jsx";
import { TargetProgress } from "../components/target/TargetProgress.jsx";
import { TargetTeam } from "../components/target/TargetTeam.jsx";
import { useCrm } from "../context/CrmContext";
import { PERIODS, periodLabel, stepPeriod } from "../utils/TargetHelpers.js";

export default function TargetsPage() {
  const { isAdmin } = useCrm();
  const [periodType, setPeriodType] = useState("month");
  const [date, setDate] = useState(""); // "" = today
  const [employee, setEmployee] = useState(null); // admin: the agent whose details are open
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [targetForm, setTargetForm] = useState(null); // { period, target }
  const [isCostsOpen, setIsCostsOpen] = useState(false);

  const isTeam = isAdmin && !employee;
  const employeeId = employee?._id || "";

  const load = useCallback(async () => {
    setError("");
    try {
      const params = { period: periodType, date };
      const response = isTeam
        ? await targetService.getOverview(params)
        : await targetService.getProgress({ ...params, employeeId });
      setData({ isTeam, ...response.data });
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [periodType, date, isTeam, employeeId]);

  useEffect(() => {
    load();
  }, [load]);

  const isReady = data?.isTeam === isTeam;
  const period = data?.period || data?.current?.period;

  const handlePeriodType = (type) => {
    setPeriodType(type);
    setDate("");
  };
  const handleSaved = () => {
    setTargetForm(null);
    load();
  };
  const handleCostsClosed = () => {
    setIsCostsOpen(false);
    load();
  };

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h2 className="page-title">{isTeam ? "Agent Targets" : employee?.name || "My Target"}</h2>
          <p className="page-sub">
            {isAdmin ? "Every agent fixes their own target. " : "Fix your own target below. "}
            Sales come from issued and paid tax invoices, by invoice date. Returns are taken off.
          </p>
        </div>
        {isAdmin && (
          <div className="tg-actions">
            {employee && (
              <button className="btn btn-ghost" onClick={() => setEmployee(null)}>
                <ChevronLeft size={14} /> All agents
              </button>
            )}
            <button className="btn btn-ghost" onClick={() => setIsCostsOpen(true)}>
              <IndianRupee size={14} /> Product costs
            </button>
          </div>
        )}
      </div>

      <div className="so-tools">
        {PERIODS.map(({ key, label }) => (
          <button
            key={key}
            className={`inq-chip${periodType === key ? " orange" : ""}`}
            onClick={() => handlePeriodType(key)}
          >
            {label}
          </button>
        ))}
        {period && (
          <div className="tg-step">
            <button
              className="inq-chip icon"
              title="Earlier"
              onClick={() => setDate(stepPeriod(period, -1))}
            >
              <ChevronLeft size={14} />
            </button>
            <b>{periodLabel(period)}</b>
            <button
              className="inq-chip icon"
              title="Later"
              onClick={() => setDate(stepPeriod(period, 1))}
            >
              <ChevronRight size={14} />
            </button>
            {date && (
              <button className="inq-chip" onClick={() => setDate("")}>
                Today
              </button>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="so-error" role="alert">
          {error}{" "}
          <button className="inq-chip" onClick={load}>
            Try again
          </button>
        </div>
      )}
      {!isReady && !error && <div className="so-empty">Loading…</div>}
      {isReady && isTeam && <TargetTeam rows={data.rows} onOpen={setEmployee} />}
      {isReady && isTeam && data.rows.some((row) => row.achieved.missingCost > 0) && (
        <p className="tg-note">
          * Some products have no cost yet, so their profit is not included.
        </p>
      )}
      {isReady && !isTeam && (
        <TargetProgress data={data} onSetTarget={isAdmin ? undefined : setTargetForm} />
      )}

      {targetForm && (
        <SetTargetModal
          period={targetForm.period}
          target={targetForm.target}
          onClose={() => setTargetForm(null)}
          onSaved={handleSaved}
        />
      )}
      {isCostsOpen && <ProductCostsModal onClose={handleCostsClosed} />}
    </div>
  );
}
