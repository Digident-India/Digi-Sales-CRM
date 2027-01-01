/**
 * A list of inquiry cards that does not move while the agent works, with page buttons.
 *
 * Give it a new key when another list has to be shown (tab, filter or search changed).
 *
 * Used by: pages/InquiriesPage.jsx, components/lead/TodayWork.jsx
 */

import { useState } from "react";
import { useSteadyList } from "../../hooks/UseSteadyList";
import { PaginationBar } from "../ui/PaginationBar";

const PAGE_SIZE = 50;

/**
 * @param {object} props
 * @param {object[]} props.leads Sorted leads.
 * @param {object} [props.currentLead] The lead being worked on; it keeps its place.
 * @param {(lead: object, isLeaving: boolean) => JSX.Element} props.renderCard isLeaving = finished
 *   here; it is gone as soon as the agent works on the next lead.
 * @param {string} [props.heading]
 * @param {string} [props.emptyText] Without it an empty list shows nothing at all.
 */
export function InquiryList({ leads, currentLead, renderCard, heading, emptyText }) {
  const [page, setPage] = useState(1);
  const rows = useSteadyList(leads, currentLead);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  if (rows.length === 0 && !emptyText) return null;

  const belongs = new Set(leads.map((lead) => lead._id));
  const pager = (
    <PaginationBar
      page={safePage}
      totalPages={totalPages}
      totalCount={rows.length}
      onPrev={() => setPage(safePage - 1)}
      onNext={() => setPage(safePage + 1)}
    />
  );
  return (
    <>
      {heading && (
        <h3 className="tg-heading">
          {heading} ({leads.length})
        </h3>
      )}
      {rows.length === 0 && <div className="so-empty">{emptyText}</div>}
      {pager}
      <div className="inq-list">
        {rows
          .slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
          .map((lead) => renderCard(lead, !belongs.has(lead._id)))}
      </div>
      {pager}
    </>
  );
}
