/**
 * Follow-up priority: which leads to work on first, and the badge text for each lead.
 *
 * Order (top to bottom):
 *   0  Overdue        — follow-up date before today (oldest first)
 *   1  Due today
 *   2  Awaiting reply — WhatsApp sent, no reply, no follow-up date (longest waiting first)
 *   3  Upcoming       — follow-up date after today (soonest first)
 *   4  Everything else — newest first
 *
 * Mirrors helpers/leadPriority.helper.js in the backend — keep both in sync.
 *
 * Used by: pages/InquiriesPage.jsx, pages/FollowupsPage.jsx, components/followup/TodayFollowups.jsx,
 * components/lead/InquiryCard.jsx
 */

export const BUCKET = { OVERDUE: 0, TODAY: 1, AWAITING: 2, UPCOMING: 3, NONE: 4 };

const DAY_MS = 86400000;

/** Local "YYYY-MM-DD" for a date (the browser's own calendar day). */
export const dayKey = (value = new Date()) => {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const startOfDay = (value) => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
};

const validDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return isNaN(date.getTime()) ? null : date;
};

const shortDate = (date) => date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });

/**
 * Where a lead stands for follow-up today.
 *
 * @param {object} lead
 * @param {Date} [now]
 * @returns {{ bucket: number, date: Date|null, sortTime: number, label: string, tone: string }}
 *   tone is one of "red" | "orange" | "green" | "muted".
 */
export function getFollowupStatus(lead, now = new Date()) {
  const wa = lead?.whatsapp || {};
  const waiting = wa.sent === true && wa.replied !== true;
  const date =
    validDate(lead?.nextFollowUpDate) || (waiting ? validDate(wa.noReply?.fixDate) : null);

  const today = startOfDay(now);
  const tomorrow = new Date(today.getTime() + DAY_MS);

  if (date && date < today) {
    const days = Math.max(1, Math.round((today - startOfDay(date)) / DAY_MS));
    return {
      bucket: BUCKET.OVERDUE,
      date,
      sortTime: date.getTime(),
      label: `Overdue · ${days} day${days > 1 ? "s" : ""}`,
      tone: "red",
    };
  }
  if (date && date < tomorrow) {
    return {
      bucket: BUCKET.TODAY,
      date,
      sortTime: date.getTime(),
      label: "Follow-up today",
      tone: "orange",
    };
  }
  if (!date && waiting) {
    const sent = validDate(wa.sentAt);
    return {
      bucket: BUCKET.AWAITING,
      date: null,
      sortTime: sent ? sent.getTime() : 0,
      label: "WhatsApp sent · awaiting reply",
      tone: "green",
    };
  }
  if (date) {
    return {
      bucket: BUCKET.UPCOMING,
      date,
      sortTime: date.getTime(),
      label: `Next: ${shortDate(date)}`,
      tone: "muted",
    };
  }
  return { bucket: BUCKET.NONE, date: null, sortTime: 0, label: "", tone: "muted" };
}

/**
 * New array of leads sorted by follow-up priority (does not change the input).
 *
 * @param {object[]} leads
 * @param {Date} [now]
 * @returns {object[]}
 */
export function sortByFollowupPriority(leads, now = new Date()) {
  return leads
    .map((lead) => ({ lead, status: getFollowupStatus(lead, now) }))
    .sort((left, right) => {
      if (left.status.bucket !== right.status.bucket)
        return left.status.bucket - right.status.bucket;
      if (left.status.bucket !== BUCKET.NONE && left.status.sortTime !== right.status.sortTime) {
        return left.status.sortTime - right.status.sortTime;
      }
      return new Date(right.lead.createdAt || 0) - new Date(left.lead.createdAt || 0);
    })
    .map(({ lead }) => lead);
}

/**
 * Leads that need a follow-up today (overdue first, then today), ignoring flagged leads.
 *
 * @param {object[]} leads
 * @param {Date} [now]
 * @returns {{ overdue: object[], today: object[] }}
 */
export function getDueFollowups(leads, now = new Date()) {
  const active = leads.filter((lead) => lead.stage !== "flag" && !lead.notInterestedAt);
  const sorted = sortByFollowupPriority(active, now);
  return {
    overdue: sorted.filter((lead) => getFollowupStatus(lead, now).bucket === BUCKET.OVERDUE),
    today: sorted.filter((lead) => getFollowupStatus(lead, now).bucket === BUCKET.TODAY),
  };
}
