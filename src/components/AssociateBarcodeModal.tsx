import { useEffect, useState } from "react";

import { fetchVariants, updateVariant } from "../services/products";
import type { ProductVariant } from "../types/api";
import { extractErrorMessage } from "../utils/errors";
import { formatINR } from "../utils/format";
import { Button } from "./Button";
import { Badge, Banner, FormField, INPUT_CLASS, Modal } from "./ui";

interface Props {
  barcode: string;
  onAssociated: (variant: ProductVariant) => void;
  onClose: () => void;
}

export function AssociateBarcodeModal({ barcode, onAssociated, onClose }: Props) {
  const [search, setSearch] = useState("");
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(null);
    fetchVariants({ search: search.trim() || undefined, is_active: "true" }, controller.signal)
      .then((res) => {
        setVariants(res.results);
      })
      .catch((err) => {
        if ((err as Error).name !== "AbortError") {
          setLoadError(extractErrorMessage(err, "Unable to search registered product variants."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [search]);

  const selectedVariant = variants.find((v) => v.id === selectedId) ?? null;

  async function handleSave() {
    if (!selectedVariant) return;
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await updateVariant(selectedVariant.id, { barcode });
      onAssociated(updated);
    } catch (err) {
      setSaveError(extractErrorMessage(err, "Could not associate this manufacturer barcode."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title="Associate Manufacturer Barcode"
      subtitle={`Map scanned box barcode "${barcode}" to an existing active product variant.`}
      maxWidth="max-w-lg"
      onClose={onClose}
    >
      <div className="space-y-3.5">
        <Banner variant="info">
          Barcode: <span className="font-mono font-semibold">{barcode}</span>. Never creates new products — select a registered SKU below.
        </Banner>

        {saveError && <Banner variant="error">{saveError}</Banner>}

        <FormField id="assoc-variant-search" label="Find registered variant">
          <input
            id="assoc-variant-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product name, brand, SKU, size, or colour..."
            className={INPUT_CLASS}
            autoFocus
          />
        </FormField>

        <div className="max-h-60 overflow-y-auto rounded-lg border border-line divide-y divide-line">
          {loading ? (
            <div className="px-3 py-6 text-center text-xs text-muted">Searching variants...</div>
          ) : loadError ? (
            <div className="px-3 py-4 text-xs text-brick">{loadError}</div>
          ) : variants.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-muted">
              No active variants matched. Register the product & variant in Products first.
            </div>
          ) : (
            variants.map((v) => {
              const selected = selectedId === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedId(v.id)}
                  className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs transition-colors ${
                    selected ? "bg-sage/75 ring-1 ring-inset ring-ink/30" : "hover:bg-paper/70"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-medium text-text">
                      {v.brand_name} {v.product_name}
                    </div>
                    <div className="text-[11px] text-muted">
                      Size {v.size} · {v.colour} · SKU <span className="font-mono">{v.sku}</span>
                    </div>
                    {v.barcode && (
                      <div className="mt-0.5 text-[11px] text-amber-700">
                        Current barcode: <span className="font-mono">{v.barcode}</span> (will be replaced)
                      </div>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-semibold text-text tabular-nums">{formatINR(v.default_price)}</div>
                    {selected && <Badge variant="forest">Selected</Badge>}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={!selectedVariant}
            loading={saving}
            onClick={() => void handleSave()}
          >
            Save barcode link
          </Button>
        </div>
      </div>
    </Modal>
  );
}
