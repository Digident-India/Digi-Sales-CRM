/**
 * One employee's target page: chosen period, all four periods at a glance, products sold with
 * profit, and the last periods. Your own page also has the buttons to fix each target.
 *
 * Used by: pages/TargetsPage.jsx
 */

import { Target, Trophy } from "lucide-react";
import {
  formatMetric,
  formatRupees,
  isPeriodOver,
  METRICS,
  PERIODS,
  periodLabel,
  targetSetText,
} from "../../utils/TargetHelpers.js";
import { TargetBars } from "./TargetBars.jsx";

const Card = ({ label, value, note }) => (
  <div className="tg-card">
    <div className="tg-card-label">{label}</div>
    <div className="tg-card-value">{value}</div>
    {note && <div className="tg-card-note">{note}</div>}
  </div>
);

const ProductTable = ({ products }) => (
  <div className="table-wrap">
    <div className="table-scroll">
      <table className="crm-table">
        <thead>
          <tr>
            <th>Product</th>
            <th className="tg-num">Units</th>
            <th className="tg-num">Sales</th>
            <th className="tg-num">Profit</th>
          </tr>
        </thead>
        <tbody>
          {products.map((product, index) => (
            <tr key={product.name}>
              <td>
                {product.name}
                {index === 0 && <span className="fu-badge green tg-best">Best seller</span>}
              </td>
              <td className="tg-num">{product.units}</td>
              <td className="tg-num">{formatRupees(product.amount)}</td>
              <td className="tg-num">
                {product.profit === null ? (
                  <span title="Admin has not entered the cost of this product">Cost not set</span>
                ) : (
                  formatRupees(product.profit)
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

/** Only on your own page and only while the period is not over. */
const SetTargetButton = ({ entry, onSetTarget }) =>
  onSetTarget && !isPeriodOver(entry.period) ? (
    <button
      type="button"
      className={`inq-chip${entry.target ? "" : " orange"}`}
      onClick={() => onSetTarget(entry)}
    >
      <Target size={12} /> {entry.target ? "Change target" : "Set target"}
    </button>
  ) : null;

/** onSetTarget = opens the target pop-up; left out when an admin looks at someone's page. */
export function TargetProgress({ data, onSetTarget }) {
  const { current, glance, history } = data;
  const { achieved, target, result, products } = current;
  const [best] = products;
  const past = history.filter((entry) => entry.target || entry.achieved.invoices > 0);
  return (
    <>
      <section className="tg-panel">
        <div className="tg-panel-head">
          <h3>{periodLabel(current.period)}</h3>
          {result?.isComplete && (
            <span className="fu-badge green">
              <Trophy size={11} /> Target complete
            </span>
          )}
        </div>
        <TargetBars target={target} achieved={achieved} result={result} />
        {target?.note && <p className="tg-note">Note: {target.note}</p>}
        {target && <p className="tg-note">{targetSetText(target)}</p>}
      </section>

      <h3 className="tg-heading">Day, week, month and year targets</h3>
      <div className="tg-glance">
        {glance.map((entry) => (
          <div className="tg-panel" key={entry.period.type}>
            <div className="tg-panel-head">
              <h4>{PERIODS.find(({ key }) => key === entry.period.type).label}</h4>
              <span>{periodLabel(entry.period)}</span>
            </div>
            <TargetBars {...entry} />
            <div className="tg-set">
              <SetTargetButton entry={entry} onSetTarget={onSetTarget} />
            </div>
          </div>
        ))}
      </div>

      <h3 className="tg-heading">Achievements: {periodLabel(current.period)}</h3>

      <div className="tg-cards">
        {METRICS.map((metric) => (
          <Card
            key={metric.key}
            label={metric.label}
            value={formatMetric(metric, achieved[metric.key])}
            note={metric.isMoney ? `${achieved.invoices} invoices` : undefined}
          />
        ))}
        <Card label="Payment received" value={formatRupees(achieved.received)} />
        <Card
          label="Profit"
          value={formatRupees(achieved.profit)}
          note={
            achieved.missingCost > 0
              ? `${achieved.missingCost} product(s) not counted: cost not set`
              : "Sales without GST − product cost"
          }
        />
        <Card
          label="Best seller"
          value={best ? best.name : "—"}
          note={best && `${best.units} units`}
        />
      </div>

      <h3 className="tg-heading">Products sold</h3>
      {products.length ? (
        <ProductTable products={products} />
      ) : (
        <div className="so-empty">No sales in this period yet.</div>
      )}

      <h3 className="tg-heading">Earlier achievements</h3>
      {past.length === 0 && <div className="so-empty">Nothing here yet.</div>}
      <div className="so-list">
        {past.map((entry) => (
          <div className="so-row" key={entry.period.from}>
            <div className="so-row-main">
              <div className="so-row-title">
                {periodLabel(entry.period)}
                {entry.result && (
                  <span className={`fu-badge ${entry.result.isComplete ? "green" : "orange"}`}>
                    {entry.result.isComplete ? "Target complete" : `${entry.result.overall}%`}
                  </span>
                )}
              </div>
              <div className="so-row-meta">
                {[
                  `${entry.achieved.units} units`,
                  `${entry.achieved.clients} new clients`,
                  entry.topProduct && `best seller: ${entry.topProduct.name}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            </div>
            <div className="so-row-amount">{formatRupees(entry.achieved.amount)}</div>
          </div>
        ))}
      </div>
    </>
  );
}
