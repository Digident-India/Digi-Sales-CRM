/**
 * Period labels, date steps and texts for the Targets screen.
 *
 * Year = financial year (1 April to 31 March), week = Monday to Sunday, same as the backend.
 *
 * Used by: pages/TargetsPage.jsx, components/target/*
 */

export const PERIODS = [
  { key: "day", label: "Day" },
  { key: "week", label: "Week" },
  { key: "month", label: "Month" },
  { key: "year", label: "Year" },
];

export const METRICS = [
  { key: "amount", label: "Sales (incl. GST)", isMoney: true },
  { key: "units", label: "Units sold" },
  { key: "clients", label: "New clients" },
];

const DAY_MS = 86400000;
const INDIA_OFFSET_MS = 330 * 60 * 1000;
const utcDate = (ymd) => new Date(`${ymd}T00:00:00.000Z`);
const format = (ymd, options) =>
  utcDate(ymd).toLocaleDateString("en-IN", { ...options, timeZone: "UTC" });

/** A period that is over is closed: its target can no longer be changed (the backend checks too). */
export const isPeriodOver = ({ to }) =>
  to < new Date(Date.now() + INDIA_OFFSET_MS).toISOString().slice(0, 10);

/** Who fixed the target and when: "Fixed by Amit Agent on 29 Dec 2026, 10:20 am" */
export const targetSetText = ({ setByName, updatedAt }) => {
  const when = updatedAt
    ? ` on ${new Date(updatedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`
    : "";
  return `Fixed by ${setByName || "—"}${when}`;
};

/** 250000 -> "₹2,50,000" */
export const formatRupees = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

export const formatMetric = (metric, value) =>
  metric.isMoney ? formatRupees(value) : Number(value || 0).toLocaleString("en-IN");

/**
 * Example: { type: "year", from: "2026-04-01" } -> "FY 2026-27"
 *
 * @param {{ type: string, from: string, to: string }} period
 * @returns {string}
 */
export const periodLabel = ({ type, from, to }) => {
  if (type === "day") return format(from, { day: "numeric", month: "short", year: "numeric" });
  if (type === "month") return format(from, { month: "long", year: "numeric" });
  if (type === "year") return `FY ${from.slice(0, 4)}-${to.slice(2, 4)}`;
  const short = { day: "numeric", month: "short" };
  return `${format(from, short)} – ${format(to, short)}`;
};

/**
 * A date inside the previous (-1) or next (1) period.
 *
 * @param {{ from: string, to: string }} period
 * @param {number} direction
 * @returns {string} "YYYY-MM-DD"
 */
export const stepPeriod = ({ from, to }, direction) => {
  const edge = utcDate(direction < 0 ? from : to);
  return new Date(edge.getTime() + direction * DAY_MS).toISOString().slice(0, 10);
};
