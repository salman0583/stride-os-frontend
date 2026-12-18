import type { ReactNode } from "react";

import { BrandMark } from "./BrandMark";
import { Button, Spinner } from "./Button";
import { Icon } from "./Icon";

export function LoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <div className="space-y-3 rounded-lg border border-line bg-card p-6" role="status" aria-label={label}>
      <div className="flex items-center gap-2.5 text-sm font-medium text-muted">
        <Spinner className="size-4 text-ink" />
        <span>{label}…</span>
      </div>
      <div className="space-y-2.5 pt-1">
        <div className="h-4 w-2/3 animate-pulse rounded bg-sage/70" />
        <div className="h-4 w-full animate-pulse rounded bg-paper" />
        <div className="h-4 w-5/6 animate-pulse rounded bg-paper" />
      </div>
    </div>
  );
}

export function ErrorState({
  title = "Couldn't load this",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className="rounded-lg border border-brick/25 bg-brick-soft p-5">
      <div className="flex items-start gap-3">
        <Icon name="alert" className="mt-0.5 size-5 shrink-0 text-brick" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-sm font-semibold text-brick">{title}</p>
          <p className="mt-1 text-sm text-text">{message}</p>
          {onRetry && (
            <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
              Try again
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-line bg-card px-6 py-12 text-center">
      <span className="mb-4 grid size-11 place-items-center rounded-lg bg-sage text-ink">
        <Icon name="tray" className="size-5" />
      </span>
      <h2 className="font-display text-lg font-semibold text-text">{title}</h2>
      <p className="mt-1.5 max-w-md text-sm text-muted">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function FullPageSpinner() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-paper text-ink">
      <BrandMark className="size-11" />
      <div className="flex items-center gap-2 text-sm font-medium text-muted">
        <Spinner className="size-4 text-ink" label="Loading STRIDE OS" />
        <span>Loading STRIDE OS…</span>
      </div>
    </div>
  );
}
