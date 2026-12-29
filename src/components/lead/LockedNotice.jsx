/**
 * Replaces the actions of a "Not interested" inquiry: the notice, and the permission request
 * (agent) or the decision (admin).
 *
 * Used by: components/lead/InquiryCard.jsx
 */

import { Lock } from "lucide-react";
import { formatDate } from "../../utils/InquiryHelpers";

const requestText = ({ status, requestedByName, reason, decidedByName, note }) => {
  if (status === "pending") return `Permission asked by ${requestedByName}: “${reason}”`;
  if (status === "rejected")
    return `Permission refused by ${decidedByName}${note ? `: “${note}”` : ""}`;
  return "";
};

export function LockedNotice({ lead, isAdmin, isBusy, onRequest, onDecide }) {
  const request = lead.contactRequest || {};
  const isPending = request.status === "pending";
  const text = requestText(request);
  return (
    <div className="lock-notice">
      <div>
        <b>
          <Lock size={13} /> Not interested since {formatDate(lead.notInterestedAt)}
        </b>
        <p>
          Nobody contacted this customer in time.{" "}
          {isAdmin
            ? "Allow contact to open it again for the agent."
            : "To contact this customer you need permission from an admin."}
        </p>
        {text && <p className="lock-request">{text}</p>}
      </div>
      <div className="so-row-actions">
        {isAdmin && (
          <button className="inq-chip green" disabled={isBusy} onClick={() => onDecide(true)}>
            Allow contact
          </button>
        )}
        {isAdmin && isPending && (
          <button className="inq-chip red" disabled={isBusy} onClick={() => onDecide(false)}>
            Refuse
          </button>
        )}
        {!isAdmin && (
          <button className="inq-chip orange" disabled={isBusy || isPending} onClick={onRequest}>
            {isPending ? "Waiting for admin" : "Ask for permission"}
          </button>
        )}
      </div>
    </div>
  );
}
