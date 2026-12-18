import { useCallback, useState, type FormEvent } from "react";

import { Button } from "../components/Button";
import { InventorySubNav } from "../components/InventorySubNav";
import { EmptyState, ErrorState, LoadingState } from "../components/states";
import {
  Banner,
  Card,
  FormField,
  INPUT_CLASS,
  Modal,
  PageHeader,
  StatCard,
  TABLE_BODY_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS,
  TABLE_SHELL_CLASS,
} from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { fetchOpeningStock, postOpeningStock } from "../services/inventory";
import { extractErrorMessage } from "../utils/errors";
import { formatDate, formatINR } from "../utils/format";

interface EntryDraft {
  quantity: string;
  unitCost: string;
  referenceNote: string;
}

export function OpeningStockPage() {
  const loader = useCallback((signal: AbortSignal) => fetchOpeningStock(signal), []);
  const opening = useAsync(loader);

  const [valuationDate, setValuationDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [drafts, setDrafts] = useState<Record<string, EntryDraft>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (opening.status === "loading") return <LoadingState label="Loading opening stock" />;
  if (opening.status === "error") {
    return <ErrorState title="Couldn't load opening stock" message={opening.error.message} onRetry={opening.reload} />;
  }

  const { summary, pending_variants, entries } = opening.data;

  const readyItems = pending_variants
    .map((v) => {
      const d = drafts[v.id];
      const qty = Number(d?.quantity || 0);
      const cost = d?.unitCost?.trim() ?? "";
      return { variant: v, qty, cost, note: d?.referenceNote?.trim() ?? "" };
    })
    .filter((item) => item.qty > 0 && item.cost !== "");

  const batchTotal = readyItems.reduce((sum, item) => sum + item.qty * (Number(item.cost) || 0), 0);

  function updateDraft(variantId: string, patch: Partial<EntryDraft>) {
    setDrafts((prev) => ({
      ...prev,
      [variantId]: {
        quantity: prev[variantId]?.quantity ?? "",
        unitCost: prev[variantId]?.unitCost ?? "",
        referenceNote: prev[variantId]?.referenceNote ?? "",
        ...patch,
      },
    }));
  }

  function handleReview(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (readyItems.length === 0) {
      setError("Enter both physical quantity and actual unit cost for at least one pending variant.");
      return;
    }
    setConfirmOpen(true);
  }

  async function confirmPost() {
    setPosting(true);
    setError(null);
    try {
      await postOpeningStock(
        readyItems.map((item) => ({
          variant: item.variant.id,
          quantity: item.qty,
          unit_cost: item.cost,
          valuation_date: valuationDate,
          reference_note: item.note,
        })),
      );
      setConfirmOpen(false);
      setDrafts({});
      setNotice(`Posted opening stock for ${readyItems.length} variant(s).`);
      opening.reload();
    } catch (err) {
      setConfirmOpen(false);
      setError(extractErrorMessage(err, "Couldn't post opening stock."));
    } finally {
      setPosting(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Opening Stock"
        subtitle="Enter physical opening counts and actual unit costs per variant."
      />

      <InventorySubNav />

      <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Total Variants" value={summary.total_variants} />
        <StatCard label="Entered" value={summary.entered_variants} tone="forest" />
        <StatCard label="Pending" value={summary.pending_variants} tone="bronze" />
        <StatCard label="Total Opening Qty" value={summary.total_opening_quantity} />
        <StatCard label="Opening Valuation" value={formatINR(summary.total_opening_valuation)} />
      </div>

      {notice && <Banner variant="success">{notice}</Banner>}
      {error && <Banner variant="error">{error}</Banner>}

      {pending_variants.length === 0 ? (
        <EmptyState
          title="All active variants have opening stock posted"
          description="Use Purchases or Stock Adjustments for new stock arrivals and corrections."
        />
      ) : (
        <form onSubmit={handleReview} noValidate className="space-y-3.5">
          <Card className="flex flex-wrap items-end justify-between gap-3 px-3.5 py-2.5">
            <FormField id="os-date" label="Stock valuation date" required>
              <input id="os-date" type="date" required value={valuationDate} onChange={(e) => setValuationDate(e.target.value)} className={INPUT_CLASS} />
            </FormField>
            <Button type="submit">Review &amp; Post ({readyItems.length} selected)</Button>
          </Card>

          <div className={TABLE_SHELL_CLASS}>
            <table className="w-full min-w-[680px] text-left">
              <thead className={TABLE_HEAD_CLASS}>
                <tr>
                  <th className="px-3 py-2">Variant</th>
                  <th className="px-3 py-2">Size / Colour</th>
                  <th className="px-3 py-2">Physical Qty</th>
                  <th className="px-3 py-2">Actual Unit Cost (₹)</th>
                  <th className="px-3 py-2">Reference Note</th>
                </tr>
              </thead>
              <tbody className={TABLE_BODY_CLASS}>
                {pending_variants.map((v) => {
                  const d = drafts[v.id] ?? { quantity: "", unitCost: "", referenceNote: "" };
                  return (
                    <tr key={v.id} className={TABLE_ROW_CLASS}>
                      <td className="px-3 py-2">
                        <div className="font-medium text-text">{v.brand_name} {v.product_name}</div>
                        <div className="font-mono text-xs text-muted">{v.sku}</div>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">{v.size} · {v.colour}</td>
                      <td className="px-3 py-2">
                        <input
                          aria-label={`Opening quantity for ${v.sku}`}
                          type="number"
                          min={0}
                          value={d.quantity}
                          onChange={(e) => updateDraft(v.id, { quantity: e.target.value })}
                          className={`${INPUT_CLASS} w-24`}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          aria-label={`Opening unit cost for ${v.sku}`}
                          type="text"
                          inputMode="decimal"
                          value={d.unitCost}
                          onChange={(e) => updateDraft(v.id, { unitCost: e.target.value })}
                          placeholder="0.00"
                          className={`${INPUT_CLASS} w-28`}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          aria-label={`Note for ${v.sku}`}
                          type="text"
                          value={d.referenceNote}
                          onChange={(e) => updateDraft(v.id, { referenceNote: e.target.value })}
                          placeholder="Rack / batch note"
                          className={INPUT_CLASS}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </form>
      )}

      {entries.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="font-display text-base font-bold text-text">Posted Opening Stock Entries</h2>
          <div className={TABLE_SHELL_CLASS}>
            <table className="w-full min-w-[640px] text-left">
              <thead className={TABLE_HEAD_CLASS}>
                <tr>
                  <th className="px-3 py-2">SKU</th>
                  <th className="px-3 py-2">Product</th>
                  <th className="px-3 py-2 text-right">Qty</th>
                  <th className="px-3 py-2 text-right">Unit Cost</th>
                  <th className="px-3 py-2 text-right">Total Value</th>
                  <th className="px-3 py-2">Date</th>
                </tr>
              </thead>
              <tbody className={TABLE_BODY_CLASS}>
                {entries.map((entry) => (
                  <tr key={entry.id} className={TABLE_ROW_CLASS}>
                    <td className="px-3 py-2 whitespace-nowrap font-mono text-xs font-semibold">{entry.sku}</td>
                    <td className="px-3 py-2">{entry.brand_name} {entry.product_name} ({entry.size}/{entry.colour})</td>
                    <td className="px-3 py-2 text-right font-medium tabular-nums">{entry.quantity}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">{formatINR(entry.unit_cost)}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap font-semibold tabular-nums">{formatINR(entry.total_value)}</td>
                    <td className="px-3 py-2 whitespace-nowrap text-muted">{formatDate(entry.valuation_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {confirmOpen && (
        <Modal title="Confirm Opening Stock Posting" onClose={() => setConfirmOpen(false)}>
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Posting {readyItems.length} variant(s) totaling {formatINR(batchTotal)} on {formatDate(valuationDate)}.
              Opening stock cannot be entered twice for the same variant.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setConfirmOpen(false)}>Cancel</Button>
              <Button type="button" loading={posting} onClick={confirmPost}>Confirm post</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
