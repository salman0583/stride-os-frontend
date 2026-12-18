import { useState, type FormEvent } from "react";

import { Button } from "../components/Button";
import { ErrorState, LoadingState } from "../components/states";
import {
  Banner,
  Card,
  FormField,
  INPUT_CLASS,
  PageHeader,
  TEXTAREA_CLASS,
} from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { fetchShopSettings, saveShopSettings } from "../services/shop";
import type { ShopSettings, ShopSettingsInput } from "../types/api";
import { extractErrorMessage, extractFieldErrors } from "../utils/errors";
import { formatDateTime } from "../utils/format";

function toFormInput(d: ShopSettings): ShopSettingsInput {
  return {
    shop_name: d.shop_name,
    business_display_name: d.business_display_name,
    owner_name: d.owner_name,
    shop_phone: d.shop_phone,
    email: d.email,
    address: d.address,
    country: d.country,
    currency: d.currency,
    currency_symbol: d.currency_symbol,
    timezone: d.timezone,
    gstin: d.gstin,
    business_logo: d.business_logo,
  };
}

function ShopSettingsForm({ initialData }: { initialData: ShopSettings }) {
  const [form, setForm] = useState<ShopSettingsInput>(() => toFormInput(initialData));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<{ at: string; by: string }>({
    at: initialData.updated_at,
    by: initialData.updated_by_username,
  });

  function setField<K extends keyof ShopSettingsInput>(key: K, value: ShopSettingsInput[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setSaveError(null);
    setFieldErrors({});
    setSavedAt(null);
    try {
      const updated = await saveShopSettings(form);
      setForm(toFormInput(updated));
      setSavedAt(updated.updated_at);
      setLastUpdated({ at: updated.updated_at, by: updated.updated_by_username });
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setSaveError(extractErrorMessage(err, "Couldn't save shop settings."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="w-full space-y-5">
      {savedAt && <Banner variant="success">Shop settings saved ({formatDateTime(savedAt)}).</Banner>}
      {saveError && <Banner variant="error">{saveError}</Banner>}

      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <div className="grid gap-5 xl:grid-cols-12 xl:items-start">
          <Card className="p-5 sm:p-6 xl:col-span-7">
          <h2 className="font-display text-base font-bold text-text">Business Identity</h2>
          <p className="mt-0.5 text-xs text-muted">Shown on store profile and printed or digital headers.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <FormField id="shop_name" label="Shop name" required error={fieldErrors.shop_name}>
              <input
                id="shop_name"
                type="text"
                required
                value={form.shop_name}
                onChange={(e) => setField("shop_name", e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField id="business_display_name" label="Business display name" required error={fieldErrors.business_display_name}>
              <input
                id="business_display_name"
                type="text"
                required
                value={form.business_display_name}
                onChange={(e) => setField("business_display_name", e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField id="owner_name" label="Owner name" required error={fieldErrors.owner_name}>
              <input
                id="owner_name"
                type="text"
                required
                value={form.owner_name}
                onChange={(e) => setField("owner_name", e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField id="shop_phone" label="Shop phone number" required error={fieldErrors.shop_phone}>
              <input
                id="shop_phone"
                type="tel"
                required
                value={form.shop_phone}
                onChange={(e) => setField("shop_phone", e.target.value)}
                placeholder="+91 98765 43210"
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField id="email" label="Email address (optional)" error={fieldErrors.email}>
              <input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => setField("email", e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField id="gstin" label="GSTIN (optional)" error={fieldErrors.gstin}>
              <input
                id="gstin"
                type="text"
                maxLength={15}
                value={form.gstin}
                onChange={(e) => setField("gstin", e.target.value.toUpperCase())}
                placeholder="15-character GSTIN"
                className={`${INPUT_CLASS} font-mono uppercase`}
              />
            </FormField>

            <div className="sm:col-span-2">
              <FormField id="address" label="Shop address (optional)" error={fieldErrors.address}>
                <textarea
                  id="address"
                  rows={3}
                  value={form.address}
                  onChange={(e) => setField("address", e.target.value)}
                  className={TEXTAREA_CLASS}
                />
              </FormField>
            </div>

            <div className="sm:col-span-2">
              <FormField id="business_logo" label="Business logo URL (optional)" error={fieldErrors.business_logo}>
                <input
                  id="business_logo"
                  type="text"
                  value={form.business_logo}
                  onChange={(e) => setField("business_logo", e.target.value)}
                  placeholder="https://... or /logo.png"
                  className={INPUT_CLASS}
                />
              </FormField>
            </div>
          </div>
        </Card>

          <Card className="p-5 sm:p-6 xl:col-span-5">
            <h2 className="font-display text-base font-bold text-text">Regional &amp; Currency Preferences</h2>
            <p className="mt-0.5 text-xs text-muted">Controls how dates and rupee amounts are formatted.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-2">
            <FormField id="country" label="Country" required error={fieldErrors.country}>
              <input
                id="country"
                type="text"
                required
                value={form.country}
                onChange={(e) => setField("country", e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField id="currency" label="Currency" required error={fieldErrors.currency}>
              <input
                id="currency"
                type="text"
                required
                maxLength={10}
                value={form.currency}
                onChange={(e) => setField("currency", e.target.value.toUpperCase())}
                className={`${INPUT_CLASS} uppercase`}
              />
            </FormField>

            <FormField id="currency_symbol" label="Currency symbol" required error={fieldErrors.currency_symbol}>
              <input
                id="currency_symbol"
                type="text"
                required
                maxLength={8}
                value={form.currency_symbol}
                onChange={(e) => setField("currency_symbol", e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField id="timezone" label="Timezone" required error={fieldErrors.timezone}>
              <input
                id="timezone"
                type="text"
                required
                value={form.timezone}
                onChange={(e) => setField("timezone", e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>
            </div>
          </Card>
        </div>

        <Card className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-6">
          <p className="text-xs text-muted">
            Last updated: {formatDateTime(lastUpdated.at)}
            {lastUpdated.by ? ` by ${lastUpdated.by}` : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              leftIcon="refresh"
              onClick={() => {
                setForm(toFormInput(initialData));
                setFieldErrors({});
                setSaveError(null);
              }}
            >
              Reset
            </Button>
            <Button type="submit" loading={saving} leftIcon="check">
              Save settings
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
}

export function ShopSettingsPage() {
  const settings = useAsync(fetchShopSettings);

  if (settings.status === "loading") return <LoadingState label="Loading shop settings" />;
  if (settings.status === "error") {
    return <ErrorState title="Couldn't load shop settings" message={settings.error.message} onRetry={settings.reload} />;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Settings"
        subtitle="Configure store identity, phone, GSTIN, currency, and timezone."
      />
      <ShopSettingsForm key={settings.data.updated_at} initialData={settings.data} />
    </div>
  );
}
