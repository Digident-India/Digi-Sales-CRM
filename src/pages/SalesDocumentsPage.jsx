/**
 * Screens "quotations" and "proformas": list, create, edit, PDF, and turn into the next document
 * (Quotation -> Proforma Invoice -> Tax Invoice).
 *
 * Employees see their own documents and those of their clients, admins see all (backend rule).
 *
 * Screen keys: "quotations", "proformas" (see routes/AppRoutes.jsx)
 * Used by: routes/AppRoutes.jsx
 * API: salesDocumentService.cancel, salesDocumentService.convert, salesDocumentService.list
 */

import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { salesDocumentService } from "../backend/ApiService.js";
import { SalesDocumentRow } from "../components/salesdocument/SalesDocumentRow.jsx";
import SalesDocumentForm from "../components/salesdocument/SalesDocumentForm.jsx";
import { confirmDanger, showError, showToast } from "../components/ui/Alert";
import { PaginationBar } from "../components/ui/PaginationBar";
import { DOCUMENTS_PER_PAGE, DOCUMENT_TYPES, STATUS_FILTERS } from "../constants/SalesDocuments.js";
import { useDebounced } from "../hooks/UseDebounced.js";
import { downloadSalesDocumentPdf } from "../utils/SalesDocumentPdf.js";

const SEARCH_DELAY_MS = 350;

export default function SalesDocumentsPage({ type, onNav }) {
  const texts = DOCUMENT_TYPES[type];
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(null); // { document } while open; document = null for a new one
  const [busyId, setBusyId] = useState("");
  const search = useDebounced(searchText.trim(), SEARCH_DELAY_MS);

  const load = useCallback(async () => {
    setError("");
    try {
      const params = { type, status, search, page, limit: DOCUMENTS_PER_PAGE };
      setResult((await salesDocumentService.list(params)).data);
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [type, status, search, page]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    setPage(1);
  }, [status, search]);

  const runAction = async (document, action) => {
    setBusyId(document.documentId);
    try {
      await action();
    } catch (actionError) {
      showError(actionError.message);
    } finally {
      setBusyId("");
    }
  };

  const handlePdf = (document) => runAction(document, () => downloadSalesDocumentPdf(document));

  const handleConvert = async (document) => {
    if (!(await confirmDanger(`${texts.convertLabel}?`, texts.convertText, "Yes, create"))) return;
    await runAction(document, async () => {
      const { data } = await salesDocumentService.convert(document.documentId);
      showToast("success", `${texts.nextName} ${data.number} created`);
      onNav(texts.nextPage);
    });
  };

  const handleCancel = async (document) => {
    const text = `${document.number} can no longer be edited or converted.`;
    if (!(await confirmDanger("Cancel this document?", text, "Yes, cancel it"))) return;
    await runAction(document, async () => {
      await salesDocumentService.cancel(document.documentId);
      await load();
    });
  };

  const handleSaved = (document) => {
    setForm(null);
    showToast("success", `${document.number} saved`);
    load();
  };

  const documents = result?.documents || [];
  const total = result?.pagination.total ?? 0;
  const pager = result && result.pagination.totalPages > 1 && (
    <PaginationBar
      page={page}
      totalPages={result.pagination.totalPages}
      totalCount={total}
      onPrev={() => setPage(page - 1)}
      onNext={() => setPage(page + 1)}
    />
  );

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <span className="stage-badge badge-orange">Quotation → Proforma → Invoice</span>
          <h2 className="page-title">{texts.title}</h2>
          <p className="page-sub">{texts.intro}</p>
        </div>
        <button className="btn btn-primary" onClick={() => setForm({ document: null })}>
          <Plus size={14} /> New {texts.single}
        </button>
      </div>

      <div className="so-tools">
        <input
          className="input"
          placeholder="Search number, customer, phone or client ID"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
        />
        {STATUS_FILTERS.map(({ key, label }) => (
          <button
            key={key}
            className={`inq-chip${status === key ? " orange" : ""}`}
            onClick={() => setStatus(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="so-error" role="alert">
          {error}{" "}
          <button className="inq-chip" onClick={load}>
            Try again
          </button>
        </div>
      )}
      {!result && !error && <div className="so-empty">Loading…</div>}
      {result && documents.length === 0 && (
        <div className="so-empty">
          {search || status
            ? "Nothing matches this search."
            : `No ${texts.title.toLowerCase()} yet.`}
        </div>
      )}
      <div className="so-list">
        {documents.map((document) => (
          <SalesDocumentRow
            key={document.documentId}
            document={document}
            isBusy={busyId === document.documentId}
            onPdf={() => handlePdf(document)}
            onEdit={() => setForm({ document })}
            onConvert={() => handleConvert(document)}
            onCancel={() => handleCancel(document)}
          />
        ))}
      </div>
      {pager}

      {form && (
        <SalesDocumentForm
          type={type}
          document={form.document}
          onClose={() => setForm(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
