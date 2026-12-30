/**
 * Screen "agent-performance" (admins only): per-agent clients won, products sold, invoices and
 * money collected for a period.
 *
 * Admin / Super Admin only
 * • Pick a period (This month / Last month / Quarter / Financial year / Custom)
 * • Per agent: new clients, products sold, invoices (paid / partial / unpaid),
 *   billed, received, value of fully paid invoices, due, follow-ups
 * • No incentive % here — the admin decides the incentive from
 *   "Paid invoices value" / "Received"
 * • An invoice only counts as paid when its payment is fully recorded.
 *   Invoices marked "Paid" with no payment entered are flagged separately.
 * • Managers and agents are shown in separate tables, each with its own ranking
 * • Click an agent → opens their own page (charts + invoices, products, new clients)
 * • PDF + CSV export for the leaderboard and for each agent's invoices
 * • No horizontal scrolling — rows turn into cards on smaller screens
 * The backend also checks the role; agents never receive this data.
 *
 * Screen key: "agent-performance" (see routes/AppRoutes.jsx)
 * Used by: routes/AppRoutes.jsx
 * API: invoiceService.getOwnerList, leadsApi.getAgentPerformance
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  RefreshCw,
  Download,
  FileDown,
  Users,
  FileText,
  Wallet,
  Package,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Loader2,
  Info,
  IndianRupee,
  UserCheck,
} from "lucide-react";
import { useCrm } from "../context/CrmContext";
import { invoiceService, leadsApi } from "../backend/ApiService";
import { USER_ROLES } from "../constants/UserRoles";
import { showError } from "../components/ui/Alert";
import { downloadReportPdf, pdfMoney, pdfNum, pdfDate } from "../utils/ReportPdf";
import { CSS } from "../constants/AgentPerformanceCss";
import {
  inr,
  fmtDate,
  PRESETS,
  presetRange,
  downloadCsv,
  LEADER_ALIGN,
  LEADER_HEAD,
  leaderRow,
  splitByRole,
  csvMoney,
} from "../utils/AgentPerformanceHelpers";
import { Stat } from "../components/agent/Stat";
import InvoiceOwnerModal from "../components/agent/InvoiceOwnerModal";
import { PerformanceTable } from "../components/agent/PerformanceTable";

/* ════════════════════════════════════════════════════════════════════════ */
export default function AgentPerformancePage({ onNav, initial }) {
  const { isAdmin } = useCrm();
  // `initial` = { preset, range } when coming back from an agent's page
  const [preset, setPreset] = useState(initial?.preset || "this_month");
  const [range, setRange] = useState(() => initial?.range || presetRange("this_month"));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [ownerData, setOwnerData] = useState(null); // old invoices without a creator
  const [isOwnerOpen, setIsOwnerOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await leadsApi.getAgentPerformance(range);
      setData(res?.data ?? res);
    } catch (error) {
      setError(error.message || "Could not load the report");
    } finally {
      setLoading(false);
    }
  }, [range]);

  const loadOwners = useCallback(async () => {
    try {
      const res = await invoiceService.getOwnerList();
      setOwnerData(res.data);
    } catch (error) {
      console.error("Invoice owners:", error); // the report itself still works
    }
  }, []);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);
  useEffect(() => {
    if (isAdmin) loadOwners();
  }, [isAdmin, loadOwners]);

  const handleOwnersSaved = () => {
    load();
    return loadOwners();
  };

  const choosePreset = (presetKey) => {
    setPreset(presetKey);
    if (presetKey !== "custom") setRange(presetRange(presetKey));
  };

  const { managers, agents } = useMemo(() => {
    // default: active people + anyone who did some work in this period
    const isShown = (person) =>
      showAll ||
      person.isActive ||
      person.invoices.total ||
      person.clients.won ||
      person.activity.followups;
    const groups = splitByRole(data?.agents);
    return {
      managers: groups.managers.filter(isShown),
      agents: groups.agents.filter(isShown),
    };
  }, [data, showAll]);
  const managersTitle = managers.some(({ role }) => role < USER_ROLES.MANAGER)
    ? "Managers & admins"
    : "Managers";
  const openPerson = (agent) =>
    onNav?.("agent-performance-detail", { employeeId: agent.employeeId, agent, range, preset });

  const periodText = `${fmtDate(range.from)} – ${fmtDate(range.to)}`;

  const exportCsv = () => {
    if (!data) return;
    const groups = splitByRole(data.agents);
    downloadCsv(
      `agent-performance_${range.from}_to_${range.to}.csv`,
      LEADER_HEAD,
      [...groups.managers, ...groups.agents].map((agent) => leaderRow(agent, csvMoney))
    );
  };

  const exportPdf = async () => {
    if (!data || pdfBusy) return;
    setPdfBusy(true);
    try {
      const totals = data.totals || {};
      await downloadReportPdf({
        title: "Agent Performance Report",
        subtitle: `${pdfDate(range.from)} - ${pdfDate(range.to)}`,
        summary: [
          ["New clients", totals.clientsWon ?? 0],
          ["Invoices", `${totals.invoices ?? 0} (${totals.paidInvoices ?? 0} paid)`],
          ["Units sold", totals.unitsSold ?? 0],
          ["Billed", pdfMoney(totals.billed)],
          ["Received", pdfMoney(totals.received)],
          ["Paid invoices value", pdfMoney(totals.paidInvoicesValue)],
          ["Due", pdfMoney(totals.due)],
          ...(totals.paidPaymentMissing
            ? [
                [
                  "Marked paid, payment missing",
                  `${totals.paidPaymentMissing} (${pdfMoney(totals.paymentMissing)})`,
                ],
              ]
            : []),
        ],
        tables: [
          { title: managersTitle, people: managers },
          { title: "Agents", people: agents },
        ]
          .filter(({ people }) => people.length > 0)
          .map(({ title, people }) => ({
            title,
            head: LEADER_HEAD,
            body: people.map((agent) => leaderRow(agent, pdfNum)),
            align: LEADER_ALIGN,
          })),
        filename: `agent-performance_${range.from}_to_${range.to}.pdf`,
      });
    } catch (error) {
      showError("PDF failed: " + error.message);
    } finally {
      setPdfBusy(false);
    }
  };

  if (!isAdmin) {
    return (
      <div style={{ padding: 40, textAlign: "center", color: "var(--text-dim)" }}>
        <div style={{ fontSize: 32, marginBottom: 12 }}>🔒</div>
        <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-white)" }}>
          Access restricted
        </div>
        <div style={{ fontSize: 12, marginTop: 6 }}>
          Only Admin / Super Admin can view this page.
        </div>
      </div>
    );
  }

  const totals = data?.totals;

  return (
    <div className="fade-in ap">
      <style>{CSS}</style>

      {/* ── Header ── */}
      <div className="page-header">
        <div>
          <span
            className="stage-badge"
            style={{
              background: "rgba(167,139,250,.12)",
              color: "#8b5cf6",
              border: "1px solid rgba(167,139,250,.35)",
            }}
          >
            Admin only
          </span>
          <h2 className="page-title">Agent Performance</h2>
          <p className="page-sub">
            Clients created, products sold, invoices paid and money collected by each agent · use
            “Paid invoices value” to decide incentives
          </p>
        </div>
        <div className="ap-row-wrap">
          <button className="btn btn-ghost btn-sm" onClick={load} title="Refresh">
            <RefreshCw size={13} />
          </button>
          {ownerData?.invoices.length > 0 && (
            <button className="btn btn-ghost btn-sm" onClick={() => setIsOwnerOpen(true)}>
              <UserCheck size={13} /> Invoice names
            </button>
          )}
          <button className="btn btn-ghost btn-sm" onClick={exportCsv} disabled={!data}>
            <Download size={13} /> CSV
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={exportPdf}
            disabled={!data || pdfBusy}
          >
            {pdfBusy ? <Loader2 size={13} className="ap-spin" /> : <FileDown size={13} />} PDF
          </button>
        </div>
      </div>

      {/* ── Period ── */}
      <div className="ap-period">
        {PRESETS.map((currentPreset) => (
          <button
            key={currentPreset.key}
            onClick={() => choosePreset(currentPreset.key)}
            className={`ap-chip${preset === currentPreset.key ? " on" : ""}`}
          >
            {currentPreset.label}
          </button>
        ))}
        {preset === "custom" && (
          <div className="ap-row-wrap" style={{ alignItems: "center" }}>
            <input
              type="date"
              className="input ap-date"
              value={range.from}
              max={range.to}
              onChange={(event) =>
                event.target.value &&
                setRange((prevRange) => ({ ...prevRange, from: event.target.value }))
              }
            />
            <span className="ap-dim">to</span>
            <input
              type="date"
              className="input ap-date"
              value={range.to}
              min={range.from}
              onChange={(event) =>
                event.target.value &&
                setRange((prevRange) => ({ ...prevRange, to: event.target.value }))
              }
            />
          </div>
        )}
        <span className="ap-dim" style={{ marginLeft: "auto" }}>
          {periodText}
        </span>
      </div>

      {error && (
        <div className="ap-error">
          <AlertCircle size={14} /> {error}
          <button onClick={load} className="ap-link">
            Retry
          </button>
        </div>
      )}

      {ownerData?.withoutOwner > 0 && (
        <div className="ap-warn">
          <AlertTriangle size={15} style={{ flexShrink: 0 }} />
          <span>
            <b>
              {ownerData.withoutOwner} old invoice{ownerData.withoutOwner > 1 ? "s have" : " has"}{" "}
              no name, so nobody gets them counted here.
            </b>{" "}
            They were made before the CRM saved who creates an invoice.{" "}
            <button className="ap-link" onClick={() => setIsOwnerOpen(true)}>
              Choose who made them
            </button>
          </span>
        </div>
      )}

      {/* ── Totals ── */}
      <div className="ap-stats">
        <Stat
          icon={Users}
          label="New clients"
          value={loading ? "…" : (totals?.clientsWon ?? 0)}
          sub="in this period"
          accent="var(--green)"
        />
        <Stat
          icon={FileText}
          label="Invoices"
          value={loading ? "…" : (totals?.invoices ?? 0)}
          sub={loading ? "" : `${totals?.paidInvoices ?? 0} fully paid`}
        />
        <Stat
          icon={Package}
          label="Products sold"
          value={loading ? "…" : `${totals?.unitsSold ?? 0} units`}
        />
        <Stat icon={Wallet} label="Billed" value={loading ? "…" : inr(totals?.billed)} />
        <Stat
          icon={IndianRupee}
          label="Received"
          value={loading ? "…" : inr(totals?.received)}
          sub={
            !loading && totals?.billed
              ? `${Math.round((totals.received / totals.billed) * 100)}% collected`
              : ""
          }
          accent="#2563eb"
        />
        <Stat
          icon={CheckCircle2}
          label="Paid invoices value"
          value={loading ? "…" : inr(totals?.paidInvoicesValue)}
          sub="fully paid invoices — incentive basis"
          accent="#8b5cf6"
          highlight
        />
        <Stat
          icon={AlertCircle}
          label="Due"
          value={loading ? "…" : inr(totals?.due)}
          accent={totals?.due > 0 ? "#dc2626" : undefined}
        />
      </div>

      {!loading && totals?.paidPaymentMissing > 0 && (
        <div className="ap-warn">
          <AlertTriangle size={15} style={{ flexShrink: 0 }} />
          <span>
            <b>
              {totals.paidPaymentMissing} invoice{totals.paidPaymentMissing > 1 ? "s are" : " is"}{" "}
              marked “Paid” but the payment ({inr(totals.paymentMissing)}) was never entered.
            </b>{" "}
            They are not counted in “Paid invoices value”. Open the agent below to see which ones,
            then edit those invoices and enter the paid amount.
          </span>
        </div>
      )}

      {/* ── Leaderboards: managers and agents separately ── */}
      <PerformanceTable
        title={managersTitle}
        nameLabel="Manager"
        people={managers}
        isLoading={loading}
        emptyText="No manager sales in this period"
        onOpen={openPerson}
        action={
          <label className="ap-check">
            <input
              type="checkbox"
              checked={showAll}
              onChange={(event) => setShowAll(event.target.checked)}
            />{" "}
            Show inactive / people with no work
          </label>
        }
      />
      <PerformanceTable
        title="Agents"
        nameLabel="Agent"
        people={agents}
        isLoading={loading}
        emptyText="No agent data for this period"
        onOpen={openPerson}
      />

      <div className="ap-board">
        <div className="ap-note">
          <Info size={13} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>
            An invoice belongs to the person who created it, and is counted by its invoice date.
            Draft and cancelled invoices are not counted as sales. “New clients” = clients created
            or converted in this period that are assigned to the agent now. “Paid invoices value” =
            total of invoices that are fully paid (payment recorded) — use it to decide the
            incentive. Units sold exclude returned items.
          </span>
        </div>
      </div>

      {isOwnerOpen && (
        <InvoiceOwnerModal
          data={ownerData}
          onClose={() => setIsOwnerOpen(false)}
          onSaved={handleOwnersSaved}
        />
      )}
    </div>
  );
}
