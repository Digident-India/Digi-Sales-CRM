/**
 * "Today's follow-ups" bell for the header + pop-up list of leads to call today.
 *
 * - The bell shows how many follow-ups are due today or overdue (red dot when any are overdue).
 * - The pop-up opens by itself once a day per user (first time the CRM loads that day) so nobody
 *   forgets a follow-up date; it can be reopened any time from the bell.
 * - If the user allows browser notifications, a desktop notification is shown too.
 * - Agents only see their own leads (the backend already scopes `leads`); admins see everyone's,
 *   with the agent name on each row.
 *
 * Used by: components/layout/Header.jsx
 */

import { useEffect, useMemo, useState } from "react";
import { useCrm } from "../../context/CrmContext";
import { dayKey, getDueFollowups, getFollowupStatus } from "../../utils/FollowupPriority";

const STAGE_LABEL = { inquiry: "Inquiry", followup: "Follow-up", client: "Client" };
const STAGE_PAGE = { inquiry: "inquiries", followup: "followups", client: "clients" };
const RECHECK_MS = 600000; // re-evaluate every 10 min (catches midnight rollover)
const MAX_BADGE = 99;

const canNotify = () => typeof window !== "undefined" && "Notification" in window;

function showDesktopNotification(total, overdue) {
  if (!canNotify() || Notification.permission !== "granted") return;
  try {
    new Notification("Today's follow-ups", {
      body:
        `You have ${total} follow-up${total > 1 ? "s" : ""} to do today` +
        (overdue ? ` (${overdue} overdue).` : "."),
      icon: "/logo.svg",
      tag: "crm-followups-today",
    });
  } catch {
    // some browsers (mobile) only allow notifications from a service worker — ignore
  }
}

export default function TodayFollowups({ onNav }) {
  const { leads, user, isAdmin, loading } = useCrm();
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [permission, setPermission] = useState(() =>
    canNotify() ? Notification.permission : "denied"
  );

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), RECHECK_MS);
    return () => clearInterval(timer);
  }, []);

  const { overdue, today } = useMemo(() => getDueFollowups(leads, now), [leads, now]);
  const total = overdue.length + today.length;

  // Auto-open once per user per day
  const today_ = dayKey(now);
  useEffect(() => {
    if (loading || !user || total === 0) return;
    const key = `crm_fu_alert_${user.email || user._id || "me"}_${today_}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {
      // storage blocked — still show it
    }
    setOpen(true);
    showDesktopNotification(total, overdue.length);
  }, [loading, user, total, overdue.length, today_]);

  async function enableDesktop() {
    if (!canNotify()) return;
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") showDesktopNotification(total, overdue.length);
  }

  function openLead(lead) {
    setOpen(false);
    if (!onNav) return;
    if (lead.stage === "client") onNav("client-profile", lead._id);
    else onNav(STAGE_PAGE[lead.stage] || "inquiries");
  }

  const rows = [...overdue, ...today];

  return (
    <>
      <button
        className="theme-btn tfu-bell"
        onClick={() => setOpen(true)}
        title={total ? `${total} follow-up(s) due today` : "No follow-ups due today"}
      >
        <svg
          width="15"
          height="15"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"
          />
          <path strokeLinecap="round" strokeLinejoin="round" d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {total > 0 && (
          <span className={`tfu-count${overdue.length ? " red" : ""}`}>
            {total > MAX_BADGE ? `${MAX_BADGE}+` : total}
          </span>
        )}
      </button>

      {open && (
        <div className="tfu-overlay" onClick={() => setOpen(false)}>
          <div className="tfu-box" onClick={(event) => event.stopPropagation()}>
            <div className="tfu-head">
              <div>
                <h3 className="tfu-title">🔔 Today's follow-ups</h3>
                <p className="tfu-sub">
                  {total === 0
                    ? "Nothing due today. 🎉"
                    : `${today.length} due today` +
                      (overdue.length ? ` · ${overdue.length} overdue (missed earlier)` : "")}
                </p>
              </div>
              <button className="tfu-x" onClick={() => setOpen(false)} title="Close">
                ✕
              </button>
            </div>

            {rows.length > 0 && (
              <div className="tfu-list">
                {rows.map((lead) => {
                  const status = getFollowupStatus(lead, now);
                  return (
                    <button key={lead._id} className="tfu-row" onClick={() => openLead(lead)}>
                      <div className="tfu-main">
                        <div className="tfu-name">{lead.doctorName || lead.clinicName || "—"}</div>
                        <div className="tfu-meta">
                          {[
                            lead.clinicName && lead.doctorName ? lead.clinicName : "",
                            lead.city,
                            lead.contact,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                          {isAdmin && lead.assignedAgent ? ` · ${lead.assignedAgent}` : ""}
                        </div>
                      </div>
                      <span className="tfu-stage">{STAGE_LABEL[lead.stage] || lead.stage}</span>
                      <span className={`fu-badge ${status.tone}`}>{status.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="tfu-foot">
              {canNotify() && permission === "default" && (
                <button className="inq-chip" onClick={enableDesktop}>
                  Turn on desktop reminders
                </button>
              )}
              <button className="btn btn-primary" onClick={() => setOpen(false)}>
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
