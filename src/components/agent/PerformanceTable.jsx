/**
 * One leaderboard table on the Agent Performance page. Managers and agents each get their own, so
 * ranks and bars only compare people of the same group.
 *
 * Used by: pages/AgentPerformancePage.jsx
 */

import { ChevronRight } from "lucide-react";
import { ROLE_LABELS } from "../../constants/UserRoles";
import { colorFor, initials, inr } from "../../utils/AgentPerformanceHelpers";
import { Bar } from "./Bar";

const MEDALS = ["🥇", "🥈", "🥉"];

function PerformanceRow({ agent, maxReceived, onOpen }) {
  const { rank } = agent;
  const top = agent.products.top?.[0];
  const medal = rank <= MEDALS.length && agent.amounts.paidInvoicesValue > 0;
  return (
    <div className="ap-agent">
      <div
        className="ap-grid ap-item"
        role="button"
        tabIndex={0}
        title="Open agent details"
        onClick={onOpen}
        onKeyDown={(event) => event.key === "Enter" && onOpen()}
      >
        <div className="ap-rank">{medal ? MEDALS[rank - 1] : rank}</div>
        <div className="ap-who">
          <ChevronRight size={14} />
          <span className="ap-av" style={{ background: colorFor(agent.name) }}>
            {initials(agent.name)}
          </span>
          <div className="ap-min">
            <div className="ap-name">
              {agent.name}
              {!agent.isActive && <span className="ap-inactive">Inactive</span>}
            </div>
            <div className="ap-sub">{ROLE_LABELS[agent.role] ?? "—"}</div>
          </div>
        </div>
        <div className="r">
          <span className="ap-lbl">Clients</span>
          <div
            className="ap-big"
            style={{ color: agent.clients.won ? "var(--green)" : "var(--text-dim)" }}
          >
            {agent.clients.won} new
          </div>
          <div className="ap-sub">
            {agent.clients.current} total
            {agent.clients.won > 0
              ? ` · ${agent.clients.converted} converted, ${agent.clients.direct} direct`
              : ""}
          </div>
        </div>
        <div className="r">
          <span className="ap-lbl">Invoices</span>
          <div className="ap-big">{agent.invoices.billable}</div>
          {agent.invoices.billable > 0 && (
            <div className="ap-sub">
              <span style={{ color: "#16a34a" }}>{agent.invoices.paid} paid</span> ·{" "}
              <span style={{ color: "#d97706" }}>{agent.invoices.partial} partial</span> ·{" "}
              <span style={{ color: "#2563eb" }}>{agent.invoices.unpaid} unpaid</span>
            </div>
          )}
          {agent.invoices.paidPaymentMissing > 0 && (
            <div className="ap-sub ap-amber">
              ⚠ {agent.invoices.paidPaymentMissing} paid, no payment
            </div>
          )}
        </div>
        <div className="r ap-min">
          <span className="ap-lbl">Products sold</span>
          <div className="ap-big">{agent.products.unitsSold} units</div>
          {top && (
            <div
              className="ap-sub ap-ellipsis"
              title={agent.products.top
                .map((product) => `${product.name} ×${product.units}`)
                .join(", ")}
            >
              Top: {top.name} ×{top.units}
            </div>
          )}
        </div>
        <div className="r">
          <span className="ap-lbl">Billed</span>
          {inr(agent.amounts.billed)}
        </div>
        <div className="r">
          <span className="ap-lbl">Received</span>
          <div className="ap-big" style={{ color: "#2563eb" }}>
            {inr(agent.amounts.received)}
          </div>
          <Bar pct={(agent.amounts.received / maxReceived) * 100} color="#3b82f6" />
          {agent.amounts.billed > 0 && (
            <div className="ap-sub">{agent.collectionRate}% collected</div>
          )}
        </div>
        <div className="r">
          <span className="ap-lbl">Paid invoices value</span>
          <div
            className="ap-big"
            style={{
              fontSize: 15,
              color: agent.amounts.paidInvoicesValue > 0 ? "#8b5cf6" : "var(--text-dim)",
            }}
          >
            {inr(agent.amounts.paidInvoicesValue)}
          </div>
          {agent.amounts.returned > 0 && (
            <div
              className="ap-sub ap-amber"
              title="Returns / refunds — keep in mind when deciding the incentive"
            >
              ↩ {inr(agent.amounts.returned)} returned
            </div>
          )}
        </div>
        <div className="r" style={{ color: agent.amounts.due > 0 ? "#dc2626" : "var(--text-dim)" }}>
          <span className="ap-lbl">Due</span>
          {agent.amounts.due > 0 ? inr(agent.amounts.due) : "—"}
          {agent.activity.followups > 0 && (
            <div className="ap-sub">{agent.activity.followups} follow-ups</div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * @param {object} props
 * @param {string} props.title "Managers"
 * @param {string} props.nameLabel Heading of the name column.
 * @param {object[]} props.people Rows, already ranked.
 * @param {boolean} props.isLoading
 * @param {string} props.emptyText
 * @param {(person: object) => void} props.onOpen
 * @param {React.ReactNode} [props.action] Shown on the right of the title.
 */
export function PerformanceTable({
  title,
  nameLabel,
  people,
  isLoading,
  emptyText,
  onOpen,
  action,
}) {
  const maxReceived = Math.max(1, ...people.map((agent) => agent.amounts.received));
  return (
    <div className="ap-board">
      <div className="ap-board-head">
        <div className="ap-board-title">
          {title} <span>· ranked by paid invoices value · click a name for details</span>
        </div>
        {action}
      </div>

      <div className="ap-grid ap-grid-head">
        <div>#</div>
        <div>{nameLabel}</div>
        <div className="r">Clients</div>
        <div className="r">Invoices</div>
        <div className="r">Products sold</div>
        <div className="r">Billed</div>
        <div className="r">Received</div>
        <div className="r hl">Paid invoices value</div>
        <div className="r">Due</div>
      </div>

      {isLoading && <div className="ap-skel" />}
      {!isLoading && people.length === 0 && <div className="ap-empty">{emptyText}</div>}
      {!isLoading &&
        people.map((agent) => (
          <PerformanceRow
            key={agent.employeeId}
            agent={agent}
            maxReceived={maxReceived}
            onOpen={() => onOpen(agent)}
          />
        ))}
    </div>
  );
}
