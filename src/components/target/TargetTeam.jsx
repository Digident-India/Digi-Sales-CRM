/**
 * Admin list: the target every agent fixed and the result for the chosen period, best result first.
 *
 * Used by: pages/TargetsPage.jsx
 */

import { formatRupees, targetSetText } from "../../utils/TargetHelpers.js";
import { TargetBars } from "./TargetBars.jsx";

export function TargetTeam({ rows, onOpen }) {
  if (!rows.length) return <div className="so-empty">No agents found.</div>;
  return (
    <div className="so-list">
      {rows.map((row) => (
        <div className="so-row tg-team" key={row.employee._id}>
          <div className="so-row-main">
            <div className="so-row-title">
              {row.employee.name}
              {row.result?.isComplete && <span className="fu-badge green">Target complete</span>}
            </div>
            <div className="so-row-meta">
              {[
                `Sales ${formatRupees(row.achieved.amount)}`,
                `Profit ${formatRupees(row.achieved.profit)}${row.achieved.missingCost ? "*" : ""}`,
                row.topProduct && `Best seller: ${row.topProduct.name} (${row.topProduct.units})`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
            {row.target && <div className="so-row-meta">{targetSetText(row.target)}</div>}
          </div>
          <TargetBars {...row} />
          <div className="so-row-actions">
            <button className="inq-chip orange" onClick={() => onOpen(row.employee)}>
              Details
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
