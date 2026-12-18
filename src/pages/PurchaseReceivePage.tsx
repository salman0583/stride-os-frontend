import { useCallback, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { Button, ButtonLink } from "../components/Button";
import { ErrorState, LoadingState } from "../components/states";
import {
  Badge,
  Banner,
  Card,
  FormField,
  INPUT_CLASS,
  Modal,
  PageHeader,
  TABLE_BODY_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS,
  TABLE_SHELL_CLASS,
} from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { fetchPurchase, receivePurchase } from "../services/purchases";
import type { Purchase } from "../types/api";
import { extractErrorMessage } from "../utils/errors";
import { formatDate, formatINR } from "../utils/format";

function ReceiveForm({ purchase }: { purchase: Purchase }) {
  const navigate = useNavigate();
  const [receiptDate, setReceiptDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [invoiceNumber, setInvoiceNumber] = useState(purchase.supplier_invoice_number);
  const [notes, setNotes] = useState("");
  const [quantities, setQuantities] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const item of purchase.items) {
      initial[item.id] = String(item.pending_qty);
    }
    return initial;
  });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const linesToReceive = purchase.items
    .map((item) => ({ item, qty: Number(quantities[item.id] || 0) }))
    .filter((entry) => entry.qty > 0);

  function onPreSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (linesToReceive.length === 0) {
      setError("Enter a positive receiving quantity for at least one pending item.");
      return;
    }
    setConfirmOpen(true);
  }

  async function confirmReceive() {
    setSubmitting(true);
    setError(null);
    try {
      await receivePurchase(purchase.id, {
        receipt_date: receiptDate,
        supplier_invoice_number: invoiceNumber.trim(),
        notes: notes.trim(),
        items: linesToReceive.map((l) => ({
          purchase_item: l.item.id,
          quantity_received: l.qty,
        })),
      });
      navigate("/purchases");
    } catch (err) {
      setConfirmOpen(false);
      setError(extractErrorMessage(err, "Couldn't post stock receipt."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onPreSubmit} noValidate className="space-y-4">
      {error && <Banner variant="error">{error}</Banner>}

      <Card className="grid gap-3.5 p-4 sm:grid-cols-3 sm:p-5">
        <FormField id="rec-date" label="Receipt date" required>
          <input id="rec-date" type="date" required value={receiptDate} onChange={(e) => setReceiptDate(e.target.value)} className={INPUT_CLASS} />
        </FormField>
        <FormField id="rec-invoice" label="Supplier invoice number">
          <input id="rec-invoice" type="text" value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} className={INPUT_CLASS} />
        </FormField>
        <FormField id="rec-notes" label="Notes">
          <input id="rec-notes" type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className={INPUT_CLASS} />
        </FormField>
      </Card>

      <div className={TABLE_SHELL_CLASS}>
        <table className="w-full min-w-[660px] text-left">
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              <th className="px-3 py-2">Product / Variant</th>
              <th className="px-3 py-2 text-right">Ordered</th>
              <th className="px-3 py-2 text-right">Received</th>
              <th className="px-3 py-2 text-right">Pending</th>
              <th className="px-3 py-2 text-right">Landed Cost</th>
              <th className="px-3 py-2 text-right">Receive Now</th>
            </tr>
          </thead>
          <tbody className={TABLE_BODY_CLASS}>
            {purchase.items.map((item) => (
              <tr key={item.id} className={TABLE_ROW_CLASS}>
                <td className="px-3 py-2">
                  <div className="font-medium text-text">{item.brand_name} {item.product_name}</div>
                  <div className="text-xs text-muted">
                    Size {item.size} · {item.colour} · <span className="font-mono">{item.sku}</span>
                  </div>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{item.ordered_qty}</td>
                <td className="px-3 py-2 text-right tabular-nums">{item.received_qty}</td>
                <td className="px-3 py-2 text-right">
                  <Badge variant={item.pending_qty > 0 ? "warning" : "success"}>{item.pending_qty}</Badge>
                </td>
                <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">{formatINR(item.landed_unit_cost)}</td>
                <td className="px-3 py-2 text-right">
                  <input
                    aria-label={`Receive quantity for ${item.sku}`}
                    type="number"
                    min={0}
                    max={item.pending_qty}
                    disabled={item.pending_qty === 0}
                    value={quantities[item.id] ?? "0"}
                    onChange={(e) => setQuantities((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    className={`${INPUT_CLASS} ml-auto w-24 text-right`}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex justify-end gap-2">
        <ButtonLink to="/purchases" variant="secondary">
          Back
        </ButtonLink>
        <Button type="submit" leftIcon="tray">Post stock receipt</Button>
      </div>

      {confirmOpen && (
        <Modal title="Confirm Stock Receipt" onClose={() => setConfirmOpen(false)}>
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Posting will add {linesToReceive.reduce((s, l) => s + l.qty, 0)} pairs to inventory and recalculate moving weighted average costs.
            </p>
            <ul className="space-y-1.5 rounded-md border border-line bg-paper/70 p-3 text-xs">
              {linesToReceive.map(({ item, qty }) => (
                <li key={item.id}>
                  <span className="font-mono font-semibold">{item.sku}</span>: +{qty} pairs (remaining pending: {item.pending_qty - qty})
                </li>
              ))}
            </ul>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setConfirmOpen(false)}>Cancel</Button>
              <Button type="button" loading={submitting} onClick={confirmReceive}>Confirm receive</Button>
            </div>
          </div>
        </Modal>
      )}
    </form>
  );
}

export function PurchaseReceivePage() {
  const { id } = useParams();
  const loader = useCallback((signal: AbortSignal) => fetchPurchase(id ?? "", signal), [id]);
  const purchase = useAsync(loader);

  if (purchase.status === "loading") return <LoadingState label="Loading purchase" />;
  if (purchase.status === "error") return <ErrorState message={purchase.error.message} onRetry={purchase.reload} />;

  return (
    <div className="space-y-4">
      <PageHeader
        title={`Receive Stock: ${purchase.data.purchase_number}`}
        subtitle={`${purchase.data.supplier_name} · Ordered ${formatDate(purchase.data.purchase_date)} · ${purchase.data.total_pending_qty} pairs pending`}
        actions={<Badge variant="bronze">{purchase.data.status.replaceAll("_", " ")}</Badge>}
      />
      <ReceiveForm purchase={purchase.data} />
    </div>
  );
}
