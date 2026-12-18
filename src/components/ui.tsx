import { useEffect, type ReactNode } from "react";

import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";

export const INPUT_CLASS =
  "min-h-9 w-full rounded-lg border border-line-strong bg-card px-3 text-sm text-text placeholder:text-muted/75 transition-colors focus:border-ink focus:ring-2 focus:ring-ink/15 focus:outline-none";

export const SELECT_CLASS =
  "min-h-9 w-full rounded-lg border border-line-strong bg-card px-3 text-sm text-text transition-colors focus:border-ink focus:ring-2 focus:ring-ink/15 focus:outline-none";

export const TEXTAREA_CLASS =
  "w-full rounded-lg border border-line-strong bg-card px-3 py-2 text-sm text-text placeholder:text-muted/75 transition-colors focus:border-ink focus:ring-2 focus:ring-ink/15 focus:outline-none";

export const FILTER_BAR_CLASS = "px-3 py-2.5";

export const TABLE_SHELL_CLASS = "overflow-x-auto rounded-xl border border-line bg-card shadow-2xs";
export const TABLE_HEAD_CLASS = "border-b border-line bg-paper/85 text-[11px] font-semibold uppercase tracking-wider text-muted";
export const TABLE_BODY_CLASS = "divide-y divide-line/80 bg-card text-[13px]";
export const TABLE_ROW_CLASS = "transition-colors hover:bg-sage/30";
export const TABLE_TH_CLASS = "px-3 py-2 font-semibold whitespace-nowrap";
export const TABLE_TD_CLASS = "px-3 py-2 align-middle";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
      <div className="min-w-0 flex-1 basis-60">
        <h1 className="font-display text-xl font-bold tracking-tight text-text sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-0.5 max-w-2xl text-xs text-muted sm:text-[13px]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={`min-w-0 rounded-xl border border-line bg-card shadow-2xs ${className}`}>{children}</section>;
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
  valueTone = "default",
  compact = true,
  className = "",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: IconName;
  tone?: "default" | "forest" | "bronze";
  valueTone?: "default" | "positive" | "negative";
  compact?: boolean;
  className?: string;
}) {
  const accent =
    tone === "forest"
      ? "border-l-4 border-l-ink"
      : tone === "bronze"
        ? "border-l-4 border-l-bronze"
        : "";
  const valColor =
    valueTone === "positive"
      ? "text-moss"
      : valueTone === "negative"
        ? "text-brick"
        : "text-text";
  const isMoney = typeof value === "string" && /₹/.test(value);

  return (
    <div
      className={`min-w-0 rounded-xl border border-line bg-card shadow-2xs transition-shadow hover:shadow-xs ${
        compact ? "flex h-full flex-col justify-between px-3.5 py-2.5" : "p-4"
      } ${accent} ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-muted leading-tight">{label}</div>
        {icon && (
          <span
            className={`grid shrink-0 place-items-center rounded-lg bg-paper text-muted ${
              compact ? "size-6" : "size-7"
            }`}
          >
            <Icon name={icon} className="size-3.5" />
          </span>
        )}
      </div>
      <div className={compact ? "mt-1" : "mt-2"}>
        <div
          className={`font-display font-bold ${
            isMoney
              ? compact
                ? "whitespace-nowrap tabular-nums text-base sm:text-lg 2xl:text-[1.35rem]"
                : "whitespace-nowrap tabular-nums text-lg sm:text-xl 2xl:text-2xl"
              : compact
                ? "break-words leading-snug text-base sm:text-lg"
                : "break-words leading-snug text-lg sm:text-xl"
          } ${valColor}`}
        >
          {value}
        </div>
        {hint && (
          <div className={compact ? "mt-0.5 text-[11px] leading-snug text-muted" : "mt-1.5 text-xs leading-relaxed text-muted"}>
            {hint}
          </div>
        )}
      </div>
    </div>
  );
}

type BadgeVariant = "neutral" | "success" | "warning" | "danger" | "bronze" | "forest";

const BADGE_STYLES: Record<BadgeVariant, string> = {
  neutral: "bg-paper text-muted border border-line",
  success: "bg-moss-soft text-moss border border-moss/15",
  warning: "bg-bronze-soft text-[#7d5827] border border-bronze/25",
  bronze: "bg-bronze-soft text-[#7d5827] border border-bronze/25",
  forest: "bg-sage text-ink border border-ink/15",
  danger: "bg-brick-soft text-brick border border-brick/20",
};

export function Badge({ variant = "neutral", children }: { variant?: BadgeVariant; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ${BADGE_STYLES[variant]}`}>
      {children}
    </span>
  );
}

export function Banner({
  variant = "info",
  children,
}: {
  variant?: "success" | "error" | "info";
  children: ReactNode;
}) {
  if (variant === "error") {
    return (
      <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-brick/25 bg-brick-soft px-4 py-3 text-sm text-brick">
        <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
        <span>{children}</span>
      </div>
    );
  }
  if (variant === "success") {
    return (
      <div role="status" className="flex items-start gap-2.5 rounded-xl border border-moss/25 bg-moss-soft px-4 py-3 text-sm text-moss">
        <Icon name="check" className="mt-0.5 size-4 shrink-0" />
        <span>{children}</span>
      </div>
    );
  }
  return (
    <div role="status" className="rounded-xl border border-line bg-sage/60 px-4 py-3 text-sm text-text">
      {children}
    </div>
  );
}

export function FormField({
  id,
  label,
  required = false,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-medium text-text">
        {label}
        {required && <span className="ml-0.5 text-bronze" aria-hidden="true"> *</span>}
      </label>
      <div className="mt-1.5">{children}</div>
      {hint && !error && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {error && <p className="mt-1 text-xs font-medium text-brick">{error}</p>}
    </div>
  );
}

export function Modal({
  title,
  subtitle,
  maxWidth = "max-w-md",
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  maxWidth?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 grid place-items-center bg-text/45 p-3 backdrop-blur-[1px] sm:p-4">
      <div className={`max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-xl border border-line bg-card p-4 shadow-xl sm:p-5`}>
        <div className="flex items-start justify-between gap-4 border-b border-line pb-3">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-text sm:text-lg">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="grid size-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-paper hover:text-text"
          >
            <Icon name="close" className="size-4" />
          </button>
        </div>
        <div className="pt-3.5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = "Confirm",
  destructive = false,
  loading = false,
  error,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal title={title} onClose={onCancel}>
      <div className="space-y-4">
        {error && <Banner variant="error">{error}</Banner>}
        <p className="text-sm leading-relaxed text-muted">{message}</p>
        <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="button"
            variant={destructive ? "danger" : "primary"}
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function PaginationBar({
  count,
  noun,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
}: {
  count: number;
  noun: string;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-line pt-2.5 text-xs font-medium text-muted">
      <span>
        {count} {noun}
      </span>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" leftIcon="chevronLeft" disabled={!hasPrev} onClick={onPrev}>
          Previous
        </Button>
        <Button variant="secondary" size="sm" rightIcon="chevronRight" disabled={!hasNext} onClick={onNext}>
          Next
        </Button>
      </div>
    </div>
  );
}
