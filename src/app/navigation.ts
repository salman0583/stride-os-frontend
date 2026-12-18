import type { IconName } from "../components/Icon";

export type NavGroup =
  | "Overview"
  | "Catalog"
  | "Purchasing"
  | "Inventory"
  | "Operations"
  | "Administration";

export interface NavItem {
  key: string;
  label: string;
  path: string;
  icon: IconName;
  group: NavGroup;
  /** Capability that makes the item visible. The backend still enforces access. */
  capability: string;
  /** Roadmap phase in which the real screen is built. */
  phase: number;
  /** One line shown on the placeholder screen for unbuilt modules. */
  summary: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    path: "/",
    icon: "dashboard",
    group: "Overview",
    capability: "dashboard.view",
    phase: 0,
    summary: "Daily retail operations overview.",
  },
  {
    key: "products",
    label: "Products",
    path: "/products",
    icon: "products",
    group: "Catalog",
    capability: "products.view",
    phase: 1,
    summary: "Models, brands, categories, colours and sizes.",
  },
  {
    key: "suppliers",
    label: "Suppliers",
    path: "/suppliers",
    icon: "suppliers",
    group: "Catalog",
    capability: "suppliers.manage",
    phase: 1,
    summary: "Wholesalers, contacts, phone numbers and GSTIN details.",
  },
  {
    key: "purchases",
    label: "Purchases",
    path: "/purchases",
    icon: "purchases",
    group: "Purchasing",
    capability: "purchases.view",
    phase: 2,
    summary: "Record supplier purchases and receive stock batch by batch.",
  },
  {
    key: "inventory",
    label: "Inventory",
    path: "/inventory",
    icon: "inventory",
    group: "Inventory",
    capability: "inventory.view",
    phase: 2,
    summary: "Stock by model, size and colour, with a full movement history.",
  },
  {
    key: "sales",
    label: "Quick Sales",
    path: "/quick-sales",
    icon: "sales",
    group: "Operations",
    capability: "sales.create",
    phase: 3,
    summary: "Pick a model, pick a size, take payment in cash or UPI.",
  },
  {
    key: "employees",
    label: "Employees",
    path: "/employees",
    icon: "users",
    group: "Operations",
    capability: "employees.view",
    phase: 4,
    summary: "Shop staff register, monthly salary obligations, and salary payouts.",
  },
  {
    key: "expenses",
    label: "Expenses",
    path: "/expenses",
    icon: "expenses",
    group: "Operations",
    capability: "expenses.view",
    phase: 4,
    summary: "Rent, electricity and other shop running costs.",
  },
  {
    key: "cashbook",
    label: "Cashbook",
    path: "/cashbook",
    icon: "cashbook",
    group: "Operations",
    capability: "cashbook.view",
    phase: 4,
    summary: "Cash, UPI, and bank collections, transfers, and daily closing.",
  },
  {
    key: "reports",
    label: "Reports",
    path: "/reports",
    icon: "reports",
    group: "Operations",
    capability: "reports.view",
    phase: 5,
    summary: "Sales, inventory, purchases, expenses, cashbook, P&L & exports.",
  },
  {
    key: "users",
    label: "Users",
    path: "/users",
    icon: "users",
    group: "Administration",
    capability: "users.manage",
    phase: 1,
    summary: "Create and manage owner and staff accounts.",
  },
  {
    key: "audit",
    label: "Audit History",
    path: "/audit",
    icon: "audit",
    group: "Administration",
    capability: "audit.view",
    phase: 1,
    summary: "Append-only security and administration log.",
  },
  {
    key: "settings",
    label: "Settings",
    path: "/settings",
    icon: "settings",
    group: "Administration",
    capability: "settings.manage",
    phase: 1,
    summary: "Shop details and preferences.",
  },
];

export const NAV_GROUPS: NavGroup[] = [
  "Overview",
  "Catalog",
  "Purchasing",
  "Inventory",
  "Operations",
  "Administration",
];
