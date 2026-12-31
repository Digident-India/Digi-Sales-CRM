/**
 * Screen "inquiries" (stage 1): new leads; send WhatsApp, log calls, move to follow-up, flag,
 * import from Excel.
 *
 * Screen key: "inquiries" (see routes/AppRoutes.jsx)
 * Used by: routes/AppRoutes.jsx
 */

import { useState, useEffect, useMemo } from "react";
import { useCrm } from "../context/CrmContext";
import { leadPolicyService } from "../backend/ApiService";
import { useLeadPolicy } from "../hooks/UseLeadPolicy";
import ExcelModal from "../components/lead/ExcelModal";
import WhatsappNoReplyModal from "../components/lead/WhatsappNoReplyModal";
import FollowupModal from "../components/followup/RemarkFollowupModal";
import MoveToFollowupModal from "../components/followup/MoveToFollowupModal";
import FlagModal from "../components/lead/FlagModal";
import RequestContactModal from "../components/lead/RequestContactModal";
import { showError, showToast } from "../components/ui/Alert";
import { getRemarkProgress } from "../utils/InquiryHelpers";
import { InquiryCard } from "../components/lead/InquiryCard";
import { InquiryList } from "../components/lead/InquiryList";
import { TeamToday } from "../components/lead/TeamToday";
import { TodayWork } from "../components/lead/TodayWork";
import { sortByFollowupPriority } from "../utils/FollowupPriority";
import { INQUIRY_TABS } from "../utils/InquiryWork";

const TODAY = "today";
const NEW = "new";
// An agent starts with the work of today; everybody else with the new leads
const OTHER_TABS = [...INQUIRY_TABS].sort((first) => (first.key === NEW ? -1 : 0));

const matchesSearch = (lead, text) =>
  [lead.doctorName, lead.clinicName, lead.city, lead.enquiry, lead.contact]
    .join(" ")
    .toLowerCase()
    .includes(text);

export default function InquiriesPage() {
  const {
    leads,
    search,
    pushToFollowup,
    pushToFlag,
    loading,
    updateWhatsapp,
    addRemarkFollowup, // ← was addFollowup — this is the fix that separates Remark from pre-sale
    user,
    isAdmin,
    isAgent,
    todayWork,
    addMoreToday,
    refetch,
    justAddedIds,
  } = useCrm();

  const [showImport, setShowImport] = useState(false);
  const [noReplyTarget, setNoReplyTarget] = useState(null);
  const [followupTarget, setFollowupTarget] = useState(null); // lead._id (Remark modal)
  const [actionFollowupTarget, setActionFollowupTarget] = useState(null);
  const [flagTarget, setFlagTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [contactTarget, setContactTarget] = useState(null); // locked lead to ask permission for
  const [tabKey, setTabKey] = useState(isAgent ? TODAY : NEW);
  const [filterKey, setFilterKey] = useState("all");
  const [agentId, setAgentId] = useState(""); // admin: only the leads of this agent
  const [currentId, setCurrentId] = useState(null); // the lead worked on last keeps its place
  const { policy, reload: reloadPolicy } = useLeadPolicy();
  const settings = policy?.settings;
  const myWork = !isAdmin && !isAgent && policy?.agents[0];

  const inquiries = useMemo(
    () =>
      leads.filter(
        (lead) => lead.stage === "inquiry" && (!agentId || lead.assignedEmployee === agentId)
      ),
    [leads, agentId]
  );
  const lists = useMemo(
    () =>
      Object.fromEntries(
        INQUIRY_TABS.map((tab) => [
          tab.key,
          inquiries.filter((lead) => tab.test(lead, { user, isAdmin })).sort(tab.sort),
        ])
      ),
    [inquiries, user, isAdmin]
  );

  const searchText = search.trim().toLowerCase();
  const tab = INQUIRY_TABS.find(({ key }) => key === tabKey); // undefined = Today
  const filter = tab?.filters.find(({ key }) => key === filterKey);
  const isToday = !tab && !searchText;
  const rows = searchText
    ? sortByFollowupPriority(inquiries.filter((lead) => matchesSearch(lead, searchText)))
    : (lists[tabKey] || []).filter((lead) => !filter || filter.test(lead, { settings }));
  const currentLead = leads.find((lead) => lead._id === currentId);

  const tabs = [
    ...(isAgent
      ? [
          {
            key: TODAY,
            label: "Today",
            count: todayWork.toCall.length + todayWork.toContact.length,
          },
        ]
      : []),
    ...(isAgent ? INQUIRY_TABS : OTHER_TABS).map(({ key, label, adminLabel }) => ({
      key,
      label: (isAdmin && adminLabel) || label,
      count: lists[key].length,
    })),
  ];
  const total = isToday ? tabs[0].count : rows.length;

  const openTab = (key) => {
    setTabKey(key);
    setFilterKey("all");
    setCurrentId(null);
  };

  // A lead that was just added is on top of "Added by me"
  useEffect(() => {
    if (!justAddedIds.length) return;
    setTabKey("own");
    setFilterKey("all");
    setCurrentId(null);
  }, [justAddedIds]);

  // Guards a lead's WhatsApp fields against overlapping requests: a rapid
  // double-click otherwise fires two concurrent PATCHes for the same
  // document, and the second one is rejected by the backend's optimistic
  // version check ("No matching document found ... version N").
  const [pendingWhatsapp, setPendingWhatsapp] = useState(() => new Set());
  const isWhatsappPending = (id) => pendingWhatsapp.has(id);

  async function withWhatsappGuard(id, callback) {
    if (pendingWhatsapp.has(id)) return;
    setPendingWhatsapp((prev) => new Set(prev).add(id));
    try {
      await callback();
    } finally {
      setPendingWhatsapp((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  async function toggleSent(id, checked) {
    await withWhatsappGuard(id, async () => {
      try {
        await updateWhatsapp(id, { sent: checked });
        setCurrentId(id);
      } catch (error) {
        showError(error.message || "Couldn't update WhatsApp status");
      }
    });
  }

  async function handleRepliedChange(id, checked) {
    if (checked) {
      await withWhatsappGuard(id, async () => {
        try {
          await updateWhatsapp(id, { replied: true, noReply: null });
          setCurrentId(id);
        } catch (error) {
          showError(error.message || "Couldn't update WhatsApp status");
        }
      });
    } else {
      setNoReplyTarget(id);
    }
  }

  async function saveNoReply({ reason, fixDate }) {
    try {
      await updateWhatsapp(noReplyTarget, { replied: false, noReply: { reason, fixDate } });
      setNoReplyTarget(null);
    } catch (error) {
      showError(error.message || "Couldn't save no-reply info");
    }
  }

  // Now calls POST /leads/:id/remark-followup via addRemarkFollowup.
  // Writes ONLY to lead.remarkFollowups — never touches preSaleFollowups.
  async function saveFollowup({ callStatus, reason, nextCallDate }) {
    await addRemarkFollowup(followupTarget, { callStatus, reason, nextCallDate });
    setCurrentId(followupTarget);
    setFollowupTarget(null);
  }

  async function confirmActionFollowup({ reason }) {
    try {
      await pushToFollowup(actionFollowupTarget, reason);
      setActionFollowupTarget(null);
      showToast("success", "Moved to Follow-up"); // stay here, so the agent can go on
    } catch (error) {
      showError(error.message || "Couldn't move this lead to Follow-ups");
    }
  }

  async function confirmFlag({ reason }) {
    try {
      await pushToFlag(flagTarget, reason);
      setFlagTarget(null);
      showToast("success", "Moved to Flagged");
    } catch (error) {
      showError(error.message || "Couldn't flag this lead");
    }
  }

  async function decideContact(lead, isAllowed) {
    setBusyId(lead._id);
    try {
      await leadPolicyService.decide([lead._id], isAllowed);
      showToast("success", isAllowed ? "Contact allowed" : "Request refused");
      await Promise.all([refetch(), reloadPolicy()]);
    } catch (error) {
      showError(error.message);
    } finally {
      setBusyId(null);
    }
  }

  async function sendContactRequest(reason) {
    await leadPolicyService.requestContact(contactTarget._id, reason);
    setContactTarget(null);
    showToast("success", "Request sent to the admin");
    await refetch();
  }

  async function addMore() {
    try {
      const before = todayWork.total;
      const plan = await addMoreToday();
      await refetch();
      if (plan.leadIds.length <= before) showToast("info", "There are no more new leads right now");
    } catch (error) {
      showError(error.message || "Couldn't add more leads");
    }
  }

  const renderCard = (lead, isLeaving) => (
    <InquiryCard
      key={lead._id}
      lead={lead}
      isLeaving={isLeaving}
      onNext={() => setCurrentId(null)}
      waPending={isWhatsappPending(lead._id)}
      onToggleSent={(checked) => toggleSent(lead._id, checked)}
      onRepliedChange={(checked) => handleRepliedChange(lead._id, checked)}
      onLogCall={() => setFollowupTarget(lead._id)}
      onMoveToFollowup={() => setActionFollowupTarget(lead._id)}
      onFlag={() => setFlagTarget(lead._id)}
      policy={settings}
      isAdmin={isAdmin}
      isBusy={busyId === lead._id}
      onRequestContact={() => setContactTarget(lead)}
      onDecideContact={(isAllowed) => decideContact(lead, isAllowed)}
    />
  );

  const noReplyLead = leads.find((lead) => lead._id === noReplyTarget);
  const followupLead = leads.find((lead) => lead._id === followupTarget);

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <span className="stage-badge badge-orange">Stage 1 of 3</span>
          <h2 className="page-title">New Inquiries</h2>
          <p className="page-sub">
            Every new lead starts here. Send a WhatsApp message, log each call you make, then move
            the lead to Follow-up (interested) or Flag it (wrong number / bad info).
          </p>
        </div>
        <div className="inq-header-tools">
          <button
            onClick={() => setShowImport(true)}
            className="btn btn-ghost btn-sm inq-import"
            title="Upload an Excel file to add many leads at once"
            style={{ letterSpacing: ".07em" }}
            onMouseEnter={(event) => {
              event.currentTarget.style.borderColor = "var(--orange-ring)";
              event.currentTarget.style.color = "var(--orange)";
            }}
            onMouseLeave={(event) => {
              event.currentTarget.style.borderColor = "var(--border-mid)";
              event.currentTarget.style.color = "var(--text-muted)";
            }}
          >
            ↑ Import from Excel
          </button>
          <div className="page-count">
            <div className="page-count-num" style={{ color: "var(--orange)" }}>
              {total}
            </div>
            <div className="page-count-label">{isToday ? "Left today" : "Inquiries"}</div>
          </div>
        </div>
      </div>

      {isAdmin && <TeamToday agentId={agentId} onChoose={setAgentId} />}

      {searchText ? (
        <p className="tg-note">
          Search result from all inquiries. Clear the search box to go back to your list.
        </p>
      ) : (
        <>
          <div className="inq-tabs" role="tablist">
            {tabs.map(({ key, label, count }) => (
              <button
                key={key}
                role="tab"
                aria-selected={key === tabKey}
                className={`inq-tab${key === tabKey ? " is-active" : ""}`}
                onClick={() => openTab(key)}
              >
                {label} <span className="inq-tab-count">{count}</span>
              </button>
            ))}
          </div>
          {tab && <p className="tg-note inq-hint">{(isAdmin && tab.adminHint) || tab.hint}</p>}
          {tab?.filters.length > 0 && (
            <div className="so-tools">
              {tab.filters.map(({ key, label, test }) => (
                <button
                  key={key}
                  className={`inq-chip${filterKey === key ? " orange" : ""}`}
                  aria-pressed={filterKey === key}
                  onClick={() => {
                    setFilterKey(key);
                    setCurrentId(null);
                  }}
                >
                  {label} ({lists[tabKey].filter((lead) => test(lead, { settings })).length})
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {settings?.enabled && myWork && tabKey === NEW && (
        <p className="tg-note">
          Contact about <b>{myWork.perDay} inquiries a day</b> to keep them. An inquiry without
          contact for {settings.inactiveDays} days becomes Not interested.
          {myWork.waiting > 0 && ` For ${myWork.waiting} more the timer has not started yet.`}
        </p>
      )}

      {loading && leads.length === 0 ? (
        <div className="so-empty">Loading your inquiries…</div>
      ) : isToday ? (
        <TodayWork
          work={todayWork}
          currentLead={currentLead}
          renderCard={renderCard}
          onMore={addMore}
        />
      ) : (
        <InquiryList
          key={`${tabKey}/${filterKey}/${agentId}/${searchText}`}
          leads={rows}
          currentLead={currentLead}
          renderCard={renderCard}
          emptyText={
            searchText
              ? "No inquiries match your search. Try a different name, city or phone number."
              : "No inquiries in this list."
          }
        />
      )}

      {showImport && <ExcelModal onClose={() => setShowImport(false)} />}

      {noReplyTarget && (
        <WhatsappNoReplyModal
          initial={noReplyLead?.whatsapp?.noReply}
          onClose={() => setNoReplyTarget(null)}
          onSave={saveNoReply}
        />
      )}

      {followupTarget && (
        <FollowupModal
          progress={followupLead ? getRemarkProgress(followupLead) : null}
          onClose={() => setFollowupTarget(null)}
          onSave={saveFollowup}
        />
      )}

      {actionFollowupTarget && (
        <MoveToFollowupModal
          onClose={() => setActionFollowupTarget(null)}
          onConfirm={confirmActionFollowup}
        />
      )}

      {contactTarget && (
        <RequestContactModal
          lead={contactTarget}
          onClose={() => setContactTarget(null)}
          onSend={sendContactRequest}
        />
      )}

      {flagTarget && <FlagModal onClose={() => setFlagTarget(null)} onConfirm={confirmFlag} />}
    </div>
  );
}
