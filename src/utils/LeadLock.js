/**
 * State of the "no contact for 30 days" rule for one inquiry, and the filters of the Inquiries page.
 * The rule itself runs in the backend (services/leadPolicy.service.js); this only reads its result.
 *
 * Used by: pages/InquiriesPage.jsx, components/lead/InquiryCard.jsx, components/lead/LeadTimer.jsx,
 * components/lead/LockedNotice.jsx
 */

const DAY_MS = 86400000;
export const EXPIRING_SOON_DAYS = 7;

export const isLeadLocked = (lead) => Boolean(lead?.notInterestedAt);

const time = (value) => (value ? new Date(value).getTime() : 0);
const latest = (entries, field) =>
  Math.max(0, ...(entries || []).map((entry) => time(entry[field])));

/**
 * Days left before the lead is locked. null = no countdown (locked, waiting for its turn, or a
 * next call is planned).
 *
 * Example: timer started 1 Dec, last call 10 Dec, rule 30 days, today 20 Dec -> 20.
 *
 * @param {object} lead
 * @param {{ enabled: boolean, inactiveDays: number }|null} settings
 * @param {number} [now] Milliseconds.
 * @returns {number|null}
 */
export const getDaysLeft = (lead, settings, now = Date.now()) => {
  if (!settings?.enabled || isLeadLocked(lead) || !lead.activeSince) return null;
  const nextCall = Math.max(
    latest(lead.remarkFollowups, "nextCallDate"),
    latest(lead.preSaleFollowups, "nextCallDate"),
    time(lead.whatsapp?.noReply?.fixDate)
  );
  if (nextCall >= now) return null;
  const lastContact = Math.max(
    time(lead.activeSince),
    time(lead.lastTouchedAt),
    time(lead.whatsapp?.sentAt),
    latest(lead.remarkFollowups, "loggedAt"),
    latest(lead.preSaleFollowups, "loggedAt")
  );
  return Math.max(0, Math.ceil((lastContact + settings.inactiveDays * DAY_MS - now) / DAY_MS));
};

export const LEAD_FILTERS = [
  { key: "open", label: "Open", test: (lead) => !isLeadLocked(lead) },
  {
    key: "expiring",
    label: "Contact soon",
    test: (lead, settings) => {
      const daysLeft = getDaysLeft(lead, settings);
      return daysLeft !== null && daysLeft <= EXPIRING_SOON_DAYS;
    },
  },
  { key: "locked", label: "Not interested", test: isLeadLocked },
];
