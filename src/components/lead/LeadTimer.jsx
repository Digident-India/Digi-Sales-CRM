/**
 * Small badge: how many days are left to contact this inquiry.
 *
 * Used by: components/lead/InquiryCard.jsx
 */

import { EXPIRING_SOON_DAYS, getDaysLeft } from "../../utils/LeadLock.js";

export function LeadTimer({ lead, settings }) {
  const daysLeft = getDaysLeft(lead, settings);
  if (daysLeft === null) return null;
  const tone = daysLeft <= EXPIRING_SOON_DAYS ? "red" : "";
  return (
    <span className={`fu-badge ${tone}`} title="Without contact it becomes Not interested">
      {daysLeft === 0 ? "Contact today" : `${daysLeft} days left to contact`}
    </span>
  );
}
