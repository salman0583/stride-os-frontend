import { useCallback, useMemo, useState } from "react";

import { Button } from "../components/Button";
import { ErrorState, LoadingState } from "../components/states";
import { Tabs } from "../components/Tabs";
import {
  Badge,
  Card,
  INPUT_CLASS,
  PageHeader,
  SELECT_CLASS,
  StatCard,
  TABLE_BODY_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_SHELL_CLASS,
} from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import {
  downloadReportFile,
  fetchCashbookReport,
  fetchExpenseReport,
  fetchInventoryReport,
  fetchProfitAndLossReport,
  fetchPurchaseReport,
  fetchSalesReport,
  type ExportableReportKey,
} from "../services/reports";
import { fetchSuppliers } from "../services/suppliers";
import { formatDate, formatINR, todayISO } from "../utils/format";

type ReportTab = "profit-and-loss" | "sales" | "inventory" | "purchases" | "expenses" | "cashbook";

function daysAgoISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function monthStartISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

export function ReportsPage() {
  const [tab, setTab] = useState<ReportTab>("profit-and-loss");
  const [dateFrom, setDateFrom] = useState<string>(() => daysAgoISO(29));
  const [dateTo, setDateTo] = useState<string>(() => todayISO());

  // Tab-specific controls
  const [salesPeriod, setSalesPeriod] = useState<"daily" | "weekly" | "monthly" | "custom">("daily");
  const [invView, setInvView] = useState<
    "stock" | "product" | "size_colour" | "velocity" | "reorder" | "damaged" | "history"
  >("stock");
  const [lowStockThreshold, setLowStockThreshold] = useState("3");
  const [fastMovingMin, setFastMovingMin] = useState("4");
  const [supplierId, setSupplierId] = useState("");

  const [exporting, setExporting] = useState<"xlsx" | "pdf" | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const suppliersLoader = useCallback((signal: AbortSignal) => fetchSuppliers({}, signal), []);
  const suppliers = useAsync(suppliersLoader);

  const plLoader = useCallback(
    (signal: AbortSignal) =>
      tab === "profit-and-loss" ? fetchProfitAndLossReport({ date_from: dateFrom, date_to: dateTo }, signal) : Promise.resolve(null),
    [tab, dateFrom, dateTo],
  );
  const salesLoader = useCallback(
    (signal: AbortSignal) =>
      tab === "sales" ? fetchSalesReport({ date_from: dateFrom, date_to: dateTo, period: salesPeriod }, signal) : Promise.resolve(null),
    [tab, dateFrom, dateTo, salesPeriod],
  );
  const invLoader = useCallback(
    (signal: AbortSignal) =>
      tab === "inventory"
        ? fetchInventoryReport(
            {
              date_from: dateFrom,
              date_to: dateTo,
              low_stock_threshold: Number(lowStockThreshold) || 3,
              fast_moving_min_qty: Number(fastMovingMin) || 4,
            },
            signal,
          )
        : Promise.resolve(null),
    [tab, dateFrom, dateTo, lowStockThreshold, fastMovingMin],
  );
  const poLoader = useCallback(
    (signal: AbortSignal) =>
      tab === "purchases" ? fetchPurchaseReport({ date_from: dateFrom, date_to: dateTo, supplier_id: supplierId }, signal) : Promise.resolve(null),
    [tab, dateFrom, dateTo, supplierId],
  );
  const expLoader = useCallback(
    (signal: AbortSignal) =>
      tab === "expenses" ? fetchExpenseReport({ date_from: dateFrom, date_to: dateTo }, signal) : Promise.resolve(null),
    [tab, dateFrom, dateTo],
  );
  const cbLoader = useCallback(
    (signal: AbortSignal) =>
      tab === "cashbook" ? fetchCashbookReport({ date_from: dateFrom, date_to: dateTo }, signal) : Promise.resolve(null),
    [tab, dateFrom, dateTo],
  );

  const plState = useAsync(plLoader);
  const salesState = useAsync(salesLoader);
  const invState = useAsync(invLoader);
  const poState = useAsync(poLoader);
  const expState = useAsync(expLoader);
  const cbState = useAsync(cbLoader);

  const tabs = useMemo(
    () => [
      { key: "profit-and-loss" as const, label: "Profit & Loss", icon: "reports" as const },
      { key: "sales" as const, label: "Sales Reports", icon: "sales" as const },
      { key: "inventory" as const, label: "Inventory Reports", icon: "inventory" as const },
      { key: "purchases" as const, label: "Purchases & Suppliers", icon: "purchases" as const },
      { key: "expenses" as const, label: "Expense Reports", icon: "expenses" as const },
      { key: "cashbook" as const, label: "Cashbook & Closings", icon: "cashbook" as const },
    ],
    [],
  );

  async function handleExport(fmt: "xlsx" | "pdf") {
    setExportError(null);
    setExporting(fmt);
    try {
      await downloadReportFile(tab as ExportableReportKey, fmt, {
        date_from: dateFrom,
        date_to: dateTo,
        period: tab === "sales" ? salesPeriod : undefined,
        supplier_id: tab === "purchases" && supplierId ? supplierId : undefined,
      });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Failed to download report.");
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Reports"
        subtitle="View sales, inventory valuation, payables, cashbook reconciliation, and Profit & Loss."
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button size="sm" variant="secondary" leftIcon="printer" onClick={() => window.print()}>
              Print View
            </Button>
            <Button
              size="sm"
              variant="secondary"
              leftIcon="download"
              disabled={exporting !== null}
              onClick={() => handleExport("xlsx")}
            >
              {exporting === "xlsx" ? "Exporting…" : "Export Excel (.xlsx)"}
            </Button>
            <Button
              size="sm"
              leftIcon="download"
              disabled={exporting !== null}
              onClick={() => handleExport("pdf")}
            >
              {exporting === "pdf" ? "Generating PDF…" : "Export PDF"}
            </Button>
          </div>
        }
      />

      {exportError && (
        <div className="rounded-md border border-brick/30 bg-brick-soft px-4 py-2.5 text-sm text-brick print:hidden">
          {exportError}
        </div>
      )}

      <div className="print:hidden space-y-3">
        <Tabs
          ariaLabel="Report categories"
          active={tab}
          onChange={setTab}
          items={tabs}
        />

        <Card className="px-3 py-2">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-end sm:gap-2.5">
              <div className="min-w-0">
                <label htmlFor="rep-from" className="block text-[10px] font-semibold uppercase tracking-wider text-muted">
                  From
                </label>
                <input
                  id="rep-from"
                  type="date"
                  className="mt-0.5 block w-full rounded-lg border border-line-strong bg-card px-2.5 py-1.5 text-xs text-text shadow-2xs transition focus:border-ink focus:ring-2 focus:ring-ink/15 focus:outline-none sm:w-auto"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                />
              </div>
              <div className="min-w-0">
                <label htmlFor="rep-to" className="block text-[10px] font-semibold uppercase tracking-wider text-muted">
                  To
                </label>
                <input
                  id="rep-to"
                  type="date"
                  className="mt-0.5 block w-full rounded-lg border border-line-strong bg-card px-2.5 py-1.5 text-xs text-text shadow-2xs transition focus:border-ink focus:ring-2 focus:ring-ink/15 focus:outline-none sm:w-auto"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  const t = todayISO();
                  setDateFrom(t);
                  setDateTo(t);
                }}
              >
                Today
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setDateFrom(daysAgoISO(6));
                  setDateTo(todayISO());
                }}
              >
                7D
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setDateFrom(daysAgoISO(29));
                  setDateTo(todayISO());
                }}
              >
                30D
              </Button>
              <Button
                size="sm"
                variant="soft"
                onClick={() => {
                  setDateFrom(monthStartISO());
                  setDateTo(todayISO());
                }}
              >
                This Month
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* Printable Report Period Banner */}
      <div className="hidden print:block border-b border-line pb-2 text-xs text-muted">
        STRIDE OS Report · Period: {formatDate(dateFrom)} to {formatDate(dateTo)}
      </div>

      {/* MODULE K — PROFIT & LOSS */}
      {tab === "profit-and-loss" && (
        <>
          {plState.status === "loading" && <LoadingState label="Compiling Profit & Loss statement" />}
          {plState.status === "error" && <ErrorState title="Could not load Profit & Loss" message={plState.error.message} onRetry={plState.reload} />}
          {plState.status === "success" && plState.data && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Net Sales Revenue" icon="sales" value={formatINR(plState.data.revenue.net_sales)} hint={`${plState.data.revenue.transaction_count} active bills`} tone="forest" />
                <StatCard label="Net COGS (MWA)" icon="inventory" value={formatINR(plState.data.cost.net_cogs)} hint="Matched at sale MWA cost" />
                <StatCard
                  label="Gross Profit"
                  icon="reports"
                  value={formatINR(plState.data.gross_profit)}
                  valueTone={Number(plState.data.gross_profit) < 0 ? "negative" : Number(plState.data.gross_profit) > 0 ? "positive" : "default"}
                  hint={`Gross margin ${plState.data.gross_margin_percent}%`}
                  tone="bronze"
                />
                <StatCard
                  label="Net Operating Profit"
                  icon="wallet"
                  value={formatINR(plState.data.net_operating_profit)}
                  valueTone={Number(plState.data.net_operating_profit) < 0 ? "negative" : Number(plState.data.net_operating_profit) > 0 ? "positive" : "default"}
                  hint={`Operating margin ${plState.data.operating_margin_percent}%`}
                  tone="forest"
                />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card className="p-4">
                  <h2 className="font-display text-base font-bold text-text">Income Statement (P&amp;L)</h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Period: {formatDate(plState.data.period.date_from)} – {formatDate(plState.data.period.date_to)} (Non-GST shop mode)
                  </p>
                  <div className="mt-4 divide-y divide-line text-sm">
                    <div className="flex justify-between py-2">
                      <span>Gross Sales</span>
                      <span className="font-medium tabular-nums">{formatINR(plState.data.revenue.gross_sales)}</span>
                    </div>
                    <div className="flex justify-between py-2 text-muted">
                      <span>Less: Discounts Granted</span>
                      <span className="tabular-nums">- {formatINR(plState.data.revenue.discounts)}</span>
                    </div>
                    <div className="flex justify-between py-2 text-muted">
                      <span>Less: Customer Returns / Refunds ({plState.data.revenue.return_count})</span>
                      <span className="tabular-nums">- {formatINR(plState.data.revenue.sales_returns)}</span>
                    </div>
                    <div className="flex justify-between py-2.5 font-semibold text-text bg-paper/60 px-2 rounded">
                      <span>Net Sales</span>
                      <span className="tabular-nums">{formatINR(plState.data.revenue.net_sales)}</span>
                    </div>
                    <div className="flex justify-between py-2">
                      <span>Cost of Goods Sold (Active Sales MWA)</span>
                      <span className="tabular-nums">{formatINR(plState.data.cost.sales_cogs)}</span>
                    </div>
                    <div className="flex justify-between py-2 text-muted">
                      <span>Less: Restockable Return COGS Credit</span>
                      <span className="tabular-nums">- {formatINR(plState.data.cost.restocked_returns_cogs_credit)}</span>
                    </div>
                    <div className="flex justify-between py-2 font-medium">
                      <span>Net Cost of Goods Sold (COGS)</span>
                      <span className="tabular-nums">{formatINR(plState.data.cost.net_cogs)}</span>
                    </div>
                    <div className="flex justify-between py-2.5 font-bold text-ink bg-sage/60 px-2 rounded">
                      <span>Gross Profit</span>
                      <span className="tabular-nums">{formatINR(plState.data.gross_profit)}</span>
                    </div>
                    {plState.data.operating_expenses.by_group.map((g) => (
                      <div key={g.group} className="flex justify-between py-2">
                        <span className="text-muted">Operating Expense — {g.label}</span>
                        <span className="tabular-nums">{formatINR(g.amount)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between py-2 font-medium">
                      <span>Total Operating Expenses ({plState.data.operating_expenses.posted_expense_count} posted)</span>
                      <span className="tabular-nums">{formatINR(plState.data.operating_expenses.total_operating_expenses)}</span>
                    </div>
                    <div className="flex justify-between py-3 font-display text-base font-bold text-text bg-paper px-2 rounded">
                      <span>Net Operating Profit</span>
                      <span className="tabular-nums">{formatINR(plState.data.net_operating_profit)}</span>
                    </div>
                  </div>
                </Card>

                <div className="space-y-4">
                  <Card className="p-4">
                    <h2 className="font-display text-base font-bold text-text">Non-P&amp;L Balance Sheet &amp; Cash Items</h2>
                    <p className="mt-0.5 text-xs text-muted">
                      Strictly separated from Operating Profit (assets, supplier payoffs, owner capital &amp; internal transfers).
                    </p>
                    <div className="mt-4 divide-y divide-line text-sm">
                      <div className="flex justify-between py-2">
                        <span>Purchases Total (Inventory Acquisitions)</span>
                        <span className="font-medium tabular-nums">{formatINR(plState.data.non_pl_distinctions.purchases_total)}</span>
                      </div>
                      <div className="flex justify-between py-2">
                        <span>Current Inventory Valuation (MWA Asset)</span>
                        <span className="font-medium tabular-nums">{formatINR(plState.data.non_pl_distinctions.current_inventory_valuation)}</span>
                      </div>
                      <div className="flex justify-between py-2">
                        <span>Supplier Payments (Payable Settlements)</span>
                        <span className="font-medium tabular-nums">{formatINR(plState.data.non_pl_distinctions.supplier_payments)}</span>
                      </div>
                      <div className="flex justify-between py-2">
                        <span>Owner Capital Introduced (Non-Income)</span>
                        <span className="font-medium tabular-nums">{formatINR(plState.data.non_pl_distinctions.owner_capital_introduced)}</span>
                      </div>
                      <div className="flex justify-between py-2">
                        <span>Owner Drawings (Non-Expense)</span>
                        <span className="font-medium tabular-nums">{formatINR(plState.data.non_pl_distinctions.owner_drawings)}</span>
                      </div>
                      <div className="flex justify-between py-2">
                        <span>Account Transfers (Cash/Bank Neutral)</span>
                        <span className="font-medium tabular-nums">{formatINR(plState.data.non_pl_distinctions.account_transfers)}</span>
                      </div>
                      <div className="flex justify-between py-2 font-medium">
                        <span>Current Balances (Cash / UPI / Bank)</span>
                        <span className="tabular-nums">
                          {formatINR(plState.data.non_pl_distinctions.cash_balance)} / {formatINR(plState.data.non_pl_distinctions.upi_balance)} /{" "}
                          {formatINR(plState.data.non_pl_distinctions.bank_balance)}
                        </span>
                      </div>
                    </div>
                  </Card>

                  <Card className="p-4">
                    <h3 className="font-display text-sm font-bold text-text">Documented Accounting Rules</h3>
                    <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-muted">
                      {plState.data.calculation_notes.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  </Card>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* MODULE F — SALES REPORTS */}
      {tab === "sales" && (
        <>
          {salesState.status === "loading" && <LoadingState label="Generating sales report" />}
          {salesState.status === "error" && <ErrorState title="Could not load sales report" message={salesState.error.message} onRetry={salesState.reload} />}
          {salesState.status === "success" && salesState.data && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5 print:hidden">
                  {(["daily", "weekly", "monthly", "custom"] as const).map((m) => (
                    <Button key={m} size="sm" variant={salesPeriod === m ? "primary" : "secondary"} onClick={() => setSalesPeriod(m)}>
                      {m[0].toUpperCase() + m.slice(1)}
                    </Button>
                  ))}
                </div>
                <span className="text-xs text-muted">
                  Net Pairs Sold: <strong>{salesState.data.summary.net_pairs_sold}</strong> ({salesState.data.summary.pairs_sold} sold,{" "}
                  {salesState.data.summary.pairs_returned} returned)
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Gross Sales" value={formatINR(salesState.data.summary.gross_sales)} hint={`${salesState.data.summary.transaction_count} bills`} />
                <StatCard label="Discounts & Returns" value={formatINR(salesState.data.summary.total_discounts)} hint={`Refunds: ${formatINR(salesState.data.summary.returns_refund)}`} />
                <StatCard label="Net Sales" value={formatINR(salesState.data.summary.net_sales)} hint={`COGS: ${formatINR(salesState.data.summary.net_cogs)}`} tone="forest" />
                <StatCard label="Gross Profit" value={formatINR(salesState.data.summary.gross_profit)} hint={`Cash ${formatINR(salesState.data.summary.cash_collections)} · UPI ${formatINR(salesState.data.summary.upi_collections)}`} tone="bronze" />
              </div>

              <Card className="p-4">
                <h2 className="font-display text-base font-bold text-text">Sales Trend ({salesState.data.period.mode})</h2>
                <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                  <table className="min-w-[780px] w-full text-left text-sm">
                    <thead className={TABLE_HEAD_CLASS}>
                      <tr>
                        <th className="px-4 py-2.5">Period</th>
                        <th className="px-4 py-2.5 text-right">Bills</th>
                        <th className="px-4 py-2.5 text-right">Pairs</th>
                        <th className="px-4 py-2.5 text-right">Gross Sales</th>
                        <th className="px-4 py-2.5 text-right">Discounts</th>
                        <th className="px-4 py-2.5 text-right">Returns</th>
                        <th className="px-4 py-2.5 text-right">Net Sales</th>
                        <th className="px-4 py-2.5 text-right">Gross Profit</th>
                      </tr>
                    </thead>
                    <tbody className={TABLE_BODY_CLASS}>
                      {salesState.data.trend.length === 0 ? (
                        <tr><td colSpan={8} className="px-4 py-6 text-center text-muted">No sales in selected date range.</td></tr>
                      ) : (
                        salesState.data.trend.map((r) => (
                          <tr key={r.bucket}>
                            <td className="px-4 py-2.5 font-medium">{r.bucket}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums">{r.transactions}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums">{r.pairs_sold}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums">{formatINR(r.gross_sales)}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-muted">{formatINR(r.discounts)}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-brick">{formatINR(r.returns)}</td>
                            <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{formatINR(r.net_sales)}</td>
                            <td className="px-4 py-2.5 text-right font-semibold text-ink tabular-nums">{formatINR(r.gross_profit)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card className="p-4">
                  <h3 className="font-display text-sm font-bold text-text">Sales by Product</h3>
                  <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                    <table className="min-w-[540px] w-full text-left text-sm">
                      <thead className={TABLE_HEAD_CLASS}>
                        <tr>
                          <th className="px-3 py-2">Product</th>
                          <th className="px-3 py-2">Category</th>
                          <th className="px-3 py-2 text-right">Sold</th>
                          <th className="px-3 py-2 text-right">Net Billed</th>
                        </tr>
                      </thead>
                      <tbody className={TABLE_BODY_CLASS}>
                        {salesState.data.by_product.slice(0, 25).map((r) => (
                          <tr key={r.product_id}>
                            <td className="px-3 py-2 font-medium">{r.product_name}</td>
                            <td className="px-3 py-2 text-xs text-muted">{r.category} · {r.brand}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{r.pairs_sold}</td>
                            <td className="px-3 py-2 text-right font-medium tabular-nums">{formatINR(r.net_billed)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>

                <div className="space-y-4">
                  <Card className="p-4">
                    <h3 className="font-display text-sm font-bold text-text">Sales by Payment Method</h3>
                    <div className="mt-3 divide-y divide-line text-sm">
                      {salesState.data.by_payment_method.map((p) => (
                        <div key={p.method} className="flex justify-between py-2">
                          <span>{p.method} ({p.count} bills)</span>
                          <span className="font-semibold tabular-nums">{formatINR(p.amount)}</span>
                        </div>
                      ))}
                    </div>
                  </Card>

                  <Card className="p-4">
                    <h3 className="font-display text-sm font-bold text-text">Sales by Category, Brand &amp; Size</h3>
                    <div className="mt-3 grid gap-4 sm:grid-cols-3 text-xs">
                      <div>
                        <div className="font-semibold uppercase text-muted mb-1">Category</div>
                        {salesState.data.by_category.map((c) => (
                          <div key={c.category} className="flex justify-between py-1 border-b border-line/60">
                            <span>{c.category}</span><span className="font-medium">{c.pairs_sold}</span>
                          </div>
                        ))}
                      </div>
                      <div>
                        <div className="font-semibold uppercase text-muted mb-1">Brand</div>
                        {salesState.data.by_brand.map((b) => (
                          <div key={b.brand} className="flex justify-between py-1 border-b border-line/60">
                            <span>{b.brand}</span><span className="font-medium">{b.pairs_sold}</span>
                          </div>
                        ))}
                      </div>
                      <div>
                        <div className="font-semibold uppercase text-muted mb-1">Size</div>
                        {salesState.data.by_size.map((s) => (
                          <div key={s.size} className="flex justify-between py-1 border-b border-line/60">
                            <span>Size {s.size}</span><span className="font-medium">{s.pairs_sold}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </Card>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card className="p-5">
                  <h3 className="font-display text-sm font-bold text-text">
                    Discount Summary ({salesState.data.discounts.discounted_bills_count} bills)
                  </h3>
                  <p className="text-xs text-muted mt-1">
                    Item discounts: {formatINR(salesState.data.discounts.item_discounts)} · Bill discounts: {formatINR(salesState.data.discounts.bill_discounts)}
                  </p>
                  <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                    <table className="min-w-[460px] w-full text-left text-xs">
                      <thead className={TABLE_HEAD_CLASS}>
                        <tr>
                          <th className="px-3 py-2">Bill #</th>
                          <th className="px-3 py-2">Date</th>
                          <th className="px-3 py-2 text-right">Discount</th>
                          <th className="px-3 py-2 text-right">Billed</th>
                        </tr>
                      </thead>
                      <tbody className={TABLE_BODY_CLASS}>
                        {salesState.data.discounts.bills.length === 0 ? (
                          <tr><td colSpan={4} className="px-3 py-4 text-center text-muted">No discounted bills in period.</td></tr>
                        ) : (
                          salesState.data.discounts.bills.slice(0, 15).map((b) => (
                            <tr key={b.sale_number}>
                              <td className="px-3 py-2 font-mono">{b.sale_number}</td>
                              <td className="px-3 py-2">{formatDate(b.sale_date)}</td>
                              <td className="px-3 py-2 text-right tabular-nums text-bronze">{formatINR(b.discount_amount)}</td>
                              <td className="px-3 py-2 text-right tabular-nums font-medium">{formatINR(b.total_amount)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>

                <Card className="p-5">
                  <h3 className="font-display text-sm font-bold text-text">
                    Returns Breakdown ({salesState.data.returns.return_count} returns)
                  </h3>
                  <p className="text-xs text-muted mt-1">
                    Restockable: {salesState.data.returns.restockable_pairs} pairs · Damaged: {salesState.data.returns.damaged_pairs} pairs
                  </p>
                  <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                    <table className="min-w-[460px] w-full text-left text-xs">
                      <thead className={TABLE_HEAD_CLASS}>
                        <tr>
                          <th className="px-3 py-2">Return #</th>
                          <th className="px-3 py-2">Sale #</th>
                          <th className="px-3 py-2">Condition</th>
                          <th className="px-3 py-2 text-right">Refund</th>
                        </tr>
                      </thead>
                      <tbody className={TABLE_BODY_CLASS}>
                        {salesState.data.returns.rows.length === 0 ? (
                          <tr><td colSpan={4} className="px-3 py-4 text-center text-muted">No returns in period.</td></tr>
                        ) : (
                          salesState.data.returns.rows.slice(0, 15).map((r) => (
                            <tr key={r.return_number}>
                              <td className="px-3 py-2 font-mono">{r.return_number}</td>
                              <td className="px-3 py-2 font-mono">{r.sale_number}</td>
                              <td className="px-3 py-2">{r.restockable_qty} restock / {r.damaged_qty} dmg</td>
                              <td className="px-3 py-2 text-right tabular-nums text-brick">{formatINR(r.total_refund)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            </div>
          )}
        </>
      )}

      {/* MODULE G — INVENTORY REPORTS */}
      {tab === "inventory" && (
        <>
          {invState.status === "loading" && <LoadingState label="Generating inventory report" />}
          {invState.status === "error" && <ErrorState title="Could not load inventory report" message={invState.error.message} onRetry={invState.reload} />}
          {invState.status === "success" && invState.data && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Sellable Pairs" value={invState.data.summary.total_pairs_on_hand} hint={`${invState.data.summary.total_variants} variants`} />
                <StatCard label="Stock Valuation (MWA)" value={formatINR(invState.data.summary.total_stock_valuation)} hint={invState.data.costing_method} tone="bronze" />
                <StatCard label="Low-Stock Alerts" value={invState.data.summary.low_stock_count} hint={`${invState.data.reorder_recommendations.length} reorder suggestions`} />
                <StatCard label="Velocity & Damaged" value={`${invState.data.summary.fast_moving_count} fast / ${invState.data.summary.non_moving_count} non`} hint={`Damaged held: ${invState.data.summary.total_damaged_qty} pairs`} />
              </div>

              <Card className="px-3 py-2.5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ["stock", "Current Variant Stock"],
                        ["product", "By Product"],
                        ["size_colour", "By Size & Colour"],
                        ["velocity", "Fast / Slow / Non-Moving"],
                        ["reorder", "Low Stock & Reorder"],
                        ["damaged", "Damaged Stock"],
                        ["history", "Movements & Purchases"],
                      ] as const
                    ).map(([k, lbl]) => (
                      <Button key={k} size="sm" variant={invView === k ? "primary" : "secondary"} onClick={() => setInvView(k)}>
                        {lbl}
                      </Button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <div className="w-28">
                      <label htmlFor="inv-low-th" className="block text-[11px] font-semibold uppercase text-muted">Low &lt;=</label>
                      <input id="inv-low-th" type="number" min="0" className={INPUT_CLASS} value={lowStockThreshold} onChange={(e) => setLowStockThreshold(e.target.value)} />
                    </div>
                    <div className="w-28">
                      <label htmlFor="inv-fast-min" className="block text-[11px] font-semibold uppercase text-muted">Fast &gt;=</label>
                      <input id="inv-fast-min" type="number" min="1" className={INPUT_CLASS} value={fastMovingMin} onChange={(e) => setFastMovingMin(e.target.value)} />
                    </div>
                  </div>
                </div>
              </Card>

              {invView === "stock" && (
                <div className={TABLE_SHELL_CLASS}>
                  <table className="min-w-[880px] w-full text-left text-sm">
                    <thead className={TABLE_HEAD_CLASS}>
                      <tr>
                        <th className="px-4 py-2.5">SKU</th>
                        <th className="px-4 py-2.5">Product</th>
                        <th className="px-4 py-2.5">Size / Colour</th>
                        <th className="px-4 py-2.5 text-right">On Hand</th>
                        <th className="px-4 py-2.5 text-right">Damaged</th>
                        <th className="px-4 py-2.5 text-right">MWA Cost</th>
                        <th className="px-4 py-2.5 text-right">Valuation</th>
                        <th className="px-4 py-2.5 text-right">Sold</th>
                      </tr>
                    </thead>
                    <tbody className={TABLE_BODY_CLASS}>
                      {invState.data.current_stock.map((r) => (
                        <tr key={r.variant_id}>
                          <td className="px-4 py-2 font-mono text-xs">{r.sku}</td>
                          <td className="px-4 py-2 font-medium">{r.product_name}</td>
                          <td className="px-4 py-2">Size {r.size} · {r.colour}</td>
                          <td className="px-4 py-2 text-right font-semibold tabular-nums">{r.qty_on_hand}</td>
                          <td className="px-4 py-2 text-right tabular-nums text-muted">{r.qty_damaged}</td>
                          <td className="px-4 py-2 text-right tabular-nums">{formatINR(r.avg_unit_cost)}</td>
                          <td className="px-4 py-2 text-right font-medium tabular-nums">{formatINR(r.stock_valuation)}</td>
                          <td className="px-4 py-2 text-right tabular-nums">{r.net_sold_in_period}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {invView === "product" && (
                <div className={TABLE_SHELL_CLASS}>
                  <table className="min-w-[760px] w-full text-left text-sm">
                    <thead className={TABLE_HEAD_CLASS}>
                      <tr>
                        <th className="px-4 py-2.5">Product</th>
                        <th className="px-4 py-2.5">Category · Brand</th>
                        <th className="px-4 py-2.5 text-right">Variants</th>
                        <th className="px-4 py-2.5 text-right">Pairs On Hand</th>
                        <th className="px-4 py-2.5 text-right">Valuation (MWA)</th>
                        <th className="px-4 py-2.5 text-right">Sold</th>
                      </tr>
                    </thead>
                    <tbody className={TABLE_BODY_CLASS}>
                      {invState.data.by_product.map((r) => (
                        <tr key={r.product_id}>
                          <td className="px-4 py-2.5 font-medium">{r.product_name}</td>
                          <td className="px-4 py-2.5 text-xs text-muted">{r.category} · {r.brand}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{r.variants}</td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{r.qty_on_hand}</td>
                          <td className="px-4 py-2.5 text-right font-medium tabular-nums">{formatINR(r.stock_valuation)}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{r.net_sold_in_period}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {invView === "size_colour" && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <Card className="p-4">
                    <h3 className="font-display text-sm font-bold text-text">Stock by Size</h3>
                    <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                      <table className="min-w-[380px] w-full text-left text-sm">
                        <thead className={TABLE_HEAD_CLASS}>
                          <tr><th className="px-3 py-2">Size</th><th className="px-3 py-2 text-right">Variants</th><th className="px-3 py-2 text-right">Pairs</th><th className="px-3 py-2 text-right">Value</th></tr>
                        </thead>
                        <tbody className={TABLE_BODY_CLASS}>
                          {invState.data.by_size.map((s) => (
                            <tr key={s.size}><td className="px-3 py-2 font-medium">Size {s.size}</td><td className="px-3 py-2 text-right">{s.variants}</td><td className="px-3 py-2 text-right font-semibold">{s.qty_on_hand}</td><td className="px-3 py-2 text-right tabular-nums">{formatINR(s.stock_valuation)}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                  <Card className="p-4">
                    <h3 className="font-display text-sm font-bold text-text">Stock by Colour</h3>
                    <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                      <table className="min-w-[380px] w-full text-left text-sm">
                        <thead className={TABLE_HEAD_CLASS}>
                          <tr><th className="px-3 py-2">Colour</th><th className="px-3 py-2 text-right">Variants</th><th className="px-3 py-2 text-right">Pairs</th><th className="px-3 py-2 text-right">Value</th></tr>
                        </thead>
                        <tbody className={TABLE_BODY_CLASS}>
                          {invState.data.by_colour.map((c) => (
                            <tr key={c.colour}><td className="px-3 py-2 font-medium">{c.colour}</td><td className="px-3 py-2 text-right">{c.variants}</td><td className="px-3 py-2 text-right font-semibold">{c.qty_on_hand}</td><td className="px-3 py-2 text-right tabular-nums">{formatINR(c.stock_valuation)}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </div>
              )}

              {invView === "velocity" && (
                <div className="grid gap-4 lg:grid-cols-3">
                  {[
                    { title: `Fast-Moving (${invState.data.fast_moving.length})`, rows: invState.data.fast_moving, tone: "success" as const },
                    { title: `Slow-Moving (${invState.data.slow_moving.length})`, rows: invState.data.slow_moving, tone: "warning" as const },
                    { title: `Non-Moving (${invState.data.non_moving.length})`, rows: invState.data.non_moving, tone: "danger" as const },
                  ].map((grp) => (
                    <Card key={grp.title} className="p-4">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="font-display text-sm font-bold text-text">{grp.title}</h3>
                        <Badge variant={grp.tone}>{grp.rows.length}</Badge>
                      </div>
                      <div className="space-y-2 text-xs">
                        {grp.rows.slice(0, 15).map((r) => (
                          <div key={r.variant_id} className="flex justify-between border-b border-line/60 pb-1.5">
                            <div>
                              <div className="font-medium text-text">{r.product_name} ({r.size})</div>
                              <div className="font-mono text-muted">{r.sku}</div>
                            </div>
                            <div className="text-right">
                              <div className="font-semibold">{r.net_sold_in_period} sold</div>
                              <div className="text-muted">{r.qty_on_hand} left</div>
                            </div>
                          </div>
                        ))}
                        {grp.rows.length === 0 && <p className="text-muted">None in this bracket.</p>}
                      </div>
                    </Card>
                  ))}
                </div>
              )}

              {invView === "reorder" && (
                <Card className="p-5">
                  <h3 className="font-display text-base font-bold text-text">Low-Stock &amp; Reorder Recommendations</h3>
                  <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                    <table className="min-w-[780px] w-full text-left text-sm">
                      <thead className={TABLE_HEAD_CLASS}>
                        <tr>
                          <th className="px-4 py-2">SKU</th>
                          <th className="px-4 py-2">Product</th>
                          <th className="px-4 py-2 text-right">On Hand</th>
                          <th className="px-4 py-2 text-right">Sold in Period</th>
                          <th className="px-4 py-2 text-right">Suggested Order</th>
                          <th className="px-4 py-2">Advisory Basis</th>
                        </tr>
                      </thead>
                      <tbody className={TABLE_BODY_CLASS}>
                        {invState.data.reorder_recommendations.length === 0 ? (
                          <tr><td colSpan={6} className="px-4 py-6 text-center text-muted">No active variants are at or below low-stock threshold.</td></tr>
                        ) : (
                          invState.data.reorder_recommendations.map((r) => (
                            <tr key={r.variant_id}>
                              <td className="px-4 py-2 font-mono text-xs">{r.sku}</td>
                              <td className="px-4 py-2 font-medium">{r.product_name} (Size {r.size} · {r.colour})</td>
                              <td className="px-4 py-2 text-right font-semibold text-brick">{r.qty_on_hand}</td>
                              <td className="px-4 py-2 text-right">{r.net_sold_in_period}</td>
                              <td className="px-4 py-2 text-right font-bold text-ink">{r.recommended_order_qty} pairs</td>
                              <td className="px-4 py-2 text-xs text-muted">{r.basis}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}

              {invView === "damaged" && (
                <Card className="p-5">
                  <h3 className="font-display text-base font-bold text-text">Damaged Stock Register</h3>
                  <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                    <table className="min-w-[600px] w-full text-left text-sm">
                      <thead className={TABLE_HEAD_CLASS}>
                        <tr><th className="px-4 py-2">SKU</th><th className="px-4 py-2">Product</th><th className="px-4 py-2">Size / Colour</th><th className="px-4 py-2 text-right">Damaged Qty</th><th className="px-4 py-2 text-right">Sellable Qty</th></tr>
                      </thead>
                      <tbody className={TABLE_BODY_CLASS}>
                        {invState.data.damaged_stock.length === 0 ? (
                          <tr><td colSpan={5} className="px-4 py-6 text-center text-muted">No damaged stock held.</td></tr>
                        ) : (
                          invState.data.damaged_stock.map((r) => (
                            <tr key={r.variant_id}>
                              <td className="px-4 py-2 font-mono text-xs">{r.sku}</td>
                              <td className="px-4 py-2 font-medium">{r.product_name}</td>
                              <td className="px-4 py-2">Size {r.size} · {r.colour}</td>
                              <td className="px-4 py-2 text-right font-semibold text-brick">{r.qty_damaged}</td>
                              <td className="px-4 py-2 text-right">{r.qty_on_hand}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}

              {invView === "history" && (
                <div className="grid gap-6 lg:grid-cols-2">
                  <Card className="p-5">
                    <h3 className="font-display text-sm font-bold text-text">Stock Movement History</h3>
                    <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                      <table className="min-w-[600px] w-full text-left text-xs">
                        <thead className={TABLE_HEAD_CLASS}>
                          <tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">SKU</th><th className="px-3 py-2">Type</th><th className="px-3 py-2 text-right">In / Out</th><th className="px-3 py-2 text-right">Bal</th></tr>
                        </thead>
                        <tbody className={TABLE_BODY_CLASS}>
                          {invState.data.movement_history.slice(0, 30).map((m) => (
                            <tr key={m.id}>
                              <td className="px-3 py-2">{formatDate(m.movement_date)}</td>
                              <td className="px-3 py-2 font-mono">{m.sku}</td>
                              <td className="px-3 py-2">{m.movement_type}</td>
                              <td className="px-3 py-2 text-right">{m.qty_in > 0 ? `+${m.qty_in}` : `-${m.qty_out}`}</td>
                              <td className="px-3 py-2 text-right font-semibold">{m.balance_after}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                  <Card className="p-5">
                    <h3 className="font-display text-sm font-bold text-text">Purchase History (Period)</h3>
                    <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                      <table className="min-w-[460px] w-full text-left text-xs">
                        <thead className={TABLE_HEAD_CLASS}>
                          <tr><th className="px-3 py-2">PO #</th><th className="px-3 py-2">Date</th><th className="px-3 py-2">Supplier</th><th className="px-3 py-2">Status</th><th className="px-3 py-2 text-right">Total</th></tr>
                        </thead>
                        <tbody className={TABLE_BODY_CLASS}>
                          {invState.data.purchase_history.map((po) => (
                            <tr key={po.purchase_number}>
                              <td className="px-3 py-2 font-mono">{po.purchase_number}</td>
                              <td className="px-3 py-2">{formatDate(po.purchase_date)}</td>
                              <td className="px-3 py-2">{po.supplier_name}</td>
                              <td className="px-3 py-2">{po.status}</td>
                              <td className="px-3 py-2 text-right font-medium">{formatINR(po.total_cost)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* MODULE H — PURCHASES & SUPPLIERS */}
      {tab === "purchases" && (
        <>
          {poState.status === "loading" && <LoadingState label="Generating purchase & supplier report" />}
          {poState.status === "error" && <ErrorState title="Could not load purchase report" message={poState.error.message} onRetry={poState.reload} />}
          {poState.status === "success" && poState.data && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
                <div className="w-full sm:w-72">
                  <label htmlFor="po-sup-filter" className="block text-[11px] font-semibold uppercase text-muted mb-1">Filter by Supplier</label>
                  <select id="po-sup-filter" className={SELECT_CLASS} value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                    <option value="">All Suppliers</option>
                    {suppliers.status === "success" && suppliers.data.results.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Purchase Value" value={formatINR(poState.data.summary.total_purchase_value)} hint={`${poState.data.summary.total_purchases_count} active POs`} tone="forest" />
                <StatCard label="Ordered / Received" value={`${poState.data.summary.total_ordered_qty} / ${poState.data.summary.total_received_qty}`} hint={`${poState.data.summary.total_pending_qty} pairs pending`} />
                <StatCard label="Supplier Payments" value={formatINR(poState.data.summary.supplier_payments_in_period)} hint="Paid via Cashbook in period" />
                <StatCard label="Payable Remaining" value={formatINR(poState.data.summary.outstanding_payable_on_period_purchases)} hint="PO total minus linked payments" tone="bronze" />
              </div>

              <Card className="p-4">
                <h2 className="font-display text-base font-bold text-text">Purchases &amp; Balances by Supplier</h2>
                <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                  <table className="min-w-[820px] w-full text-left text-sm">
                    <thead className={TABLE_HEAD_CLASS}>
                      <tr>
                        <th className="px-4 py-2.5">Supplier</th>
                        <th className="px-4 py-2.5 text-right">POs</th>
                        <th className="px-4 py-2.5 text-right">Ordered</th>
                        <th className="px-4 py-2.5 text-right">Received</th>
                        <th className="px-4 py-2.5 text-right">Pending</th>
                        <th className="px-4 py-2.5 text-right">Purchase Value</th>
                        <th className="px-4 py-2.5 text-right">Paid</th>
                        <th className="px-4 py-2.5 text-right">Payable Balance</th>
                      </tr>
                    </thead>
                    <tbody className={TABLE_BODY_CLASS}>
                      {poState.data.by_supplier.map((r) => (
                        <tr key={r.supplier_id}>
                          <td className="px-4 py-2.5 font-medium">{r.supplier_name}</td>
                          <td className="px-4 py-2.5 text-right">{r.purchases_count}</td>
                          <td className="px-4 py-2.5 text-right">{r.ordered_qty}</td>
                          <td className="px-4 py-2.5 text-right">{r.received_qty}</td>
                          <td className="px-4 py-2.5 text-right font-medium text-bronze">{r.pending_qty}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{formatINR(r.total_purchase_value)}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{formatINR(r.paid_against_period_pos)}</td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{formatINR(r.payable_balance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="mt-3 list-disc pl-4 text-xs text-muted space-y-1">
                  {poState.data.calculation_notes.map((n, i) => <li key={i}>{n}</li>)}
                </ul>
              </Card>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card className="p-4">
                  <h3 className="font-display text-sm font-bold text-text">Partial &amp; Outstanding POs ({poState.data.partial_and_outstanding.length})</h3>
                  <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                    <table className="min-w-[540px] w-full text-left text-xs">
                      <thead className={TABLE_HEAD_CLASS}>
                        <tr><th className="px-3 py-2">PO #</th><th className="px-3 py-2">Supplier</th><th className="px-3 py-2">Status</th><th className="px-3 py-2 text-right">Pending</th><th className="px-3 py-2 text-right">Payable</th></tr>
                      </thead>
                      <tbody className={TABLE_BODY_CLASS}>
                        {poState.data.partial_and_outstanding.length === 0 ? (
                          <tr><td colSpan={5} className="px-3 py-4 text-center text-muted">No pending receipts in period.</td></tr>
                        ) : (
                          poState.data.partial_and_outstanding.map((po) => (
                            <tr key={po.purchase_id}>
                              <td className="px-3 py-2 font-mono">{po.purchase_number}</td>
                              <td className="px-3 py-2">{po.supplier_name}</td>
                              <td className="px-3 py-2"><Badge variant="warning">{po.status}</Badge></td>
                              <td className="px-3 py-2 text-right font-semibold">{po.pending_qty} pairs</td>
                              <td className="px-3 py-2 text-right tabular-nums">{formatINR(po.payable_remaining)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>

                <Card className="p-5">
                  <h3 className="font-display text-sm font-bold text-text">Supplier Payment History ({poState.data.supplier_payment_history.length})</h3>
                  <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                    <table className="min-w-[540px] w-full text-left text-xs">
                      <thead className={TABLE_HEAD_CLASS}>
                        <tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Supplier</th><th className="px-3 py-2">PO #</th><th className="px-3 py-2">Account</th><th className="px-3 py-2 text-right">Amount</th></tr>
                      </thead>
                      <tbody className={TABLE_BODY_CLASS}>
                        {poState.data.supplier_payment_history.length === 0 ? (
                          <tr><td colSpan={5} className="px-3 py-4 text-center text-muted">No supplier payments recorded in period.</td></tr>
                        ) : (
                          poState.data.supplier_payment_history.map((p) => (
                            <tr key={p.transaction_number}>
                              <td className="px-3 py-2">{formatDate(p.date)}</td>
                              <td className="px-3 py-2">{p.supplier_name}</td>
                              <td className="px-3 py-2 font-mono">{p.purchase_number}</td>
                              <td className="px-3 py-2">{p.account}</td>
                              <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatINR(p.amount)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            </div>
          )}
        </>
      )}

      {/* MODULE I — EXPENSE REPORTS */}
      {tab === "expenses" && (
        <>
          {expState.status === "loading" && <LoadingState label="Generating expense report" />}
          {expState.status === "error" && <ErrorState title="Could not load expense report" message={expState.error.message} onRetry={expState.reload} />}
          {expState.status === "success" && expState.data && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Posted Expenses" value={formatINR(expState.data.summary.total_posted_expenses)} hint={`${expState.data.summary.posted_count} posted · ${expState.data.summary.draft_count} draft · ${expState.data.summary.reversed_count} reversed`} tone="forest" />
                <StatCard label="Employee Salaries" value={formatINR(expState.data.summary.salary_expenses_total)} hint="Counted once from payroll link" tone="bronze" />
                <StatCard label="Rent & Utilities" value={formatINR(expState.data.summary.rent_and_utilities_total)} hint="Rent, Electricity, Water, Internet" />
                <StatCard label="Recurring Templates" value={expState.data.recurring_templates.length} hint="Explicit Owner posting required" />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card className="p-4">
                  <h3 className="font-display text-sm font-bold text-text">Breakdown by Expense Category</h3>
                  <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                    <table className="min-w-[440px] w-full text-left text-sm">
                      <thead className={TABLE_HEAD_CLASS}>
                        <tr><th className="px-3 py-2">Category</th><th className="px-3 py-2">Group</th><th className="px-3 py-2 text-right">Entries</th><th className="px-3 py-2 text-right">Amount</th></tr>
                      </thead>
                      <tbody className={TABLE_BODY_CLASS}>
                        {expState.data.by_category.map((c) => (
                          <tr key={c.category_id}>
                            <td className="px-3 py-2 font-medium">{c.category}</td>
                            <td className="px-3 py-2 text-xs text-muted">{c.group}</td>
                            <td className="px-3 py-2 text-right">{c.count}</td>
                            <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatINR(c.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>

                <div className="space-y-4">
                  <Card className="p-4">
                    <h3 className="font-display text-sm font-bold text-text">By Payment Account</h3>
                    <div className="mt-3 divide-y divide-line text-sm">
                      {expState.data.by_payment_method.map((m) => (
                        <div key={m.method} className="flex justify-between py-2">
                          <span>{m.label} ({m.count})</span>
                          <span className="font-semibold tabular-nums">{formatINR(m.amount)}</span>
                        </div>
                      ))}
                    </div>
                  </Card>

                  <Card className="p-5">
                    <h3 className="font-display text-sm font-bold text-text">Recurring Expense Templates Status</h3>
                    <div className="mt-3 space-y-2 text-xs">
                      {expState.data.recurring_templates.map((t) => (
                        <div key={t.id} className="flex items-center justify-between border-b border-line/60 pb-2">
                          <div>
                            <div className="font-semibold text-text">{t.title}</div>
                            <div className="text-muted">{t.category} · {formatINR(t.amount)} · Day {t.day_of_month}</div>
                          </div>
                          <Badge variant={t.posted_for_period ? "success" : "warning"}>
                            {t.posted_for_period ? `Posted (${t.reference_period})` : `Pending (${t.reference_period})`}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* MODULE J — CASHBOOK & CLOSING REPORTS */}
      {tab === "cashbook" && (
        <>
          {cbState.status === "loading" && <LoadingState label="Generating cashbook report" />}
          {cbState.status === "error" && <ErrorState title="Could not load cashbook report" message={cbState.error.message} onRetry={cbState.reload} />}
          {cbState.status === "success" && cbState.data && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                {cbState.data.accounts.map((acc) => (
                  <StatCard
                    key={acc.code}
                    label={`${acc.name} (${acc.code})`}
                    value={formatINR(acc.current_balance)}
                    hint={`Opening ${formatINR(acc.opening_balance)} · ${acc.ledger_reconciles ? "Ledger reconciles" : "Check ledger"}`}
                    tone={acc.code === "CASH" ? "forest" : acc.code === "UPI" ? "bronze" : "default"}
                  />
                ))}
              </div>

              <Card className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-text">Daily Closing &amp; Cash Difference Report</h2>
                  <span className="text-xs text-muted">
                    Closings: {cbState.data.cash_difference_summary.closing_count} · Cumulative Diff:{" "}
                    <strong>{formatINR(cbState.data.cash_difference_summary.total_difference)}</strong>
                  </span>
                </div>
                <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                  <table className="min-w-[820px] w-full text-left text-xs">
                    <thead className={TABLE_HEAD_CLASS}>
                      <tr>
                        <th className="px-3 py-2">Closing #</th>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2 text-right">Expected Cash</th>
                        <th className="px-3 py-2 text-right">Counted Cash</th>
                        <th className="px-3 py-2 text-right">Difference</th>
                        <th className="px-3 py-2 text-right">UPI Snapshot</th>
                        <th className="px-3 py-2 text-right">Bank Snapshot</th>
                      </tr>
                    </thead>
                    <tbody className={TABLE_BODY_CLASS}>
                      {cbState.data.daily_closings.length === 0 ? (
                        <tr><td colSpan={8} className="px-3 py-4 text-center text-muted">No daily closings in period.</td></tr>
                      ) : (
                        cbState.data.daily_closings.map((c) => (
                          <tr key={c.closing_number}>
                            <td className="px-3 py-2 font-mono">{c.closing_number}</td>
                            <td className="px-3 py-2">{formatDate(c.closing_date)}</td>
                            <td className="px-3 py-2"><Badge variant={c.status === "CLOSED" ? "success" : "warning"}>{c.status}</Badge></td>
                            <td className="px-3 py-2 text-right tabular-nums">{formatINR(c.expected_closing_cash)}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{formatINR(c.actual_counted_cash)}</td>
                            <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatINR(c.difference)}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{formatINR(c.upi_balance_snapshot)}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{formatINR(c.bank_balance_snapshot)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card className="p-4">
                  <h3 className="font-display text-sm font-bold text-text">Employee Salary Payments ({cbState.data.employee_payments.length})</h3>
                  <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                    <table className="min-w-[460px] w-full text-left text-xs">
                      <thead className={TABLE_HEAD_CLASS}>
                        <tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Employee</th><th className="px-3 py-2">Period</th><th className="px-3 py-2">Method</th><th className="px-3 py-2 text-right">Paid</th></tr>
                      </thead>
                      <tbody className={TABLE_BODY_CLASS}>
                        {cbState.data.employee_payments.length === 0 ? (
                          <tr><td colSpan={5} className="px-3 py-4 text-center text-muted">No salary payouts in period.</td></tr>
                        ) : (
                          cbState.data.employee_payments.map((sp) => (
                            <tr key={sp.payment_number}>
                              <td className="px-3 py-2">{formatDate(sp.payment_date)}</td>
                              <td className="px-3 py-2 font-medium">{sp.employee_name}</td>
                              <td className="px-3 py-2">{sp.salary_period}</td>
                              <td className="px-3 py-2">{sp.payment_method}</td>
                              <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatINR(sp.amount)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>

                <Card className="p-5">
                  <h3 className="font-display text-sm font-bold text-text">Account Transfers ({cbState.data.transfers.length})</h3>
                  <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                    <table className="min-w-[460px] w-full text-left text-xs">
                      <thead className={TABLE_HEAD_CLASS}>
                        <tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Account</th><th className="px-3 py-2">Direction</th><th className="px-3 py-2 text-right">Amount</th></tr>
                      </thead>
                      <tbody className={TABLE_BODY_CLASS}>
                        {cbState.data.transfers.length === 0 ? (
                          <tr><td colSpan={4} className="px-3 py-4 text-center text-muted">No transfers in period.</td></tr>
                        ) : (
                          cbState.data.transfers.map((t) => (
                            <tr key={t.transaction_number}>
                              <td className="px-3 py-2">{formatDate(t.date)}</td>
                              <td className="px-3 py-2 font-medium">{t.account}</td>
                              <td className="px-3 py-2">{t.type}</td>
                              <td className="px-3 py-2 text-right font-semibold tabular-nums">
                                {formatINR(Number(t.amount_in) > 0 ? t.amount_in : t.amount_out)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
