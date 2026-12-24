# Follow-up priority + daily reminders

## Lead order (Inquiries and Follow-ups pages, and the API list)
1. Overdue: follow-up date already passed (oldest first)
2. Due today
3. WhatsApp sent, no reply yet, no follow-up date (longest waiting first)
4. Upcoming follow-up date (soonest first)
5. Everything else (newest first)

"Follow-up date" means the next call date of the most recently logged call or touch.
If that is empty, and the doctor has not replied, the WhatsApp no-reply "fix date" is used.
Each card shows a badge: "Overdue · 2 days", "Follow-up today", "WhatsApp sent · awaiting reply" or "Next: 21 Dec".

## Reminders
- CRM header: a bell shows how many follow-ups are due today or overdue. The count is red when any are overdue.
- Once per user per day, the "Today's follow-ups" pop-up opens by itself. Clicking a row opens that lead.
- "Turn on desktop reminders" turns on browser notifications.
- Backend: every day at 9:00 AM IST, each agent gets one notification listing their follow-ups for today.
  Admins and Super Admins get a team summary. These use the existing Notification model and the "newNotification" socket event.

## Bugs fixed along the way
- nextFollowUpDate used the smallest date ever logged, so leads kept an old past date.
  It now uses the latest logged entry. The save hook also re-sorted the touch history, which broke round/touch numbering.
  Existing leads are corrected automatically once when the server starts (look for "Follow-up backfill" in the logs).
- WhatsApp "replied" was never saved because it was missing from the schema. Added `replied` and `repliedAt`.
  "undo" on Mark Sent now also clears sentAt and replied.

## Files
Backend:  src/helpers/leadPriority.helper.js (new), src/config/cron/followupReminder.js (new),
          src/models/manage/dentalLead.js, src/services/lead.service.js, server.js
Frontend: src/utils/FollowupPriority.js (new), src/components/followup/TodayFollowups.jsx (new),
          src/components/lead/FollowupBadge.jsx (new), src/components/lead/InquiryCard.jsx,
          src/components/layout/Header.jsx, src/routes/AppRoutes.jsx,
          src/pages/InquiriesPage.jsx, src/pages/FollowupsPage.jsx, src/index.css
