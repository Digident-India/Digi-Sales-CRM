/**
 * Admin: what every agent did today. A click on an agent shows only the leads of that agent.
 *
 * Used by: pages/InquiriesPage.jsx
 * API: leadPolicyService.getTeamToday
 */

import { useEffect, useState } from "react";
import { leadPolicyService } from "../../backend/ApiService.js";
import { ProgressBar } from "../ui/ProgressBar";

const REFRESH_MS = 60000;

/**
 * @param {object} props
 * @param {string} props.agentId Chosen agent, "" = everyone.
 * @param {(agentId: string) => void} props.onChoose
 */
export function TeamToday({ agentId, onChoose }) {
  const [team, setTeam] = useState(null);

  useEffect(() => {
    const load = () =>
      leadPolicyService
        .getTeamToday()
        .then((response) => setTeam(response.data))
        .catch(() => {}); // an extra; the lead list below works without it
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  if (!team?.agents.length) return null;
  return (
    <section className="team-day">
      <h3 className="tg-heading">Team today</h3>
      <div className="tg-glance">
        {team.agents.map((agent) => {
          const isChosen = agent.employeeId === agentId;
          return (
            <button
              key={agent.employeeId}
              className={`tg-card team-card${isChosen ? " is-chosen" : ""}`}
              aria-pressed={isChosen}
              onClick={() => onChoose(isChosen ? "" : agent.employeeId)}
              title={isChosen ? "Show everyone's leads" : `Show only the leads of ${agent.name}`}
            >
              <span className="day-head">
                <b className="team-name">{agent.name}</b>
                <span>
                  {agent.hasOpened
                    ? `${agent.done} of ${agent.total} new leads done`
                    : "Not started today"}
                </span>
              </span>
              <ProgressBar done={agent.done} total={agent.total} />
              <span className="tg-card-note">
                {agent.messages} messages · {agent.calls} calls · {agent.added} leads added
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
