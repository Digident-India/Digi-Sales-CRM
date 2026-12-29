/**
 * Progress bars of one period: achieved against target, one bar per metric that has a target.
 *
 * Used by: components/target/TargetProgress.jsx, components/target/TargetTeam.jsx
 */

import { METRICS, formatMetric } from "../../utils/TargetHelpers.js";

export function TargetBars({ target, achieved, result }) {
  if (!result) return <div className="tg-none">No target set</div>;
  return (
    <div className="tg-bars">
      {METRICS.filter(({ key }) => target[key] > 0).map((metric) => {
        const percent = result.percent[metric.key];
        return (
          <div key={metric.key}>
            <div className="tg-bar-text">
              <span>{metric.label}</span>
              <span>
                <b>{formatMetric(metric, achieved[metric.key])}</b> /{" "}
                {formatMetric(metric, target[metric.key])} · {percent}%
              </span>
            </div>
            <div className="tg-bar">
              <div
                className={percent >= 100 ? "is-done" : ""}
                style={{ width: `${Math.min(percent, 100)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
