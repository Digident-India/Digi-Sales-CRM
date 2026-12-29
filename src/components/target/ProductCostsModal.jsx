/**
 * Admin pop-up: purchase cost per product, needed to show profit.
 *
 * Used by: pages/TargetsPage.jsx
 * API: targetService.getProductCosts, targetService.saveProductCost
 */

import { useEffect, useState } from "react";
import { IndianRupee } from "lucide-react";
import { targetService } from "../../backend/ApiService.js";
import { CnModal, PrimaryBtn } from "../creditnote/CreditNoteUi.jsx";

const CostRow = ({ product, onError }) => {
  const [value, setValue] = useState(product.cost === null ? "" : String(product.cost));
  const [saved, setSaved] = useState(value);
  const handleBlur = async () => {
    if (value === saved) return;
    try {
      await targetService.saveProductCost(product.name, value === "" ? null : Number(value));
      setSaved(value);
      onError("");
    } catch (error) {
      onError(`${product.name}: ${error.message}`);
    }
  };
  return (
    <div className="tg-cost">
      <div>
        <div>{product.name}</div>
        <div className="so-row-meta">{product.units} units sold so far</div>
      </div>
      <input
        className="input"
        type="number"
        min="0"
        step="0.01"
        placeholder="Cost ₹"
        aria-label={`Cost of ${product.name}`}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onBlur={handleBlur}
      />
    </div>
  );
};

export default function ProductCostsModal({ onClose }) {
  const [products, setProducts] = useState(null);
  const [searchText, setSearchText] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    targetService
      .getProductCosts()
      .then((response) => setProducts(response.data))
      .catch((loadError) => setError(loadError.message));
  }, []);

  const term = searchText.trim().toLowerCase();
  const visible = (products || []).filter((product) => product.name.toLowerCase().includes(term));

  return (
    <CnModal
      title="Product costs"
      subtitle="Purchase cost of 1 unit, without GST. Saved when you leave the box."
      icon={IndianRupee}
      width={520}
      onClose={onClose}
      footer={<PrimaryBtn onClick={onClose}>Done</PrimaryBtn>}
    >
      <input
        className="input"
        placeholder="Search product"
        value={searchText}
        onChange={(event) => setSearchText(event.target.value)}
      />
      {error && (
        <div className="so-error" role="alert">
          {error}
        </div>
      )}
      {!products && !error && <div className="so-empty">Loading…</div>}
      {products && !visible.length && <div className="so-empty">No product found.</div>}
      {visible.map((product) => (
        <CostRow key={product.name} product={product} onError={setError} />
      ))}
    </CnModal>
  );
}
