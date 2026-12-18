import type { ButtonHTMLAttributes } from "react";
import { Link, type LinkProps } from "react-router-dom";

import { Icon, type IconName } from "./Icon";

export type ButtonVariant = "primary" | "secondary" | "outline" | "soft" | "danger" | "dangerOutline" | "ghost";
export type ButtonSize = "sm" | "md";

const BASE_BUTTON =
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed";

const STYLES: Record<ButtonVariant, string> = {
  primary:
    "bg-ink text-white shadow-xs hover:bg-ink-soft active:scale-[0.99] disabled:bg-ink/45",
  secondary:
    "border border-line-strong bg-card text-text shadow-2xs hover:border-ink/40 hover:bg-paper disabled:bg-paper disabled:text-muted",
  outline:
    "border border-ink/40 bg-card text-ink hover:bg-sage/60 disabled:opacity-50",
  soft:
    "border border-ink/20 bg-sage/85 text-ink hover:bg-sage disabled:opacity-50",
  danger:
    "bg-brick text-white shadow-xs hover:bg-brick/90 active:scale-[0.99] disabled:bg-brick/45",
  dangerOutline:
    "border border-brick/35 bg-card text-brick shadow-2xs hover:bg-brick-soft disabled:opacity-50",
  ghost:
    "bg-transparent text-muted hover:bg-paper hover:text-text disabled:opacity-50",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "min-h-8 px-2.5 text-xs",
  md: "min-h-9 px-3.5 text-sm",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  leftIcon,
  rightIcon,
  className = "",
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: IconName;
  rightIcon?: IconName;
}) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={`${BASE_BUTTON} ${STYLES[variant]} ${SIZES[size]} ${className}`}
    >
      {loading ? (
        <Spinner className="size-4" />
      ) : (
        leftIcon && <Icon name={leftIcon} className="size-4 shrink-0" />
      )}
      <span>{children}</span>
      {!loading && rightIcon && <Icon name={rightIcon} className="size-4 shrink-0" />}
    </button>
  );
}

export function ButtonLink({
  variant = "secondary",
  size = "md",
  leftIcon,
  rightIcon,
  className = "",
  children,
  ...rest
}: LinkProps & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: IconName;
  rightIcon?: IconName;
}) {
  return (
    <Link
      {...rest}
      className={`${BASE_BUTTON} ${STYLES[variant]} ${SIZES[size]} ${className}`}
    >
      {leftIcon && <Icon name={leftIcon} className="size-4 shrink-0" />}
      <span>{children}</span>
      {rightIcon && <Icon name={rightIcon} className="size-4 shrink-0" />}
    </Link>
  );
}

export function Spinner({ className = "size-4", label }: { className?: string; label?: string }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.2" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
