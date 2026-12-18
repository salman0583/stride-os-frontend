import { NavLink } from "react-router-dom";

import { useAuth } from "../modules/auth/AuthContext";

const TABS = [
  { to: "/inventory", label: "Stock Overview", capability: "inventory.view", end: true },
  { to: "/inventory/opening-stock", label: "Opening Stock", capability: "inventory.opening_stock.manage", end: false },
  { to: "/inventory/ledger", label: "Stock Ledger", capability: "inventory.view", end: false },
  { to: "/inventory/valuation", label: "Stock Valuation", capability: "valuation.view", end: false },
];

export function InventorySubNav() {
  const { can } = useAuth();
  const visible = TABS.filter((t) => can(t.capability));
  return (
    <nav
      aria-label="Inventory sections"
      className="flex items-center gap-1 overflow-x-auto border-b border-line"
    >
      {visible.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end={t.end}
          className={({ isActive }) =>
            `inline-flex shrink-0 items-center whitespace-nowrap border-b-2 px-3 py-2 text-xs font-semibold transition-colors sm:text-[13px] ${
              isActive
                ? "border-ink bg-sage/55 text-ink rounded-t-lg"
                : "border-transparent text-muted hover:bg-card/70 hover:text-text rounded-t-lg"
            }`
          }
        >
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}
