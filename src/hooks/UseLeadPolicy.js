/**
 * useLeadPolicy(): settings and workload of the "no contact for 30 days" rule.
 *
 * Used by: pages/InquiriesPage.jsx, pages/LeadRulesPage.jsx
 * API: leadPolicyService.getOverview
 */

import { useCallback, useEffect, useState } from "react";
import { leadPolicyService } from "../backend/ApiService.js";

/**
 * @returns {{ policy: { settings: object, agents: object[] }|null, error: string,
 *   setPolicy: Function, reload: () => Promise<void> }}
 */
export const useLeadPolicy = () => {
  const [policy, setPolicy] = useState(null);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    try {
      setPolicy((await leadPolicyService.getOverview()).data);
      setError("");
    } catch (loadError) {
      setError(loadError.message);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { policy, error, setPolicy, reload };
};
