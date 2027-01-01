/**
 * useSteadyList(): keeps a list still while somebody works on it.
 *
 * Used by: components/lead/InquiryList.jsx
 */

import { useRef } from "react";

const byIdMap = (leads) => new Map(leads.map((lead) => [lead._id, lead]));

/**
 * The order is taken once (when the list opens) and then kept, and the lead being worked on stays in
 * its place even when it no longer belongs to the list. New leads go on top.
 *
 * @param {object[]} rows The leads that belong to the list now, sorted.
 * @param {object|undefined} currentLead The lead being worked on.
 * @returns {object[]}
 */
export const useSteadyList = (rows, currentLead) => {
  const order = useRef(null);
  const known = new Set(order.current);
  const added = rows.map((lead) => lead._id).filter((id) => !known.has(id));
  if (order.current === null || added.length) order.current = [...added, ...(order.current || [])];

  const current = byIdMap(rows);
  if (currentLead?.stage === "inquiry" && known.has(currentLead._id)) {
    current.set(currentLead._id, currentLead);
  }
  return order.current.map((id) => current.get(id)).filter(Boolean);
};
