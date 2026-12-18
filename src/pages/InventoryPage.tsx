import { useCallback, useState, type FormEvent } from "react";

import { Button } from "../components/Button";
import { InventorySubNav } from "../components/InventorySubNav";
import { EmptyState, ErrorState, LoadingState } from "../components/states";
import {
  Badge,
  Banner,
  Card,
  FormField,
  INPUT_CLASS,
  Modal,
  PageHeader,
  PaginationBar,
  SELECT_CLASS,
  TABLE_BODY_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS,
  TABLE_SHELL_CLASS,
} from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { useAuth } from "../modules/auth/AuthContext";
import { fetchStockBalances, postStockAdjustment } from "../services/inventory";
import { fetchBrands, fetchCategories } from "../services/products";
import type { InventoryBalance } from "../types/api";
import { extractErrorMessage } from "../utils/errors";
import { formatDateTime, formatINR } from "../utils/format";

export function InventoryPage() {
  const { can } = useAuth();
  const canAdjust = can("inventory.adjust");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [sizeFilter, setSizeFilter] = useState("");
  const [stockFilter, setStockFilter] = useState("");
  const [page, setPage] = useState(1);

  const [adjustTarget, setAdjustTarget] = useState<InventoryBalance | null>(null);
  const [direction, setDirection] = useState<"IN" | "OUT">("OUT");
  const [quantity, setQuantity] = useState("1");
  const [unitCost, setUnitCost] = useState("");
  const [reason, setReason] = useState("");
  const [adjDate, setAdjDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const catLoader = useCallback((signal: AbortSignal) => fetchCategories({}, signal), []);
  const brandLoader = useCallback((signal: AbortSignal) => fetchBrands({}, signal), []);
  const stockLoader = useCallback(
    (signal: AbortSignal) =>
      fetchStockBalances(
        {
          search: search.trim(),
          category: categoryFilter,
          brand: brandFilter,
          size: sizeFilter.trim(),
          in_stock: stockFilter,
          page,
        },
        signal,
      ),
    [search, categoryFilter, brandFilter, sizeFilter, stockFilter, page],
  );

  const categories = useAsync(catLoader);
  const brands = useAsync(brandLoader);
  const stock = useAsync(stockLoader);

  function openAdjust(b: InventoryBalance) {
    setAdjustTarget(b);
    setDirection("OUT");
    setQuantity("1");
    setUnitCost(b.avg_unit_cost);
    setReason("");
    setFormError(null);
  }

  async function handleAdjust(e: FormEvent) {
    e.preventDefault();
    if (!adjustTarget) return;
    setBusy(true);
    setFormError(null);
    try {
      await postStockAdjustment({
        variant: adjustTarget.variant_id,
        direction,
        quantity: Number(quantity),
        unit_cost: direction === "IN" && unitCost.trim() ? unitCost.trim() : null,
        reason: reason.trim(),
        adjustment_date: adjDate,
      });
      setNotice(`Adjusted stock for ${adjustTarget.sku} (${direction} ${quantity}).`);
      setAdjustTarget(null);
      stock.reload();
    } catch (err) {
      setFormError(extractErrorMessage(err, "Couldn't post adjustment."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Inventory"
        subtitle="Variant-level stock on hand, moving weighted average cost, and ledger."
      />

      <InventorySubNav />

      {notice && <Banner variant="success">{notice}</Banner>}

      <Card className="grid gap-2.5 px-3 py-2.5 sm:grid-cols-2 xl:grid-cols-[1fr_10rem_10rem_7rem_9rem]">
        <input
          aria-label="Search inventory"
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search product, SKU, colour…"
          className={INPUT_CLASS}
        />
        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className={SELECT_CLASS}
        >
          <option value="">All categories</option>
          {categories.status === "success" &&
            categories.data.results.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
        </select>
        <select
          aria-label="Filter by brand"
          value={brandFilter}
          onChange={(e) => {
            setBrandFilter(e.target.value);
            setPage(1);
          }}
          className={SELECT_CLASS}
        >
          <option value="">All brands</option>
          {brands.status === "success" &&
            brands.data.results.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
        </select>
        <input
          aria-label="Filter by size"
          type="text"
          value={sizeFilter}
          onChange={(e) => {
            setSizeFilter(e.target.value);
            setPage(1);
          }}
          placeholder="Size"
          className={INPUT_CLASS}
        />
        <select
          aria-label="Stock status"
          value={stockFilter}
          onChange={(e) => {
            setStockFilter(e.target.value);
            setPage(1);
          }}
          className={SELECT_CLASS}
        >
          <option value="">All stock</option>
          <option value="true">In stock (&gt; 0)</option>
          <option value="false">Out of stock (0)</option>
        </select>
      </Card>

      {stock.status === "loading" && <LoadingState label="Loading inventory balances" />}
      {stock.status === "error" && (
        <ErrorState title="Couldn't load inventory" message={stock.error.message} onRetry={stock.reload} />
      )}
      {stock.status === "success" && stock.data.results.length === 0 && (
        <EmptyState
          title="No stock balances yet"
          description="Post Opening Stock or receive a Supplier Purchase to start tracking variant quantities."
        />
      )}
      {stock.status === "success" && stock.data.results.length > 0 && (
        <div className="space-y-3">
          <div className={TABLE_SHELL_CLASS}>
            <table className="w-full min-w-[700px] text-left">
              <thead className={TABLE_HEAD_CLASS}>
                <tr>
                  <th className="px-2.5 py-2 xl:px-3">Product</th>
                  <th className="px-2.5 py-2 xl:px-3">SKU</th>
                  <th className="px-2.5 py-2 xl:px-3">Size / Colour</th>
                  <th className="px-2.5 py-2 text-right xl:px-3">Available</th>
                  <th className="px-2.5 py-2 text-right xl:px-3">Avg Cost</th>
                  <th className="px-2.5 py-2 text-right xl:px-3">Valuation</th>
                  <th className="px-2.5 py-2 xl:px-3">Last Movement</th>
                  {canAdjust && <th className="px-2.5 py-2 text-right xl:px-3">Actions</th>}
                </tr>
              </thead>
              <tbody className={TABLE_BODY_CLASS}>
                {stock.data.results.map((b) => (
                  <tr key={b.id} className={TABLE_ROW_CLASS}>
                    <td className="px-2.5 py-2 xl:px-3">
                      <div className="font-medium text-text">{b.brand_name} {b.product_name}</div>
                      <div className="text-[11px] text-muted">{b.category_name}</div>
                    </td>
                    <td className="px-2.5 py-2 whitespace-nowrap font-mono text-xs font-semibold text-text xl:px-3">{b.sku}</td>
                    <td className="px-2.5 py-2 whitespace-nowrap xl:px-3">
                      <Badge variant="forest">{b.size}</Badge>{" "}
                      <span className="text-xs text-muted">{b.colour}</span>
                    </td>
                    <td className="px-2.5 py-2 text-right tabular-nums xl:px-3">
                      <span className="font-semibold text-text">{b.qty_on_hand}</span>
                      {b.qty_on_hand === 0 && (
                        <span className="ml-1.5"><Badge variant="danger">Out</Badge></span>
                      )}
                    </td>
                    <td className="px-2.5 py-2 text-right whitespace-nowrap tabular-nums xl:px-3">{formatINR(b.avg_unit_cost)}</td>
                    <td className="px-2.5 py-2 text-right whitespace-nowrap font-semibold tabular-nums text-text xl:px-3">{formatINR(b.stock_valuation)}</td>
                    <td className="px-2.5 py-2 whitespace-nowrap text-xs text-muted xl:px-3">
                      {b.last_movement_at ? formatDateTime(b.last_movement_at) : "—"}
                    </td>
                    {canAdjust && (
                      <td className="px-2.5 py-2 text-right xl:px-3">
                        <Button variant="secondary" size="sm" leftIcon="sliders" onClick={() => openAdjust(b)}>
                          Adjust
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <PaginationBar
            count={stock.data.count}
            noun="variants"
            hasPrev={Boolean(stock.data.previous)}
            hasNext={Boolean(stock.data.next)}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </div>
      )}

      {adjustTarget && (
        <Modal
          title={`Adjust Stock: ${adjustTarget.sku}`}
          subtitle={`Current on hand: ${adjustTarget.qty_on_hand} pairs · Avg cost: ${formatINR(adjustTarget.avg_unit_cost)}`}
          onClose={() => setAdjustTarget(null)}
        >
          <form onSubmit={handleAdjust} noValidate className="space-y-4">
            {formError && <Banner variant="error">{formError}</Banner>}
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="adj-dir" label="Direction" required>
                <select id="adj-dir" value={direction} onChange={(e) => setDirection(e.target.value as "IN" | "OUT")} className={SELECT_CLASS}>
                  <option value="OUT">Decrease (OUT)</option>
                  <option value="IN">Increase (IN)</option>
                </select>
              </FormField>
              <FormField id="adj-qty" label="Quantity" required>
                <input id="adj-qty" type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} className={INPUT_CLASS} />
              </FormField>
            </div>
            {direction === "IN" && (
              <FormField id="adj-cost" label="Unit Cost (₹)">
                <input id="adj-cost" type="text" inputMode="decimal" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className={INPUT_CLASS} />
              </FormField>
            )}
            <FormField id="adj-date" label="Adjustment date" required>
              <input id="adj-date" type="date" required value={adjDate} onChange={(e) => setAdjDate(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <FormField id="adj-reason" label="Reason" required>
              <input id="adj-reason" type="text" required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Physical count correction" className={INPUT_CLASS} />
            </FormField>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setAdjustTarget(null)}>Cancel</Button>
              <Button type="submit" loading={busy}>Post adjustment</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
