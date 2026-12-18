import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";

import { ActionMenu } from "../components/ActionMenu";
import { Button, ButtonLink } from "../components/Button";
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
  StatCard,
  TABLE_BODY_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS,
  TABLE_SHELL_CLASS,
} from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { useAuth } from "../modules/auth/AuthContext";
import { cancelPurchase, fetchPurchases } from "../services/purchases";
import type { Purchase, PurchaseStatus } from "../types/api";
import { extractErrorMessage } from "../utils/errors";
import { formatDate, formatINR } from "../utils/format";

const STATUS_BADGE: Record<PurchaseStatus, "neutral" | "warning" | "success" | "danger"> = {
  DRAFT: "neutral",
  PARTIALLY_RECEIVED: "warning",
  RECEIVED: "success",
  CANCELLED: "danger",
};

export function PurchasesPage() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const canManage = can("purchases.manage");
  const canReceive = can("purchases.receive");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<Purchase | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Purchase | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loader = useCallback(
    (signal: AbortSignal) =>
      fetchPurchases(
        { search: search.trim(), status: statusFilter, date_from: dateFrom, date_to: dateTo, page },
        signal,
      ),
    [search, statusFilter, dateFrom, dateTo, page],
  );
  const purchases = useAsync(loader);

  async function handleCancel() {
    if (!cancelTarget) return;
    setBusy(true);
    setActionError(null);
    try {
      await cancelPurchase(cancelTarget.id, cancelReason.trim());
      setNotice(`Purchase ${cancelTarget.purchase_number} cancelled.`);
      setCancelTarget(null);
      setCancelReason("");
      purchases.reload();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Couldn't cancel purchase."));
    } finally {
      setBusy(false);
    }
  }

  const rows = purchases.status === "success" ? purchases.data.results : [];
  const draftCount = rows.filter((p) => p.status === "DRAFT").length;
  const partialCount = rows.filter((p) => p.status === "PARTIALLY_RECEIVED").length;
  const receivedCount = rows.filter((p) => p.status === "RECEIVED").length;
  const pendingPairs = rows.reduce((sum, p) => sum + (p.status === "CANCELLED" ? 0 : p.total_pending_qty), 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Purchases"
        subtitle="Record supplier purchase batches, landed costs, and partial deliveries."
        actions={
          canManage ? (
            <ButtonLink to="/purchases/new" variant="primary" leftIcon="plus">
              Create Purchase
            </ButtonLink>
          ) : undefined
        }
      />

      {purchases.status === "success" && (
        <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
          <StatCard label="Total Purchases" icon="purchases" value={purchases.data.count} tone="forest" />
          <StatCard label="Draft" icon="edit" value={draftCount} />
          <StatCard label="Partially Received" icon="clock" value={partialCount} tone="bronze" />
          <StatCard label="Received" icon="check" value={receivedCount} />
          <StatCard label="Pending Pairs" icon="inventory" value={pendingPairs} hint="On current page" />
        </div>
      )}

      {notice && <Banner variant="success">{notice}</Banner>}
      {actionError && <Banner variant="error">{actionError}</Banner>}

      <Card className="grid gap-2.5 px-3 py-2.5 sm:grid-cols-2 xl:grid-cols-[1fr_11rem_10rem_10rem]">
        <input
          aria-label="Search purchases"
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search by PO number, supplier, or invoice…"
          className={INPUT_CLASS}
        />
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className={SELECT_CLASS}
        >
          <option value="">All statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PARTIALLY_RECEIVED">Partially Received</option>
          <option value="RECEIVED">Received</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <input
          aria-label="From date"
          type="date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setPage(1);
          }}
          className={INPUT_CLASS}
        />
        <input
          aria-label="To date"
          type="date"
          value={dateTo}
          onChange={(e) => {
            setDateTo(e.target.value);
            setPage(1);
          }}
          className={INPUT_CLASS}
        />
      </Card>

      {purchases.status === "loading" && <LoadingState label="Loading purchases" />}
      {purchases.status === "error" && (
        <ErrorState title="Couldn't load purchases" message={purchases.error.message} onRetry={purchases.reload} />
      )}
      {purchases.status === "success" && rows.length === 0 && (
        <EmptyState
          title="No purchases recorded yet"
          description="Create your first supplier purchase to order footwear variants and receive stock."
          action={
            canManage ? (
              <ButtonLink to="/purchases/new" variant="primary" leftIcon="plus">
                Create Purchase
              </ButtonLink>
            ) : undefined
          }
        />
      )}
      {purchases.status === "success" && rows.length > 0 && (
        <div className="space-y-3">
          <div className={TABLE_SHELL_CLASS}>
            <table className="w-full min-w-[640px] text-left">
              <thead className={TABLE_HEAD_CLASS}>
                <tr>
                  <th className="px-2.5 py-2 2xl:px-3.5">Purchase</th>
                  <th className="px-2.5 py-2 2xl:px-3.5">Supplier</th>
                  <th className="px-2.5 py-2 2xl:px-3.5">Date</th>
                  <th className="px-2.5 py-2 2xl:px-3.5">Pairs (Rec / Ord)</th>
                  <th className="px-2.5 py-2 text-right 2xl:px-3.5">Total Cost</th>
                  <th className="px-2.5 py-2 2xl:px-3.5">Status</th>
                  <th className="w-[13rem] px-2.5 py-2 text-right 2xl:px-3.5">Actions</th>
                </tr>
              </thead>
              <tbody className={TABLE_BODY_CLASS}>
                {rows.map((p) => {
                  const menuItems = [];
                  if (canManage && p.status === "DRAFT") {
                    menuItems.push({
                      label: "Edit Draft",
                      icon: "edit" as const,
                      onSelect: () => navigate(`/purchases/${p.id}/edit`),
                    });
                    menuItems.push({
                      label: "Cancel Purchase",
                      icon: "ban" as const,
                      destructive: true,
                      onSelect: () => setCancelTarget(p),
                    });
                  }
                  const canShowReceive = canReceive && (p.status === "DRAFT" || p.status === "PARTIALLY_RECEIVED");
                  return (
                    <tr key={p.id} className={TABLE_ROW_CLASS}>
                      <td className="px-2.5 py-2 2xl:px-3.5">
                        <button
                          type="button"
                          onClick={() => setSelected(p)}
                          className="whitespace-nowrap font-mono text-xs font-semibold text-ink hover:underline"
                        >
                          {p.purchase_number}
                        </button>
                        {p.supplier_invoice_number && (
                          <div className="whitespace-nowrap text-[11px] text-muted">Inv: {p.supplier_invoice_number}</div>
                        )}
                      </td>
                      <td className="px-2.5 py-2 font-medium text-text 2xl:px-3.5">{p.supplier_name}</td>
                      <td className="px-2.5 py-2 whitespace-nowrap text-muted 2xl:px-3.5">{formatDate(p.purchase_date)}</td>
                      <td className="px-2.5 py-2 tabular-nums text-text 2xl:px-3.5">
                        <div className="whitespace-nowrap">
                          <span className="font-semibold">{p.total_received_qty}</span> / {p.total_ordered_qty}
                          {p.total_pending_qty > 0 && p.status !== "CANCELLED" && (
                            <span className="ml-1.5 text-[11px] text-muted">({p.total_pending_qty} pending)</span>
                          )}
                        </div>
                      </td>
                      <td className="px-2.5 py-2 text-right whitespace-nowrap font-semibold tabular-nums text-text 2xl:px-3.5">
                        {formatINR(p.total_cost)}
                      </td>
                      <td className="px-2.5 py-2 whitespace-nowrap 2xl:px-3.5">
                        <Badge variant={STATUS_BADGE[p.status]}>{p.status.replaceAll("_", " ")}</Badge>
                      </td>
                      <td className="px-2.5 py-2 text-right 2xl:px-3.5">
                        <div className="inline-grid grid-cols-[4.5rem_5.875rem_2rem] items-center justify-end gap-1.5">
                          <Button variant="secondary" size="sm" className="w-full justify-center" onClick={() => setSelected(p)}>
                            Details
                          </Button>
                          {canShowReceive ? (
                            <ButtonLink
                              to={`/purchases/${p.id}/receive`}
                              size="sm"
                              variant="soft"
                              leftIcon="tray"
                              className="w-full justify-center border-ink/25"
                            >
                              Receive
                            </ButtonLink>
                          ) : (
                            <span className="inline-block h-8 w-full" aria-hidden="true" />
                          )}
                          {menuItems.length > 0 ? (
                            <ActionMenu label={`Actions for ${p.purchase_number}`} items={menuItems} />
                          ) : (
                            <span className="inline-block size-8" aria-hidden="true" />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <PaginationBar
            count={purchases.data.count}
            noun="purchases"
            hasPrev={Boolean(purchases.data.previous)}
            hasNext={Boolean(purchases.data.next)}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </div>
      )}

      {selected && (
        <Modal
          title={selected.purchase_number}
          subtitle={`${selected.supplier_name} · ${formatDate(selected.purchase_date)} · ${selected.status.replaceAll("_", " ")}`}
          maxWidth="max-w-3xl"
          onClose={() => setSelected(null)}
        >
          <div className="space-y-4">
            <div className={TABLE_SHELL_CLASS}>
              <table className="w-full text-left text-sm">
                <thead className={TABLE_HEAD_CLASS}>
                  <tr>
                    <th className="px-3 py-2.5">SKU</th>
                    <th className="px-3 py-2.5">Size / Colour</th>
                    <th className="px-3 py-2.5 text-right">Ordered</th>
                    <th className="px-3 py-2.5 text-right">Received</th>
                    <th className="px-3 py-2.5 text-right">Pending</th>
                    <th className="px-3 py-2.5 text-right">Landed Cost</th>
                    <th className="px-3 py-2.5 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className={TABLE_BODY_CLASS}>
                  {selected.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2.5 font-mono text-xs font-medium">{item.sku}</td>
                      <td className="px-3 py-2.5">{item.size} / {item.colour}</td>
                      <td className="px-3 py-2.5 text-right">{item.ordered_qty}</td>
                      <td className="px-3 py-2.5 text-right">{item.received_qty}</td>
                      <td className="px-3 py-2.5 text-right font-medium">{item.pending_qty}</td>
                      <td className="px-3 py-2.5 text-right">{formatINR(item.landed_unit_cost)}</td>
                      <td className="px-3 py-2.5 text-right font-semibold">{formatINR(item.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <dl className="grid gap-3 rounded-md border border-line bg-paper/70 p-4 text-sm sm:grid-cols-4">
              <div><dt className="text-xs text-muted">Subtotal</dt><dd className="mt-0.5 font-medium">{formatINR(selected.subtotal)}</dd></div>
              <div><dt className="text-xs text-muted">Discount</dt><dd className="mt-0.5 font-medium">{formatINR(selected.discount_amount)}</dd></div>
              <div><dt className="text-xs text-muted">Freight + Other</dt><dd className="mt-0.5 font-medium">{formatINR(Number(selected.freight_cost) + Number(selected.other_landed_cost))}</dd></div>
              <div><dt className="text-xs text-muted">Invoice Total</dt><dd className="mt-0.5 font-bold text-ink">{formatINR(selected.total_cost)}</dd></div>
            </dl>

            {selected.receipts.length > 0 && (
              <div className="border-t border-line pt-4">
                <h3 className="font-display text-sm font-bold text-text">Receipt Batches ({selected.receipts.length})</h3>
                <ul className="mt-2 space-y-2 text-sm">
                  {selected.receipts.map((r) => (
                    <li key={r.id} className="rounded-md border border-line bg-paper/70 p-3">
                      <div className="font-medium text-text">
                        {formatDate(r.receipt_date)} · By {r.received_by_username}
                        {r.supplier_invoice_number ? ` · Inv ${r.supplier_invoice_number}` : ""}
                      </div>
                      <div className="mt-1 text-xs text-muted">
                        {r.items.map((ri) => `${ri.sku}: +${ri.quantity_received}`).join(", ")}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Modal>
      )}

      {cancelTarget && (
        <Modal title={`Cancel ${cancelTarget.purchase_number}?`} onClose={() => setCancelTarget(null)}>
          <div className="space-y-4">
            <p className="text-sm text-muted">Cancelled draft purchases cannot be received later.</p>
            <FormField id="cancel-reason" label="Reason (optional)">
              <input id="cancel-reason" type="text" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setCancelTarget(null)}>Back</Button>
              <Button variant="danger" loading={busy} onClick={handleCancel}>Confirm cancel</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
