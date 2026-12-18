import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";

import { AuthProvider } from "../modules/auth/AuthContext";

export function renderApp(ui: ReactElement, route = "/") {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>{ui}</AuthProvider>
    </MemoryRouter>,
  );
}

export const OWNER = {
  id: "1",
  username: "owner",
  full_name: "Salman Syed",
  role: "OWNER" as const,
  capabilities: [
    "dashboard.view", "sales.view", "sales.create", "sales.return", "sales.reverse",
    "products.view", "products.manage", "suppliers.manage",
    "purchases.view", "purchases.create", "purchases.manage", "purchases.receive",
    "inventory.view", "inventory.adjust", "inventory.opening_stock.manage",
    "employees.view", "employees.manage",
    "expenses.view", "expenses.manage",
    "cashbook.view", "cashbook.manage",
    "reports.view", "valuation.view",
    "users.manage", "settings.manage", "audit.view",
  ],
};

export const STAFF = {
  id: "2",
  username: "staff1",
  full_name: "Asha",
  role: "STAFF" as const,
  capabilities: ["dashboard.view", "sales.view", "sales.create", "products.view", "inventory.view"],
};
