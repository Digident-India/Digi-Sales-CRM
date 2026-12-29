/**
 * Pop-up: an employee asks an admin for permission to contact a "Not interested" customer.
 *
 * Used by: pages/InquiriesPage.jsx
 */

import { useState } from "react";
import { Lock } from "lucide-react";
import { CnModal, FieldLabel, GhostBtn, PrimaryBtn } from "../creditnote/CreditNoteUi.jsx";

const MIN_REASON_LENGTH = 3;

export default function RequestContactModal({ lead, onClose, onSend }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);

  const handleSend = async () => {
    setIsSending(true);
    try {
      await onSend(reason.trim());
    } catch (sendError) {
      setError(sendError.message);
      setIsSending(false);
    }
  };

  return (
    <CnModal
      title="Ask for permission"
      subtitle={lead.doctorName || lead.clinicName}
      icon={Lock}
      width={440}
      onClose={onClose}
      footer={
        <>
          <GhostBtn onClick={onClose} disabled={isSending}>
            Close
          </GhostBtn>
          <PrimaryBtn
            onClick={handleSend}
            disabled={isSending || reason.trim().length < MIN_REASON_LENGTH}
          >
            {isSending ? "Sending..." : "Send request"}
          </PrimaryBtn>
        </>
      }
    >
      <label>
        <FieldLabel>Why do you want to contact this customer?</FieldLabel>
        <textarea
          className="input"
          rows={3}
          maxLength={300}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      {error && (
        <div className="so-error" role="alert">
          {error}
        </div>
      )}
    </CnModal>
  );
}
