import { useCallback } from "react";

import { InventorySubNav } from "../components/InventorySubNav";
import { EmptyState, ErrorState, LoadingState } from "../components/states";
import {
  PageHeader,
  StatCard,
  TABLE_BODY_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS,
  TABLE_SHELL_CLASS,
} from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { fetchStockValuation } from "../services/inventory";
import { formatINR } from "../utils/format";

export function StockValuationPage() {
  const loader = useCallback((signal: AbortSignal) => fetchStockValuation(signal), []);
  const valuation = useAsync(loader);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Stock Valuation"
        subtitle="Costing method: Moving Weighted Average. Inventory valuation reflects asset cost, not profit."
      />

      <InventorySubNav />

      {valuation.status === "loading" && <LoadingState label="Calculating stock valuation" />}
      {valuation.status === "error" && (
        <ErrorState title="Couldn't load stock valuation" message={valuation.error.message} onRetry={valuation.reload} />
      )}
      {valuation.status === "success" && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label="Valuation Method" icon="shield" value="Moving Weighted Average" tone="forest" />
            <StatCard label="Total Stock Quantity" icon="inventory" value={`${valuation.data.total_quantity} pairs`} />
            <StatCard label="Total Stock Valuation" icon="reports" value={formatINR(valuation.data.total_valuation)} tone="bronze" />
          </div>

          {valuation.data.variants.length === 0 ? (
            <EmptyState
              title="No valued inventory on hand"
              description="Post Opening Stock or receive a Supplier Purchase to value stock."
            />
          ) : (
            <>
              <section className="space-y-2.5">
                <h2 className="font-display text-base font-bold text-text">Category-Level Valuation</h2>
                <div className={TABLE_SHELL_CLASS}>
                  <table className="w-full min-w-[400px] text-left">
                    <thead className={TABLE_HEAD_CLASS}>
                      <tr>
                        <th className="px-3 py-2">Category</th>
                        <th className="px-3 py-2 text-right">Pairs</th>
                        <th className="px-3 py-2 text-right">Valuation</th>
                      </tr>
                    </thead>
                    <tbody className={TABLE_BODY_CLASS}>
                      {valuation.data.by_category.map((c) => (
                        <tr key={c.category_id} className={TABLE_ROW_CLASS}>
                          <td className="px-3 py-2 font-medium text-text">{c.category_name}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{c.qty_on_hand}</td>
                          <td className="px-3 py-2 text-right whitespace-nowrap font-semibold tabular-nums text-text">{formatINR(c.stock_valuation)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="space-y-2.5">
                <h2 className="font-display text-base font-bold text-text">Product-Level Valuation</h2>
                <div className={TABLE_SHELL_CLASS}>
                  <table className="w-full min-w-[500px] text-left">
                    <thead className={TABLE_HEAD_CLASS}>
                      <tr>
                        <th className="px-3 py-2">Product</th>
                        <th className="px-3 py-2">Category</th>
                        <th className="px-3 py-2 text-right">Pairs</th>
                        <th className="px-3 py-2 text-right">Valuation</th>
                      </tr>
                    </thead>
                    <tbody className={TABLE_BODY_CLASS}>
                      {valuation.data.by_product.map((p) => (
                        <tr key={p.product_id} className={TABLE_ROW_CLASS}>
                          <td className="px-3 py-2 font-medium text-text">{p.brand_name} {p.product_name}</td>
                          <td className="px-3 py-2 text-muted">{p.category_name}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{p.qty_on_hand}</td>
                          <td className="px-3 py-2 text-right whitespace-nowrap font-semibold tabular-nums text-text">{formatINR(p.stock_valuation)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="space-y-2.5">
                <h2 className="font-display text-base font-bold text-text">Variant-Level Valuation</h2>
                <div className={TABLE_SHELL_CLASS}>
                  <table className="w-full min-w-[640px] text-left">
                    <thead className={TABLE_HEAD_CLASS}>
                      <tr>
                        <th className="px-3 py-2">SKU</th>
                        <th className="px-3 py-2">Product</th>
                        <th className="px-3 py-2">Size / Colour</th>
                        <th className="px-3 py-2 text-right">Pairs</th>
                        <th className="px-3 py-2 text-right">Avg Unit Cost</th>
                        <th className="px-3 py-2 text-right">Valuation</th>
                      </tr>
                    </thead>
                    <tbody className={TABLE_BODY_CLASS}>
                      {valuation.data.variants.map((v) => (
                        <tr key={v.id} className={TABLE_ROW_CLASS}>
                          <td className="px-3 py-2 whitespace-nowrap font-mono text-xs font-semibold text-text">{v.sku}</td>
                          <td className="px-3 py-2">{v.brand_name} {v.product_name}</td>
                          <td className="px-3 py-2 whitespace-nowrap">{v.size} · {v.colour}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{v.qty_on_hand}</td>
                          <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">{formatINR(v.avg_unit_cost)}</td>
                          <td className="px-3 py-2 text-right whitespace-nowrap font-semibold tabular-nums text-text">{formatINR(v.stock_valuation)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
}
