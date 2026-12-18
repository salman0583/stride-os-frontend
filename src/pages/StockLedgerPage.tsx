import { useCallback, useState } from "react";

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
import { fetchStockLedger, reverseStockMovement } from "../services/inventory";
import type { StockMovement } from "../types/api";
import { extractErrorMessage } from "../utils/errors";
import { formatDate, formatINR } from "../utils/format";

export function StockLedgerPage() {
  const { can } = useAuth();
  const canAdjust = can("inventory.adjust");

  const [search, setSearch] = useState("");
  const [movementType, setMovementType] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  const [reverseTarget, setReverseTarget] = useState<StockMovement | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loader = useCallback(
    (signal: AbortSignal) =>
      fetchStockLedger(
        { search: search.trim(), movement_type: movementType, date_from: dateFrom, date_to: dateTo, page },
        signal,
      ),
    [search, movementType, dateFrom, dateTo, page],
  );
  const ledger = useAsync(loader);

  async function handleReverse() {
    if (!reverseTarget) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await reverseStockMovement(reverseTarget.id, reason.trim());
      setNotice(`Reversed movement for ${reverseTarget.sku}.`);
      setReverseTarget(null);
      setReason("");
      ledger.reload();
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, "Couldn't reverse movement."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Stock Ledger"
        subtitle="Append-only movement history. Posted entries cannot be edited or deleted."
      />

      <InventorySubNav />

      {notice && <Banner variant="success">{notice}</Banner>}
      {errorMsg && <Banner variant="error">{errorMsg}</Banner>}

      <Card className="grid gap-2.5 px-3 py-2.5 sm:grid-cols-2 xl:grid-cols-[1fr_13rem_10rem_10rem]">
        <input
          aria-label="Search ledger"
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search SKU, product, reference, or reason…"
          className={INPUT_CLASS}
        />
        <select
          aria-label="Movement type"
          value={movementType}
          onChange={(e) => {
            setMovementType(e.target.value);
            setPage(1);
          }}
          className={SELECT_CLASS}
        >
          <option value="">All movement types</option>
          <option value="OPENING_STOCK">Opening Stock</option>
          <option value="PURCHASE_RECEIPT">Purchase Receipt</option>
          <option value="PURCHASE_REVERSAL">Purchase Reversal</option>
          <option value="STOCK_ADJUSTMENT_IN">Adjustment In</option>
          <option value="STOCK_ADJUSTMENT_OUT">Adjustment Out</option>
          <option value="SALE">Sale</option>
          <option value="SALES_RETURN">Sales Return</option>
          <option value="SALE_REVERSAL">Sale Reversal</option>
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

      {ledger.status === "loading" && <LoadingState label="Loading stock ledger" />}
      {ledger.status === "error" && (
        <ErrorState title="Couldn't load stock ledger" message={ledger.error.message} onRetry={ledger.reload} />
      )}
      {ledger.status === "success" && ledger.data.results.length === 0 && (
        <EmptyState title="No stock movements yet" description="Movements appear automatically when opening stock, receipts, or adjustments are posted." />
      )}
      {ledger.status === "success" && ledger.data.results.length > 0 && (
        <div className="space-y-3">
          <div className={TABLE_SHELL_CLASS}>
            <table className="w-full min-w-[740px] text-left">
              <thead className={TABLE_HEAD_CLASS}>
                <tr>
                  <th className="px-2.5 py-2 xl:px-3">Date</th>
                  <th className="px-2.5 py-2 xl:px-3">Product / Variant</th>
                  <th className="px-2.5 py-2 xl:px-3">Type</th>
                  <th className="px-2.5 py-2 text-right xl:px-3">In</th>
                  <th className="px-2.5 py-2 text-right xl:px-3">Out</th>
                  <th className="px-2.5 py-2 text-right xl:px-3">Balance</th>
                  <th className="px-2.5 py-2 text-right xl:px-3">Unit Cost</th>
                  <th className="px-2.5 py-2 xl:px-3">Reference</th>
                  <th className="px-2.5 py-2 xl:px-3">User</th>
                  {canAdjust && <th className="px-2.5 py-2 text-right xl:px-3">Actions</th>}
                </tr>
              </thead>
              <tbody className={TABLE_BODY_CLASS}>
                {ledger.data.results.map((m) => (
                  <tr key={m.id} className={TABLE_ROW_CLASS}>
                    <td className="whitespace-nowrap px-2.5 py-2 text-muted xl:px-3">{formatDate(m.movement_date)}</td>
                    <td className="px-2.5 py-2 xl:px-3">
                      <div className="font-medium text-text">{m.brand_name} {m.product_name}</div>
                      <div className="text-[11px] text-muted">
                        <span className="font-mono">{m.sku}</span> · {m.size}/{m.colour}
                      </div>
                    </td>
                    <td className="px-2.5 py-2 whitespace-nowrap xl:px-3">
                      <Badge variant={m.qty_in > 0 ? "success" : "warning"}>
                        {m.movement_type.replaceAll("_", " ")}
                      </Badge>
                    </td>
                    <td className="px-2.5 py-2 text-right font-medium tabular-nums text-moss xl:px-3">{m.qty_in || "—"}</td>
                    <td className="px-2.5 py-2 text-right font-medium tabular-nums text-brick xl:px-3">{m.qty_out || "—"}</td>
                    <td className="px-2.5 py-2 text-right font-semibold tabular-nums text-text xl:px-3">{m.balance_after}</td>
                    <td className="px-2.5 py-2 text-right whitespace-nowrap tabular-nums xl:px-3">{formatINR(m.unit_cost)}</td>
                    <td className="px-2.5 py-2 text-xs text-muted xl:px-3">
                      <div>{m.reference_type}</div>
                      {m.reason && <div>{m.reason}</div>}
                    </td>
                    <td className="px-2.5 py-2 text-muted xl:px-3">{m.created_by_username}</td>
                    {canAdjust && (
                      <td className="px-2.5 py-2 text-right xl:px-3">
                        {["SALE", "SALES_RETURN", "SALE_REVERSAL"].includes(m.movement_type) ? (
                          <Badge variant="neutral">Via Sales</Badge>
                        ) : !m.is_reversed && !m.reversed_movement ? (
                          <Button
                            variant="dangerOutline"
                            size="sm"
                            leftIcon="rotateCcw"
                            onClick={() => {
                              setReverseTarget(m);
                              setReason("");
                            }}
                          >
                            Reverse
                          </Button>
                        ) : (
                          <Badge variant="neutral">{m.is_reversed ? "Reversed" : "Reversal"}</Badge>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <PaginationBar
            count={ledger.data.count}
            noun="movements"
            hasPrev={Boolean(ledger.data.previous)}
            hasNext={Boolean(ledger.data.next)}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </div>
      )}

      {reverseTarget && (
        <Modal title={`Reverse Movement (${reverseTarget.sku})`} onClose={() => setReverseTarget(null)}>
          <div className="space-y-4">
            <p className="text-sm text-muted">
              This will append a compensating movement of {Math.abs(reverseTarget.qty_delta)} pairs. Historical entries remain preserved.
            </p>
            <FormField id="rev-reason" label="Reason" required>
              <input id="rev-reason" type="text" required value={reason} onChange={(e) => setReason(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setReverseTarget(null)}>Cancel</Button>
              <Button variant="danger" loading={busy} disabled={!reason.trim()} onClick={handleReverse}>Confirm reverse</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
