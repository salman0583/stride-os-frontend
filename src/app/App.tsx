import type { ReactNode } from "react";
import { Route, Routes } from "react-router-dom";

import { AppLayout } from "../layouts/AppLayout";
import { RequireAuth, RequireCapability } from "../modules/auth/guards";
import { AuditLogPage } from "../pages/AuditLogPage";
import { CashbookPage } from "../pages/CashbookPage";
import { DashboardPage } from "../pages/DashboardPage";
import { EmployeesPage } from "../pages/EmployeesPage";
import { ExpensesPage } from "../pages/ExpensesPage";
import { InventoryPage } from "../pages/InventoryPage";
import { LoginPage } from "../pages/LoginPage";
import { ModulePage } from "../pages/ModulePage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { OpeningStockPage } from "../pages/OpeningStockPage";
import { ProductsPage } from "../pages/ProductsPage";
import { PurchaseCreatePage } from "../pages/PurchaseCreatePage";
import { PurchaseReceivePage } from "../pages/PurchaseReceivePage";
import { PurchasesPage } from "../pages/PurchasesPage";
import { QuickSalesPage } from "../pages/QuickSalesPage";
import { ReportsPage } from "../pages/ReportsPage";
import { ShopSettingsPage } from "../pages/ShopSettingsPage";
import { StockLedgerPage } from "../pages/StockLedgerPage";
import { StockValuationPage } from "../pages/StockValuationPage";
import { SuppliersPage } from "../pages/SuppliersPage";
import { UsersPage } from "../pages/UsersPage";
import { NAV_ITEMS, type NavItem } from "./navigation";

function renderNavElement(item: NavItem): ReactNode {
  switch (item.key) {
    case "dashboard":
      return <DashboardPage />;
    case "products":
      return <ProductsPage />;
    case "suppliers":
      return <SuppliersPage />;
    case "purchases":
      return <PurchasesPage />;
    case "inventory":
      return <InventoryPage />;
    case "sales":
      return <QuickSalesPage />;
    case "employees":
      return <EmployeesPage />;
    case "expenses":
      return <ExpensesPage />;
    case "cashbook":
      return <CashbookPage />;
    case "reports":
      return <ReportsPage />;
    case "users":
      return <UsersPage />;
    case "audit":
      return <AuditLogPage />;
    case "settings":
      return <ShopSettingsPage />;
    default:
      return <ModulePage item={item} />;
  }
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          {NAV_ITEMS.map((item) => (
            <Route
              key={item.key}
              path={item.path}
              element={
                <RequireCapability capability={item.capability}>
                  {renderNavElement(item)}
                </RequireCapability>
              }
            />
          ))}
          <Route
            path="/purchases/new"
            element={
              <RequireCapability capability="purchases.manage">
                <PurchaseCreatePage />
              </RequireCapability>
            }
          />
          <Route
            path="/purchases/:id/edit"
            element={
              <RequireCapability capability="purchases.manage">
                <PurchaseCreatePage />
              </RequireCapability>
            }
          />
          <Route
            path="/purchases/:id/receive"
            element={
              <RequireCapability capability="purchases.receive">
                <PurchaseReceivePage />
              </RequireCapability>
            }
          />
          <Route
            path="/inventory/opening-stock"
            element={
              <RequireCapability capability="inventory.opening_stock.manage">
                <OpeningStockPage />
              </RequireCapability>
            }
          />
          <Route
            path="/inventory/ledger"
            element={
              <RequireCapability capability="inventory.view">
                <StockLedgerPage />
              </RequireCapability>
            }
          />
          <Route
            path="/inventory/valuation"
            element={
              <RequireCapability capability="valuation.view">
                <StockValuationPage />
              </RequireCapability>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
