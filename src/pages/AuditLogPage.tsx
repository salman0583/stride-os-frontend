import { useCallback, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { Button } from "../components/Button";
import { EmptyState, ErrorState, LoadingState } from "../components/states";
import {
  Badge,
  Card,
  INPUT_CLASS,
  PageHeader,
  PaginationBar,
  SELECT_CLASS,
  TABLE_BODY_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS,
  TABLE_SHELL_CLASS,
} from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { fetchAuditLogs } from "../services/audit";
import { formatDateTime } from "../utils/format";

const EVENT_LABELS: Record<string, string> = {
  "auth.login_success": "Signed in",
  "auth.login_failed": "Failed sign-in",
  "auth.logout": "Signed out",
  "accounts.owner_initial_created": "Initial owner created",
  "accounts.user_created": "Staff account created",
  "accounts.user_updated": "User profile updated",
  "accounts.user_activated": "User activated",
  "accounts.user_deactivated": "User deactivated",
  "accounts.password_reset": "Staff password reset",
  "shop.settings_updated": "Shop settings updated",
  "products.category_created": "Category created",
  "products.category_updated": "Category updated",
  "products.brand_created": "Brand created",
  "products.brand_updated": "Brand updated",
  "products.product_created": "Product created",
  "products.product_updated": "Product updated",
  "products.variant_created": "Variant created",
  "products.variant_updated": "Variant updated",
  "suppliers.supplier_created": "Supplier created",
  "suppliers.supplier_updated": "Supplier updated",
  "purchases.purchase_created": "Purchase created",
  "purchases.purchase_updated": "Purchase draft updated",
  "purchases.purchase_cancelled": "Purchase cancelled",
  "purchases.purchase_received": "Stock received",
  "inventory.opening_stock_posted": "Opening stock posted",
  "inventory.stock_adjustment_posted": "Stock adjustment posted",
  "inventory.movement_reversed": "Stock movement reversed",
};

function describeMetadata(metadata: Record<string, unknown>, entityType: string, entityId: string): string {
  const parts: string[] = [];
  if (entityType) {
    parts.push(entityId ? `${entityType} (${entityId.slice(0, 8)}…)` : entityType);
  }
  if (typeof metadata.username === "string") parts.push(`user: ${metadata.username}`);
  if (typeof metadata.attempted_username === "string") parts.push(`attempted: ${metadata.attempted_username}`);
  if (typeof metadata.purchase_number === "string") parts.push(`PO: ${metadata.purchase_number}`);
  if (typeof metadata.sku === "string") parts.push(`SKU: ${metadata.sku}`);
  if (typeof metadata.name === "string") parts.push(metadata.name);
  if (Array.isArray(metadata.changed_fields) && metadata.changed_fields.length > 0) {
    parts.push(`fields: ${metadata.changed_fields.join(", ")}`);
  }
  return parts.join(" · ") || "—";
}

export function AuditLogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [outcome, setOutcome] = useState(searchParams.get("outcome") ?? "");
  const [page, setPage] = useState(1);
  const actor = searchParams.get("actor") ?? "";

  const loader = useCallback(
    (signal: AbortSignal) => fetchAuditLogs({ search: search.trim(), outcome, actor, page }, signal),
    [search, outcome, actor, page],
  );
  const logs = useAsync(loader);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Audit History"
        subtitle="Append-only security and operations log. Entries cannot be edited or deleted."
        actions={
          actor ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearchParams({});
                setPage(1);
              }}
            >
              Clear user filter ({actor})
            </Button>
          ) : undefined
        }
      />

      <Card className="grid gap-2.5 px-3 py-2.5 sm:grid-cols-[1fr_12rem]">
        <div>
          <label htmlFor="audit-search" className="sr-only">Search audit history</label>
          <input
            id="audit-search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by user, event, or record ID…"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="audit-outcome" className="sr-only">Filter by outcome</label>
          <select
            id="audit-outcome"
            value={outcome}
            onChange={(e) => {
              setOutcome(e.target.value);
              setPage(1);
            }}
            className={SELECT_CLASS}
          >
            <option value="">All outcomes</option>
            <option value="SUCCESS">Success</option>
            <option value="FAILURE">Failure</option>
          </select>
        </div>
      </Card>

      {logs.status === "loading" && <LoadingState label="Loading audit history" />}
      {logs.status === "error" && (
        <ErrorState title="Couldn't load audit history" message={logs.error.message} onRetry={logs.reload} />
      )}
      {logs.status === "success" && logs.data.results.length === 0 && (
        <EmptyState title="No audit entries found" description="Try clearing the search or outcome filter." />
      )}
      {logs.status === "success" && logs.data.results.length > 0 && (
        <div className="space-y-3">
          <div className={TABLE_SHELL_CLASS}>
            <table className="w-full min-w-[660px] text-left">
              <thead className={TABLE_HEAD_CLASS}>
                <tr>
                  <th className="px-3 py-2">Date &amp; Time</th>
                  <th className="px-3 py-2">User</th>
                  <th className="px-3 py-2">Activity</th>
                  <th className="px-3 py-2">Relevant Record</th>
                  <th className="px-3 py-2">Outcome</th>
                </tr>
              </thead>
              <tbody className={TABLE_BODY_CLASS}>
                {logs.data.results.map((entry) => {
                  const ok = entry.outcome === "SUCCESS";
                  return (
                    <tr key={entry.id} className={TABLE_ROW_CLASS}>
                      <td className="whitespace-nowrap px-3 py-2 text-muted">{formatDateTime(entry.created_at)}</td>
                      <td className="px-3 py-2 font-medium text-text">{entry.actor_username || "Anonymous"}</td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-text">{EVENT_LABELS[entry.event] ?? entry.event}</div>
                        <div className="font-mono text-[11px] text-muted">{entry.event}</div>
                      </td>
                      <td className="px-3 py-2 text-xs text-muted">
                        {describeMetadata(entry.metadata, entry.entity_type, entry.entity_id)}
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant={ok ? "success" : "danger"}>{entry.outcome}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <PaginationBar
            count={logs.data.count}
            noun="entries"
            hasPrev={Boolean(logs.data.previous)}
            hasNext={Boolean(logs.data.next)}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </div>
      )}
    </div>
  );
}
