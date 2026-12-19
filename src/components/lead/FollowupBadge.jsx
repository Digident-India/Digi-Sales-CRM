/**
 * Small coloured badge showing a lead's follow-up state ("Overdue · 2 days", "Follow-up today",
 * "WhatsApp sent · awaiting reply", "Next: 21 Dec"). Renders nothing when there is no state.
 *
 * Used by: components/lead/InquiryCard.jsx, pages/FollowupsPage.jsx
 */

import { getFollowupStatus } from "../../utils/FollowupPriority";

export function FollowupBadge({ lead }) {
  const status = getFollowupStatus(lead);
  if (!status.label) return null;
  return (
    <span className={`fu-badge ${status.tone}`} title="Leads are sorted by this: overdue first">
      {status.label}
    </span>
  );
}
