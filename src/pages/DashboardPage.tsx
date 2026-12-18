import { useCallback, useState } from "react";

import { Button, ButtonLink } from "../components/Button";
import { EmptyState, ErrorState, LoadingState } from "../components/states";
import {
  Badge,
  Card,
  PageHeader,
  StatCard,
  TABLE_BODY_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS,
  TABLE_SHELL_CLASS,
} from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { useAuth } from "../modules/auth/AuthContext";
import { fetchHealth } from "../services/health";
import { fetchBusinessDashboard } from "../services/reports";
import { fetchPublicShopProfile } from "../services/shop";
import { formatDate, formatDateTime, formatINR, greetingFor, todayISO } from "../utils/format";

function monthStartOf(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`;
}

function moneyPolarity(val: string | null | undefined): "default" | "positive" | "negative" {
  if (!val) return "default";
  const num = Number(val);
  if (!Number.isFinite(num) || num === 0) return "default";
  return num < 0 ? "negative" : "positive";
}

function SystemStatus() {
  const health = useAsync(fetchHealth);

  if (health.status === "loading") return <LoadingState label="Checking server status" />;
  if (health.status === "error") {
    return <ErrorState title="Server not reachable" message={health.error.message} onRetry={health.reload} />;
  }
  const { data } = health;
  const ok = data.status === "ok";
  return (
    <dl className="grid gap-4 sm:grid-cols-3">
      <div>
        <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">Application Server</dt>
        <dd className="mt-1.5">
          <Badge variant={ok ? "success" : "danger"}>{ok ? "Operational" : "Needs attention"}</Badge>
        </dd>
      </div>
      <div>
        <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">MySQL Database</dt>
        <dd className="mt-1.5">
          <Badge variant={data.checks.database === "ok" ? "success" : "danger"}>
            {data.checks.database === "ok" ? "Connected" : "Not connected"}
          </Badge>
        </dd>
      </div>
      <div>
        <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">Last Checked</dt>
        <dd className="mt-1.5 text-sm font-medium text-text">{formatDateTime(data.timestamp)}</dd>
      </div>
    </dl>
  );
}

export function DashboardPage() {
  const { user, can } = useAuth();
  const initialToday = todayISO();
  const [asOfDate, setAsOfDate] = useState(initialToday);
  const [dateFrom, setDateFrom] = useState(() => monthStartOf(initialToday));
  const [dateTo, setDateTo] = useState(initialToday);

  const shop = useAsync(fetchPublicShopProfile);

  const dashLoader = useCallback(
    (signal: AbortSignal) =>
      fetchBusinessDashboard({ date: asOfDate, date_from: dateFrom, date_to: dateTo }, signal),
    [asOfDate, dateFrom, dateTo],
  );
  const dash = useAsync(dashLoader);

  const firstName = user?.full_name.split(" ")[0] ?? "";
  const rawShopName = shop.status === "success" ? shop.data.shop_name : "";
  const shopName = !rawShopName || rawShopName === "Footwear Shop OS" ? "STRIDE OS Store" : rawShopName;

  const d = dash.status === "success" ? dash.data : null;
  const hasOperationalData = Boolean(
    d &&
      ((d.today?.transactions ?? 0) > 0 ||
        (d.monthly && Number(d.monthly.sales) !== 0) ||
        (d.inventory && (d.inventory.total_pairs_on_hand > 0 || d.inventory.total_products > 0)) ||
        d.recent_transactions.length > 0),
  );

  const isFiltered = asOfDate !== initialToday || dateFrom !== monthStartOf(initialToday) || dateTo !== initialToday;
  const hasFullPeriodSnapshot = Boolean(
    hasOperationalData && d?.monthly && d?.inventory && d?.inventory.current_valuation !== null,
  );
  const compactDateInputClass =
    "mt-0.5 block w-full rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs text-text shadow-2xs transition focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/15 sm:w-auto";

  return (
    <div className="space-y-4">
      <PageHeader
        title={`${greetingFor()}, ${firstName}`}
        subtitle={`${shopName} · Operations overview for ${formatDate(asOfDate)}`}
        actions={
          <div className="flex flex-wrap gap-2">
            {can("sales.create") && (
              <ButtonLink to="/quick-sales" variant="primary" size="sm" leftIcon="plus">
                Quick Sale
              </ButtonLink>
            )}
            {can("purchases.manage") && (
              <ButtonLink to="/purchases/new" variant="secondary" size="sm" leftIcon="purchases">
                New Purchase
              </ButtonLink>
            )}
            {can("inventory.opening_stock.manage") && (
              <ButtonLink to="/inventory/opening-stock" variant="secondary" size="sm" leftIcon="inventory">
                Opening Stock
              </ButtonLink>
            )}
            {can("reports.view") && (
              <ButtonLink to="/reports" variant="soft" size="sm" leftIcon="reports">
                Financial Reports
              </ButtonLink>
            )}
          </div>
        }
      />

      {/* Compact Date Filter Strip */}
      <Card className="px-3.5 py-2.5">
        <div className="flex flex-col gap-2.5 xl:flex-row xl:items-end xl:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted xl:pb-1.5">
            <Badge variant="forest">Period</Badge>
            <span>
              Snapshot <strong className="text-text">{formatDate(asOfDate)}</strong> · Range{" "}
              <strong className="text-text">
                {formatDate(dateFrom)} – {formatDate(dateTo)}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex lg:flex-wrap lg:items-end lg:gap-2.5">
            <div className="min-w-0">
              <label htmlFor="dash-as-of" className="block text-[10px] font-semibold uppercase tracking-wider text-muted">
                Daily Snapshot
              </label>
              <input
                id="dash-as-of"
                type="date"
                className={compactDateInputClass}
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="dash-from" className="block text-[10px] font-semibold uppercase tracking-wider text-muted">
                Period From
              </label>
              <input
                id="dash-from"
                type="date"
                className={compactDateInputClass}
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="dash-to" className="block text-[10px] font-semibold uppercase tracking-wider text-muted">
                Period To
              </label>
              <input
                id="dash-to"
                type="date"
                className={compactDateInputClass}
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button
                size="sm"
                variant={isFiltered ? "outline" : "secondary"}
                leftIcon="refresh"
                className="w-full sm:w-auto"
                onClick={() => {
                  const t = todayISO();
                  setAsOfDate(t);
                  setDateFrom(monthStartOf(t));
                  setDateTo(t);
                }}
              >
                Reset
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {dash.status === "loading" && <LoadingState label="Loading store KPIs" />}
      {dash.status === "error" && (
        <ErrorState title="Could not load business metrics" message={dash.error.message} onRetry={dash.reload} />
      )}

      {d && (
        <>
          {/* Section 1: Today's Counter Pulse */}
          {hasOperationalData && d.today && (
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Today&apos;s Counter Pulse ({formatDate(asOfDate)})
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
                {d.today.sales !== null && (
                  <StatCard
                    compact
                    label="Today's Net Sales"
                    icon="sales"
                    value={formatINR(d.today.sales)}
                    hint={`${d.today.transactions ?? 0} bills · Returns ${formatINR(d.today.returns_refund ?? "0")}`}
                    tone="forest"
                  />
                )}
                {d.today.cash_collections !== null && (
                  <StatCard
                    compact
                    label="Cash Collections"
                    icon="wallet"
                    value={formatINR(d.today.cash_collections)}
                    hint="Physical cash drawer tender"
                  />
                )}
                {d.today.upi_collections !== null && (
                  <StatCard
                    compact
                    label="UPI Collections"
                    icon="check"
                    value={formatINR(d.today.upi_collections)}
                    hint="Tracked separately from cash"
                  />
                )}
                {d.today.expenses !== null && (
                  <StatCard
                    compact
                    label="Today's Expenses"
                    icon="expenses"
                    value={formatINR(d.today.expenses)}
                    hint="Posted operating expenses"
                  />
                )}
                {d.today.gross_profit !== null && (
                  <StatCard
                    compact
                    className="sm:col-span-2 md:col-span-1"
                    label="Today's Gross Profit"
                    icon="reports"
                    value={formatINR(d.today.gross_profit)}
                    valueTone={moneyPolarity(d.today.gross_profit)}
                    hint="Net sales less MWA COGS"
                    tone="bronze"
                  />
                )}
              </div>
            </section>
          )}

          {/* Section 2: Period Performance & Store Health */}
          <section className="space-y-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Period Summary &amp; Inventory Snapshot
            </h2>
            <div
              className={
                hasFullPeriodSnapshot
                  ? "grid grid-cols-1 gap-2.5 sm:grid-cols-6 xl:grid-cols-12"
                  : "grid grid-cols-1 gap-2.5 sm:grid-cols-3"
              }
            >
              <StatCard
                compact
                className={hasFullPeriodSnapshot ? "sm:col-span-3 xl:col-span-3" : ""}
                label="Active Store"
                icon="shield"
                value={shopName}
                hint={`${user?.role === "OWNER" ? "Owner" : "Staff"} · @${user?.username ?? ""}`}
                tone="forest"
              />
              {hasOperationalData && d.monthly && (
                <>
                  <StatCard
                    compact
                    className={hasFullPeriodSnapshot ? "sm:col-span-3 xl:col-span-3" : ""}
                    label="Period Sales"
                    icon="sales"
                    value={formatINR(d.monthly.sales)}
                    hint={`Gross ${formatINR(d.monthly.gross_sales)} · GP ${formatINR(d.monthly.gross_profit)}`}
                  />
                  <StatCard
                    compact
                    className={hasFullPeriodSnapshot ? "sm:col-span-3 xl:col-span-3" : ""}
                    label="Period Expenses"
                    icon="expenses"
                    value={formatINR(d.monthly.expenses)}
                    hint="Posted operating expenses"
                  />
                  <StatCard
                    compact
                    className={hasFullPeriodSnapshot ? "sm:col-span-3 xl:col-span-3" : ""}
                    label="Operating Profit"
                    icon="reports"
                    value={formatINR(d.monthly.operating_profit)}
                    valueTone={moneyPolarity(d.monthly.operating_profit)}
                    hint="Gross Profit less Operating Expenses"
                    tone="bronze"
                  />
                </>
              )}
              {d.inventory && (
                <>
                  {d.inventory.current_valuation !== null && (
                    <StatCard
                      compact
                      className={hasFullPeriodSnapshot ? "sm:col-span-2 xl:col-span-4" : ""}
                      label="Inventory Valuation"
                      icon="inventory"
                      value={Number(d.inventory.current_valuation) > 0 ? formatINR(d.inventory.current_valuation) : "No valued stock"}
                      hint={`${d.inventory.total_pairs_on_hand} sellable pairs · MWA`}
                      tone="bronze"
                    />
                  )}
                  <StatCard
                    compact
                    className={hasFullPeriodSnapshot ? "sm:col-span-2 xl:col-span-4" : ""}
                    label="Catalog & Variants"
                    icon="products"
                    value={`${d.inventory.total_products} products`}
                    hint={`${d.inventory.total_variants} tracked variants`}
                  />
                  <StatCard
                    compact
                    className={hasFullPeriodSnapshot ? "sm:col-span-2 xl:col-span-4" : ""}
                    label="Low-Stock Alerts"
                    icon="alert"
                    value={d.inventory.low_stock_count}
                    valueTone={d.inventory.low_stock_count > 0 ? "negative" : "default"}
                    hint={`Active variants <= ${d.inventory.low_stock_threshold} pairs`}
                  />
                </>
              )}
            </div>
          </section>

          {!hasOperationalData && (
            <EmptyState
              title="No shop data yet"
              description="Sales, stock, valuation and profit will appear here once opening stock, purchases, expenses, or counter sales are recorded."
            />
          )}

          {/* Section 3: Actionable Insights */}
          {(d.best_selling_products.length > 0 || (d.inventory && d.inventory.low_stock_items.length > 0)) && (
            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-text">Best-Selling Products (Period)</h2>
                    <p className="text-xs text-muted">Top footwear models ranked by net pairs sold</p>
                  </div>
                  {can("reports.view") && (
                    <ButtonLink to="/reports" size="sm" variant="ghost" rightIcon="arrowRight">
                      Sales report
                    </ButtonLink>
                  )}
                </div>
                {d.best_selling_products.length === 0 ? (
                  <p className="mt-3 rounded-lg border border-dashed border-line bg-paper/60 p-3.5 text-sm text-muted">
                    No active sales recorded in this period.
                  </p>
                ) : (
                  <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                    <table className="w-full min-w-0 text-left">
                      <thead className={TABLE_HEAD_CLASS}>
                        <tr>
                          <th className="px-2.5 py-2 sm:px-3">Product</th>
                          <th className="px-2 py-2 text-right whitespace-nowrap sm:px-3">Pairs</th>
                          <th className="px-2.5 py-2 text-right sm:px-3">Revenue</th>
                        </tr>
                      </thead>
                      <tbody className={TABLE_BODY_CLASS}>
                        {d.best_selling_products.map((p) => (
                          <tr key={p.product_id} className={TABLE_ROW_CLASS}>
                            <td className="px-2.5 py-2 font-medium text-text sm:px-3">{p.product_name}</td>
                            <td className="px-2 py-2 text-right font-semibold tabular-nums sm:px-3">{p.net_pairs_sold}</td>
                            <td className="px-2.5 py-2 text-right whitespace-nowrap font-medium tabular-nums sm:px-3">{formatINR(p.sales_revenue)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              <Card className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-text">Low-Stock Products</h2>
                    <p className="text-xs text-muted">Active SKUs at or below threshold ({d.inventory?.low_stock_threshold ?? 3} pairs)</p>
                  </div>
                  {can("inventory.view") && (
                    <ButtonLink to="/inventory" size="sm" variant="ghost" rightIcon="arrowRight">
                      Open Inventory
                    </ButtonLink>
                  )}
                </div>
                {!d.inventory || d.inventory.low_stock_items.length === 0 ? (
                  <p className="mt-3 rounded-lg border border-dashed border-line bg-paper/60 p-3.5 text-sm text-muted">
                    All active tracked variants are above the low-stock threshold.
                  </p>
                ) : (
                  <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                    <table className="w-full min-w-0 text-left text-sm">
                      <thead className={TABLE_HEAD_CLASS}>
                        <tr>
                          <th className="px-2.5 py-2 sm:px-3.5">SKU</th>
                          <th className="px-2.5 py-2 sm:px-3.5">Product</th>
                          <th className="px-2.5 py-2 sm:px-3.5">Size / Colour</th>
                          <th className="px-2.5 py-2 text-right whitespace-nowrap sm:px-3.5">On Hand</th>
                        </tr>
                      </thead>
                      <tbody className={TABLE_BODY_CLASS}>
                        {d.inventory.low_stock_items.map((item) => (
                          <tr key={item.variant_id} className={TABLE_ROW_CLASS}>
                            <td className="px-2.5 py-2 font-mono text-xs sm:px-3.5">{item.sku}</td>
                            <td className="px-2.5 py-2 font-medium text-text sm:px-3.5">{item.product_name}</td>
                            <td className="px-2.5 py-2 text-xs text-muted sm:px-3.5">{item.size} · {item.colour}</td>
                            <td className="px-2.5 py-2 text-right font-semibold text-brick tabular-nums sm:px-3.5">{item.qty_on_hand}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* Section 4: Recent Transactions */}
          {d.recent_transactions.length > 0 && (
            <Card className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-text">Recent Transactions</h2>
                  <p className="text-xs text-muted">
                    {can("expenses.view") || can("purchases.view")
                      ? "Latest counter bills, expenses, and supplier purchases"
                      : "Latest counter bills"}
                  </p>
                </div>
                {can("sales.view") && (
                  <ButtonLink to="/quick-sales" size="sm" variant="ghost" rightIcon="arrowRight">
                    Sales History
                  </ButtonLink>
                )}
              </div>
              <div className={`${TABLE_SHELL_CLASS} mt-3`}>
                <table className="min-w-[640px] w-full text-left">
                  <thead className={TABLE_HEAD_CLASS}>
                    <tr>
                      <th className="px-3 py-2">Type</th>
                      <th className="px-3 py-2">Reference</th>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Details</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className={TABLE_BODY_CLASS}>
                    {d.recent_transactions.map((tx) => (
                      <tr key={`${tx.type}-${tx.id}`} className={TABLE_ROW_CLASS}>
                        <td className="px-3 py-2">
                          <Badge variant={tx.type === "SALE" ? "success" : tx.type === "EXPENSE" ? "warning" : "forest"}>
                            {tx.type}
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-text">{tx.reference}</td>
                        <td className="px-4 py-2.5 whitespace-nowrap text-muted">{formatDate(tx.date)}</td>
                        <td className="px-4 py-2.5 text-text">{tx.description}</td>
                        <td className="px-4 py-2.5 text-xs text-muted">{tx.status}</td>
                        <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-text">{formatINR(tx.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      {/* Store Session & Module Navigation Footer */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
            <div>
              <h2 className="font-display text-base font-bold text-text">Store Session &amp; Quick Navigation</h2>
              <p className="text-xs text-muted">
                {shopName} · {shop.status === "success" ? `${shop.data.currency} (${shop.data.currency_symbol}) · ${shop.data.timezone}` : "INR (₹) · Asia/Kolkata"}
              </p>
            </div>
            <Badge variant={user?.is_active === false ? "danger" : "success"}>
              {user?.is_active === false ? "Inactive Account" : "Active Session"}
            </Badge>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {can("sales.create") && <ButtonLink to="/quick-sales" size="sm" variant="secondary" leftIcon="sales">Quick Sales</ButtonLink>}
            {can("products.view") && <ButtonLink to="/products" size="sm" variant="secondary" leftIcon="products">Products</ButtonLink>}
            {can("suppliers.manage") && <ButtonLink to="/suppliers" size="sm" variant="secondary" leftIcon="suppliers">Suppliers</ButtonLink>}
            {can("purchases.view") && <ButtonLink to="/purchases" size="sm" variant="secondary" leftIcon="purchases">Purchases</ButtonLink>}
            {can("inventory.view") && <ButtonLink to="/inventory" size="sm" variant="secondary" leftIcon="inventory">Inventory</ButtonLink>}
            {can("employees.view") && <ButtonLink to="/employees" size="sm" variant="secondary" leftIcon="users">Employees</ButtonLink>}
            {can("expenses.view") && <ButtonLink to="/expenses" size="sm" variant="secondary" leftIcon="expenses">Expenses</ButtonLink>}
            {can("cashbook.view") && <ButtonLink to="/cashbook" size="sm" variant="secondary" leftIcon="cashbook">Cashbook</ButtonLink>}
            {can("reports.view") && <ButtonLink to="/reports" size="sm" variant="secondary" leftIcon="reports">Reports &amp; P&amp;L</ButtonLink>}
            {can("settings.manage") && <ButtonLink to="/settings" size="sm" variant="secondary" leftIcon="settings">Settings</ButtonLink>}
            {can("users.manage") && <ButtonLink to="/users" size="sm" variant="secondary" leftIcon="users">Users</ButtonLink>}
            {can("audit.view") && <ButtonLink to="/audit" size="sm" variant="secondary" leftIcon="audit">Audit History</ButtonLink>}
          </div>

          <div className="mt-4 border-t border-line pt-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">KPI Calculation Basis</div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-muted">
              {(d?.calculation_notes ?? [
                "Metrics reflect real persisted transactions using Decimal arithmetic.",
                "Stock valuation follows Moving Weighted Average (MWA).",
              ]).map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="font-display text-base font-bold text-text">System Health</h2>
          <p className="mt-0.5 text-xs text-muted">Database and server connectivity check</p>
          <div className="mt-4">
            <SystemStatus />
          </div>
        </Card>
      </div>
    </div>
  );
}
