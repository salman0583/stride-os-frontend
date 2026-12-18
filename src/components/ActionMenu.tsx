import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { Icon, type IconName } from "./Icon";

export interface ActionMenuItem {
  label: string;
  icon?: IconName;
  destructive?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
  to?: string;
}

export function ActionMenu({
  label = "More actions",
  items,
  align = "right",
}: {
  label?: string;
  items: ActionMenuItem[];
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (items.length === 0) return null;

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => setOpen((v) => !v)}
        className="grid size-8 place-items-center rounded-lg border border-line-strong bg-card text-text shadow-2xs transition-colors hover:border-ink/45 hover:bg-sage/70 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        <Icon name="dots" className="size-4" />
      </button>

      {open && (
        <div
          role="menu"
          className={`absolute ${align === "right" ? "right-0" : "left-0"} z-30 mt-1.5 min-w-44 rounded-lg border border-line bg-card p-1 shadow-lg ring-1 ring-black/5`}
        >
          {items.map((item) => {
            const cls = `flex min-h-9 w-full items-center gap-2 rounded-md px-3 text-left text-xs font-medium transition-colors ${
              item.destructive
                ? "text-brick hover:bg-brick-soft"
                : "text-text hover:bg-paper"
            } disabled:pointer-events-none disabled:opacity-45`;

            if (item.to) {
              return (
                <Link
                  key={item.label}
                  role="menuitem"
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className={cls}
                >
                  {item.icon && <Icon name={item.icon} className="size-3.5 shrink-0" />}
                  <span>{item.label}</span>
                </Link>
              );
            }

            return (
              <button
                key={item.label}
                role="menuitem"
                type="button"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onSelect?.();
                }}
                className={cls}
              >
                {item.icon && <Icon name={item.icon} className="size-3.5 shrink-0" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
