/**
 * Thin progress bar; green when everything is done.
 *
 * Used by: components/lead/TodayWork.jsx, components/lead/TeamToday.jsx
 */

const FULL = 100;

export function ProgressBar({ done, total }) {
  const percent = total > 0 ? Math.min(FULL, (done / total) * FULL) : 0;
  return (
    <div className="tg-bar" role="progressbar" aria-valuenow={done} aria-valuemax={total}>
      <div className={percent === FULL ? "is-done" : ""} style={{ width: `${percent}%` }} />
    </div>
  );
}
