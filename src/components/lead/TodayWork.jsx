/**
 * "Today" tab of an agent: progress, customers to call back, and today's new leads.
 *
 * Used by: pages/InquiriesPage.jsx
 */

import { useState } from "react";
import { ProgressBar } from "../ui/ProgressBar";
import { InquiryList } from "./InquiryList";

/**
 * @param {object} props
 * @param {{ toCall: object[], toContact: object[], done: number, total: number }} props.work
 * @param {object} [props.currentLead]
 * @param {(lead: object, isLeaving: boolean) => JSX.Element} props.renderCard
 * @param {() => Promise<void>} props.onMore Adds a few more leads to today's list.
 */
export function TodayWork({ work, currentLead, renderCard, onMore }) {
  const [isAdding, setIsAdding] = useState(false);
  const { toCall, toContact, done, total } = work;

  const handleMore = async () => {
    setIsAdding(true);
    try {
      await onMore();
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <>
      <div className="tg-panel day-panel">
        <div className="day-head">
          <div className="day-count">
            <b>{done}</b> of {total} new leads done
          </div>
          <div className={`day-calls${toCall.length ? " is-due" : ""}`}>
            {toCall.length ? `${toCall.length} to call back today` : "No call backs left"}
          </div>
        </div>
        <ProgressBar done={done} total={total} />
        <p className="tg-note day-note">
          Always start with the card on top. After a message or a call it moves to Contacted and the
          next lead comes up.
        </p>
      </div>

      <InquiryList
        heading="Call back today"
        leads={toCall}
        currentLead={currentLead}
        renderCard={renderCard}
      />
      <InquiryList
        heading="New leads for today"
        leads={toContact}
        // Called now and to be called again today: it moves up to the call backs at once
        currentLead={toCall.includes(currentLead) ? undefined : currentLead}
        renderCard={renderCard}
        emptyText={
          total > 0 ? "Well done! All new leads of today are done." : "No new leads for today."
        }
      />
      {total > 0 && toContact.length === 0 && (
        <div className="day-more">
          <button className="btn btn-primary" onClick={handleMore} disabled={isAdding}>
            {isAdding ? "Adding..." : "+ Give me 10 more leads"}
          </button>
        </div>
      )}
    </>
  );
}
