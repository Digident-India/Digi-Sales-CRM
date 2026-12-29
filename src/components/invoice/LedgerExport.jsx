/**
 * "Ledger" button + dialog that downloads the monthly or yearly sales ledger (PDF with GST details).
 *
 * Yearly means the financial year: 1 April to 31 March.
 *
 * Used by: pages/InvoiceListPage.jsx
 */

import { useState } from "react";
import { FileText, Loader2 } from "lucide-react";
import { showAlert, showError } from "../ui/Alert";
import { CnModal, FieldLabel, GhostBtn, PrimaryBtn } from "../creditnote/CreditNoteUi.jsx";
import { MONTH_NAMES, getFinancialYear, getFinancialYearLabel } from "../../utils/LedgerFigures.js";
import { generateLedgerPdf } from "../../utils/LedgerPdf.js";

const YEARS_SHOWN = 5;
const LEDGER_MODES = [
  { key: "monthly", label: "Monthly" },
  { key: "yearly", label: "Yearly" },
];

const getLedgerContents = (isYearly) => [
  {
    label: "Summary",
    text: "Invoices, net value (before GST), GST, gross value (after GST), received, balance due",
  },
  {
    label: "Ledger",
    text: "Every invoice with customer GSTIN, discount, net value, GST, gross value, paid and balance",
  },
  ...(isYearly ? [{ label: "Months", text: "Month-wise totals for April to March" }] : []),
  { label: "GST", text: "Rate-wise (IGST / CGST / SGST), B2B vs B2C and HSN-wise summary" },
];

/** The server only knows calendar years, so both are loaded and cut to 1 April - 31 March. */
const fetchFinancialYear = async (fetchInvoices, startYear) => {
  const parts = await Promise.all([
    fetchInvoices(null, startYear),
    fetchInvoices(null, startYear + 1),
  ]);
  return parts
    .flat()
    .filter((invoice) => invoice && getFinancialYear(invoice.invoiceDate) === startYear);
};

export default function LedgerExport({ fetchInvoices }) {
  const currentYear = new Date().getFullYear();
  const currentFinancialYear = getFinancialYear(new Date());
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState("monthly");
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(currentYear);
  const [financialYear, setFinancialYear] = useState(currentFinancialYear);
  const [isGenerating, setIsGenerating] = useState(false);

  const isYearly = mode === "yearly";
  const yearOptions = Array.from({ length: YEARS_SHOWN }, (_, offset) =>
    isYearly ? currentFinancialYear - offset : currentYear - offset
  );
  const financialYearPeriod = `1 April ${financialYear} - 31 March ${financialYear + 1}`;
  const monthLabel = `${MONTH_NAMES[month - 1]} ${year}`;

  const handleClose = () => {
    if (!isGenerating) setIsOpen(false);
  };

  const handleDownload = async () => {
    setIsGenerating(true);
    try {
      const invoices = isYearly
        ? await fetchFinancialYear(fetchInvoices, financialYear)
        : await fetchInvoices(month, year);
      if (!invoices?.length) {
        const period = isYearly ? financialYearPeriod : monthLabel;
        showAlert("No invoices found", `No invoices found for ${period}.`, "info");
        return;
      }
      await generateLedgerPdf(invoices, isYearly ? null : month, isYearly ? financialYear : year);
      setIsOpen(false);
    } catch (error) {
      showError(`Ledger download failed: ${error.message}`);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <>
      <button type="button" className="ledger-trigger" onClick={() => setIsOpen(true)}>
        <FileText size={15} /> Ledger
      </button>

      {isOpen && (
        <CnModal
          title={isYearly ? "Yearly ledger" : "Monthly ledger"}
          subtitle={`PDF ledger with GST details of all invoices in the ${isYearly ? "year" : "month"}`}
          icon={FileText}
          width={460}
          onClose={handleClose}
          footer={
            <>
              <GhostBtn onClick={handleClose} disabled={isGenerating}>
                Cancel
              </GhostBtn>
              <PrimaryBtn onClick={handleDownload} disabled={isGenerating}>
                {isGenerating ? <Loader2 size={14} className="cn-spin" /> : <FileText size={14} />}
                {isGenerating ? "Generating..." : "Download PDF"}
              </PrimaryBtn>
            </>
          }
        >
          <div className="ledger-tabs" role="tablist" aria-label="Ledger period">
            {LEDGER_MODES.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={mode === key}
                className="ledger-tab"
                onClick={() => setMode(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="ledger-fields">
            {!isYearly && (
              <label>
                <FieldLabel>Month</FieldLabel>
                <select
                  className="input"
                  value={month}
                  onChange={(event) => setMonth(Number(event.target.value))}
                >
                  {MONTH_NAMES.map((monthName, index) => (
                    <option key={monthName} value={index + 1}>
                      {monthName}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              <FieldLabel>{isYearly ? "Financial year" : "Year"}</FieldLabel>
              <select
                className="input"
                value={isYearly ? financialYear : year}
                onChange={(event) =>
                  (isYearly ? setFinancialYear : setYear)(Number(event.target.value))
                }
              >
                {yearOptions.map((yearOption) => (
                  <option key={yearOption} value={yearOption}>
                    {isYearly ? getFinancialYearLabel(yearOption) : yearOption}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="ledger-period">
            <div>
              <div className="ledger-period-label">Ledger for</div>
              <div className="ledger-period-value">
                {isYearly ? financialYearPeriod : monthLabel}
              </div>
            </div>
            <span className="ledger-period-type">.pdf</span>
          </div>

          <ul className="ledger-contents">
            {getLedgerContents(isYearly).map(({ label, text }) => (
              <li key={label}>
                <span className="ledger-chip">{label}</span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </CnModal>
      )}
    </>
  );
}
