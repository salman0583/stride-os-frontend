import type { IconName } from "./Icon";
import { Icon } from "./Icon";

export interface TabOption<T extends string> {
  key: T;
  label: string;
  icon?: IconName;
  count?: number;
}

export function Tabs<T extends string>({
  items,
  active,
  onChange,
  ariaLabel,
}: {
  items: ReadonlyArray<TabOption<T>>;
  active: T;
  onChange: (key: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex items-center gap-1 overflow-x-auto border-b border-line"
    >
      {items.map((t) => {
        const isActive = active === t.key;
        return (
          <button
            key={t.key}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(t.key)}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-xs font-semibold transition-colors sm:text-[13px] ${
              isActive
                ? "border-ink bg-sage/55 text-ink rounded-t-lg"
                : "border-transparent text-muted hover:bg-card/70 hover:text-text rounded-t-lg"
            }`}
          >
            {t.icon && <Icon name={t.icon} className="size-3.5 shrink-0" />}
            <span>{t.label}</span>
            {t.count !== undefined && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none ${
                  isActive ? "bg-ink/12 text-ink" : "bg-card text-muted border border-line"
                }`}
              >
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
