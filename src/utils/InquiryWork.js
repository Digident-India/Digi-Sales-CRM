/**
 * What was done on an inquiry, and the lists of the Inquiries page built from it.
 *
 * Used by: pages/InquiriesPage.jsx, context/CrmContext.jsx
 */

import { BUCKET, dayKey, getFollowupStatus } from "./FollowupPriority";
import { getAddedBy } from "./InquiryHelpers";
import { getDaysLeft, EXPIRING_SOON_DAYS, isLeadLocked } from "./LeadLock";

const time = (value) => (value ? new Date(value).getTime() : 0);

/** Time of the last message or call; 0 = never contacted. */
export const getLastContact = (lead) =>
  Math.max(
    lead.whatsapp?.sent ? time(lead.whatsapp.sentAt) || 1 : 0,
    ...(lead.remarkFollowups || []).map((call) => time(call.loggedAt) || 1)
  );

export const isContacted = (lead) => getLastContact(lead) > 0;

export const isContactedToday = (lead) => {
  const lastContact = getLastContact(lead);
  return lastContact > 0 && dayKey(lastContact) === dayKey();
};

/** The day chosen under "call again" is today or already over. */
export const isCallDue = (lead) => getFollowupStatus(lead).bucket <= BUCKET.TODAY;

/** Did this employee add the lead? Older leads only have the name. */
export const isAddedBy = (lead, user) => {
  if (lead.createdBy) return String(lead.createdBy) === String(user?.id ?? user?._id);
  return lead.source === "manual" && Boolean(user?.name) && getAddedBy(lead) === user.name;
};

/** Added by somebody for themselves (not divided by an admin). */
const isOwnLead = (lead) => Boolean(lead.keepWithOwner);

const newestFirst = (first, second) => time(second.createdAt) - time(first.createdAt);
const lastContactFirst = (first, second) => getLastContact(second) - getLastContact(first);

/**
 * The tabs of the Inquiries page, except "Today". Every tab: which leads, their order, and the small
 * filters below it.
 */
export const INQUIRY_TABS = [
  {
    key: "contacted",
    label: "Contacted",
    hint: "Everyone you sent a message or called. The latest contact is on top.",
    test: (lead) => !isLeadLocked(lead) && isContacted(lead),
    sort: lastContactFirst,
    filters: [
      { key: "all", label: "All", test: () => true },
      { key: "today", label: "Today", test: isContactedToday },
      {
        key: "no-call",
        label: "Message sent, no call yet",
        test: (lead) => !lead.remarkFollowups?.length,
      },
      { key: "replied", label: "Replied", test: (lead) => Boolean(lead.whatsapp?.replied) },
      { key: "call-date", label: "Call date set", test: (lead) => Boolean(lead.nextFollowUpDate) },
    ],
  },
  {
    key: "own",
    label: "Added by me",
    adminLabel: "Added by agents",
    hint: "Leads you added yourself. The newest is on top.",
    adminHint: "Leads the agents added themselves. The newest is on top.",
    test: (lead, { user, isAdmin }) =>
      !isLeadLocked(lead) && (isAdmin ? isOwnLead(lead) : isAddedBy(lead, user)),
    sort: newestFirst,
    filters: [
      { key: "all", label: "All", test: () => true },
      { key: "new", label: "Not contacted", test: (lead) => !isContacted(lead) },
      { key: "contacted", label: "Contacted", test: isContacted },
    ],
  },
  {
    key: "new",
    label: "All new leads",
    hint: "Leads nobody has contacted yet.",
    test: (lead) => !isLeadLocked(lead) && !isContacted(lead),
    sort: newestFirst,
    filters: [
      { key: "all", label: "All", test: () => true },
      {
        key: "expiring",
        label: "Contact soon",
        test: (lead, { settings }) => {
          const daysLeft = getDaysLeft(lead, settings);
          return daysLeft !== null && daysLeft <= EXPIRING_SOON_DAYS;
        },
      },
    ],
  },
  {
    key: "locked",
    label: "Not interested",
    hint: "No contact for too long. An admin can open them again.",
    test: isLeadLocked,
    sort: (first, second) => time(second.notInterestedAt) - time(first.notInterestedAt),
    filters: [],
  },
];

/**
 * An agent's work of today.
 *
 * @param {object[]} leads All leads of the agent (every stage).
 * @param {{ leadIds: string[] }|null} dayPlan From the backend.
 * @returns {{ toCall: object[], toContact: object[], done: number, total: number }}
 */
export const getTodayWork = (leads, dayPlan) => {
  const byId = new Map(leads.map((lead) => [lead._id, lead]));
  const planned = (dayPlan?.leadIds || []).map((id) => byId.get(id)).filter(Boolean);
  const toContact = planned.filter(
    (lead) => lead.stage === "inquiry" && !isLeadLocked(lead) && !isContactedToday(lead)
  );
  return {
    toCall: leads
      .filter((lead) => lead.stage === "inquiry" && !isLeadLocked(lead) && isCallDue(lead))
      .sort((first, second) => time(first.nextFollowUpDate) - time(second.nextFollowUpDate)),
    toContact,
    done: planned.length - toContact.length,
    total: planned.length,
  };
};
