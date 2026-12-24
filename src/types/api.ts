export type Role = "OWNER" | "STAFF";

export interface CurrentUser {
  id: string;
  username: string;
  full_name: string;
  role: Role;
  is_active?: boolean;
  capabilities: string[];
}

export interface ManagedUser {
  id: string;
  username: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  role: Role;
  is_active: boolean;
  last_login: string | null;
  created_at: string;
  updated_at: string;
  capabilities: string[];
}

export interface CreateStaffInput {
  username: string;
  first_name: string;
  last_name?: string;
  email?: string;
  password: string;
}

export interface UpdateUserInput {
  first_name?: string;
  last_name?: string;
  email?: string;
  is_active?: boolean;
}

export interface ShopProfile {
  shop_name: string;
  business_display_name: string;
  country: string;
  currency: string;
  currency_symbol: string;
  timezone: string;
  business_logo: string;
}

export interface ShopSettings extends ShopProfile {
  id: string;
  owner_name: string;
  shop_phone: string;
  email: string;
  address: string;
  gstin: string;
  updated_by_username: string;
  created_at: string;
  updated_at: string;
}

export interface ShopSettingsInput {
  shop_name: string;
  business_display_name: string;
  owner_name: string;
  shop_phone: string;
  email: string;
  address: string;
  country: string;
  currency: string;
  currency_symbol: string;
  timezone: string;
  gstin: string;
  business_logo: string;
}

export interface AuditLogEntry {
  id: string;
  created_at: string;
  event: string;
  actor_id: string | null;
  actor_username: string;
  entity_type: string;
  entity_id: string;
  outcome: string;
  ip_address: string | null;
  metadata: Record<string, unknown>;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Brand {
  id: string;
  name: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductVariantSummary {
  id: string;
  sku: string;
  size: string;
  colour: string;
  default_price: string;
  mrp: string | null;
  barcode: string;
  is_active: boolean;
}

export interface ProductVariant extends ProductVariantSummary {
  product: string;
  product_name: string;
  brand_name: string;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  name: string;
  style_code: string;
  category: string;
  category_name: string;
  brand: string;
  brand_name: string;
  description: string;
  is_active: boolean;
  variants: ProductVariantSummary[];
  created_at: string;
  updated_at: string;
}

export interface Supplier {
  id: string;
  name: string;
  contact_person: string;
  phone: string;
  email: string;
  address: string;
  gstin: string;
  notes: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type PurchaseStatus = "DRAFT" | "PARTIALLY_RECEIVED" | "RECEIVED" | "CANCELLED";

export interface PurchaseItem {
  id: string;
  product: string;
  product_name: string;
  brand_name: string;
  variant: string;
  sku: string;
  barcode?: string;
  size: string;
  colour: string;
  ordered_qty: number;
  received_qty: number;
  pending_qty: number;
  unit_cost: string;
  line_discount: string;
  allocated_landed_cost: string;
  landed_unit_cost: string;
  line_total: string;
}

export interface PurchaseReceiptItem {
  id: string;
  purchase_item: string;
  variant: string;
  sku: string;
  barcode?: string;
  size: string;
  colour: string;
  quantity_received: number;
  landed_unit_cost: string;
  total_cost: string;
}

export interface PurchaseReceipt {
  id: string;
  purchase: string;
  receipt_date: string;
  supplier_invoice_number: string;
  notes: string;
  received_by_username: string;
  created_at: string;
  items: PurchaseReceiptItem[];
}

export interface Purchase {
  id: string;
  purchase_number: string;
  supplier: string;
  supplier_name: string;
  supplier_invoice_number: string;
  purchase_date: string;
  expected_arrival_date: string | null;
  notes: string;
  status: PurchaseStatus;
  subtotal: string;
  discount_amount: string;
  freight_cost: string;
  other_landed_cost: string;
  total_cost: string;
  total_ordered_qty: number;
  total_received_qty: number;
  total_pending_qty: number;
  created_by_username: string;
  created_at: string;
  updated_at: string;
  items: PurchaseItem[];
  receipts: PurchaseReceipt[];
}

export interface InventoryBalance {
  id: string;
  variant_id: string;
  product_id: string;
  product_name: string;
  category_id: string;
  category_name: string;
  brand_id: string;
  brand_name: string;
  sku: string;
  barcode?: string;
  size: string;
  colour: string;
  default_price: string;
  qty_on_hand: number;
  qty_damaged: number;
  avg_unit_cost: string;
  stock_valuation: string;
  opening_stock_posted: boolean;
  last_movement_at: string | null;
  updated_at: string;
}

export interface StockMovement {
  id: string;
  product: string;
  product_name: string;
  brand_name: string;
  variant: string;
  sku: string;
  barcode?: string;
  size: string;
  colour: string;
  movement_type: string;
  qty_in: number;
  qty_out: number;
  qty_delta: number;
  balance_after: number;
  unit_cost: string;
  total_cost: string;
  avg_cost_after: string;
  reference_type: string;
  reference_id: string;
  reversed_movement: string | null;
  is_reversed: boolean;
  reason: string;
  movement_date: string;
  created_by: string;
  created_by_username: string;
  created_at: string;
}

export interface PendingOpeningVariant {
  id: string;
  product_id: string;
  product_name: string;
  brand_name: string;
  category_name: string;
  sku: string;
  barcode?: string;
  size: string;
  colour: string;
  default_price: string;
}

export interface OpeningStockEntry {
  id: string;
  variant: string;
  product_name: string;
  brand_name: string;
  sku: string;
  size: string;
  colour: string;
  quantity: number;
  unit_cost: string;
  total_value: string;
  valuation_date: string;
  supplier: string | null;
  supplier_name: string;
  reference_note: string;
  created_by_username: string;
  created_at: string;
}

export interface OpeningStockResponse {
  summary: {
    total_variants: number;
    entered_variants: number;
    pending_variants: number;
    total_opening_quantity: number;
    total_opening_valuation: string;
  };
  pending_variants: PendingOpeningVariant[];
  entries: OpeningStockEntry[];
}

export interface StockValuationResponse {
  valuation_method: "MOVING_WEIGHTED_AVERAGE";
  total_quantity: number;
  total_valuation: string;
  by_category: Array<{
    category_id: string;
    category_name: string;
    qty_on_hand: number;
    stock_valuation: string;
  }>;
  by_product: Array<{
    product_id: string;
    product_name: string;
    brand_name: string;
    category_name: string;
    qty_on_hand: number;
    stock_valuation: string;
  }>;
  variants: InventoryBalance[];
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export type SaleStatus = "POSTED" | "PARTIALLY_RETURNED" | "RETURNED" | "REVERSED";
export type PaymentMethod = "CASH" | "UPI";
export type ReturnCondition = "RESTOCKABLE" | "DAMAGED";

export interface SaleItem {
  id: string;
  product: string;
  variant: string;
  sku: string;
  product_name: string;
  size: string;
  colour: string;
  quantity: number;
  returned_qty: number;
  returnable_qty: number;
  unit_price: string;
  line_discount: string;
  allocated_bill_discount: string;
  net_unit_price: string;
  line_total: string;
  cost_unit_cost: string;
  line_cogs: string;
}

export interface SalePayment {
  id: string;
  method: PaymentMethod;
  amount: string;
  reference: string;
  created_at: string;
}

export interface SalesReturnItem {
  id: string;
  sale_item: string;
  variant: string;
  sku: string;
  product_name: string;
  size: string;
  colour: string;
  quantity: number;
  condition: ReturnCondition;
  refund_amount: string;
  restocked_cost_unit: string;
  restocked_cost_total: string;
}

export interface SalesReturn {
  id: string;
  return_number: string;
  sale: string;
  sale_number: string;
  return_date: string;
  cash_refund: string;
  upi_refund: string;
  total_refund: string;
  reason: string;
  notes: string;
  created_by_username: string;
  created_at: string;
  items: SalesReturnItem[];
}

export interface Sale {
  id: string;
  sale_number: string;
  sale_date: string;
  customer_name: string;
  customer_phone: string;
  notes: string;
  status: SaleStatus;
  subtotal: string;
  discount_amount: string;
  total_amount: string;
  total_cogs: string;
  cash_amount: string;
  upi_amount: string;
  reversed_at: string | null;
  reversed_by_username: string | null;
  reversal_reason: string;
  created_by_username: string;
  created_at: string;
  items: SaleItem[];
  payments: SalePayment[];
  returns: SalesReturn[];
}

export interface SalesSummary {
  today: string;
  today_sale_count: number;
  today_pairs_sold: number;
  today_gross_sales: string;
  today_cash_collected: string;
  today_upi_collected: string;
  today_refunds: string;
  total_active_sales_count: number;
}

export type AccountCode = "CASH" | "UPI" | "BANK";

export interface CashbookAccount {
  id: string;
  code: AccountCode;
  name: string;
  opening_balance: string;
  opening_date: string | null;
  opening_set: boolean;
  current_balance: string;
  updated_at: string;
}

export interface CashbookTransaction {
  id: string;
  transaction_number: string;
  transaction_date: string;
  account: string;
  account_code: AccountCode;
  account_name: string;
  transaction_type: string;
  amount_in: string;
  amount_out: string;
  balance_after: string;
  description: string;
  reference: string;
  sale: string | null;
  sale_number: string | null;
  purchase: string | null;
  purchase_number: string | null;
  supplier: string | null;
  supplier_name: string | null;
  expense: string | null;
  expense_number: string | null;
  salary_payment: string | null;
  transfer_group_id: string | null;
  reversed_transaction: string | null;
  is_reversed: boolean;
  created_by_username: string;
  created_at: string;
}

export interface DailyClosingPreview {
  closing_date: string;
  opening_cash: string;
  cash_sales: string;
  other_cash_in: string;
  cash_expenses: string;
  supplier_cash_payments: string;
  cash_refunds: string;
  bank_deposits: string;
  expected_closing_cash: string;
  upi_balance: string;
  bank_balance: string;
  already_closed: boolean;
}

export interface DailyCashClosing {
  id: string;
  closing_number: string;
  closing_date: string;
  status: "DRAFT" | "CLOSED";
  opening_cash: string;
  cash_sales: string;
  other_cash_in: string;
  cash_expenses: string;
  supplier_cash_payments: string;
  cash_refunds: string;
  bank_deposits: string;
  expected_closing_cash: string;
  actual_counted_cash: string;
  difference: string;
  upi_balance_snapshot: string;
  bank_balance_snapshot: string;
  closing_notes: string;
  closed_by_username: string;
  approved_by_username: string | null;
  approved_at: string | null;
  created_at: string;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  group: string;
  is_system: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Expense {
  id: string;
  expense_number: string;
  expense_date: string;
  category: string;
  category_name: string;
  category_group: string;
  description: string;
  amount: string;
  payment_method: AccountCode;
  paid_to: string;
  reference_number: string;
  attachment_reference: string;
  notes: string;
  status: "DRAFT" | "POSTED" | "REVERSED";
  employee: string | null;
  employee_name: string | null;
  recurring_template: string | null;
  recurring_period: string;
  reversed_at: string | null;
  reversed_by_username: string | null;
  reversal_reason: string;
  created_by_username: string;
  created_at: string;
  updated_at: string;
}

export interface RecurringExpenseTemplate {
  id: string;
  title: string;
  category: string;
  category_name: string;
  description: string;
  amount: string;
  payment_method: AccountCode;
  paid_to: string;
  day_of_month: number;
  employee: string | null;
  employee_name: string | null;
  notes: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type Designation =
  | "SHOP_MANAGER"
  | "SALES_ASSISTANT"
  | "CASHIER"
  | "STOCK_HANDLER"
  | "SHOP_ASSISTANT";

export type EmploymentStatus = "ACTIVE" | "INACTIVE" | "RESIGNED";

export interface SalaryPayment {
  id: string;
  receipt_number: string;
  salary_record: string;
  salary_period: string;
  employee: string;
  employee_code: string;
  employee_name: string;
  payment_date: string;
  amount: string;
  payment_method: AccountCode;
  reference_number: string;
  notes: string;
  expense: string;
  expense_number: string;
  created_by_username: string;
  created_at: string;
}

export interface SalaryRecord {
  id: string;
  employee: string;
  employee_code: string;
  employee_name: string;
  salary_period: string;
  amount_payable: string;
  amount_paid: string;
  remaining_payable: string;
  status: "UNPAID" | "PARTIAL" | "PAID";
  notes: string;
  payments: SalaryPayment[];
  created_at: string;
  updated_at: string;
}

export interface Employee {
  id: string;
  employee_code: string;
  full_name: string;
  phone: string;
  address: string;
  joining_date: string;
  leaving_date: string | null;
  designation: Designation;
  status: EmploymentStatus;
  monthly_salary: string;
  payment_frequency: "MONTHLY" | "WEEKLY" | "BIWEEKLY";
  notes: string;
  created_at: string;
  updated_at: string;
  salary_records: SalaryRecord[];
  payments: SalaryPayment[];
}

export interface HealthResponse {
  status: "ok" | "degraded";
  checks: { database: "ok" | "unavailable" };
  version: string;
  timestamp: string;
}

/** Shape of every error body returned by the API. */
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details: unknown;
  };
}

export interface BusinessDashboardResponse {
  as_of_date: string;
  period: { date_from: string; date_to: string };
  permissions: {
    sales: boolean;
    inventory: boolean;
    valuation: boolean;
    expenses: boolean;
    financial_summary: boolean;
    purchases: boolean;
  };
  today: {
    gross_sales: string | null;
    discounts: string | null;
    returns_refund: string | null;
    sales: string | null;
    transactions: number | null;
    cash_collections: string | null;
    upi_collections: string | null;
    expenses: string | null;
    gross_profit: string | null;
  } | null;
  monthly: {
    sales: string;
    gross_sales: string;
    discounts: string;
    returns: string;
    cogs: string;
    gross_profit: string;
    expenses: string;
    operating_profit: string;
  } | null;
  inventory: {
    total_products: number;
    total_variants: number;
    total_pairs_on_hand: number;
    total_damaged_qty: number;
    low_stock_threshold: number;
    low_stock_count: number;
    low_stock_items: Array<{
      variant_id: string;
      sku: string;
      product_name: string;
      size: string;
      colour: string;
      qty_on_hand: number;
    }>;
    current_valuation: string | null;
  } | null;
  best_selling_products: Array<{
    product_id: string;
    product_name: string;
    net_pairs_sold: number;
    sales_revenue: string;
  }>;
  recent_transactions: Array<{
    id: string;
    type: "SALE" | "EXPENSE" | "PURCHASE";
    reference: string;
    date: string;
    created_at: string;
    description: string;
    amount: string;
    status: string;
  }>;
  calculation_notes: string[];
}

export interface SalesReportResponse {
  period: { mode: "daily" | "weekly" | "monthly" | "custom"; date_from: string; date_to: string };
  summary: {
    gross_sales: string;
    item_discounts: string;
    bill_discounts: string;
    total_discounts: string;
    total_billed: string;
    returns_refund: string;
    net_sales: string;
    net_cogs: string;
    gross_profit: string;
    cash_collections: string;
    upi_collections: string;
    transaction_count: number;
    return_count: number;
    pairs_sold: number;
    pairs_returned: number;
    net_pairs_sold: number;
  };
  trend: Array<{
    bucket: string;
    transactions: number;
    pairs_sold: number;
    gross_sales: string;
    discounts: string;
    returns: string;
    net_sales: string;
    net_cogs: string;
    gross_profit: string;
  }>;
  by_product: Array<{
    product_id: string;
    product_name: string;
    category: string;
    brand: string;
    pairs_sold: number;
    pairs_returned: number;
    gross_amount: string;
    discount_amount: string;
    net_billed: string;
  }>;
  by_category: Array<{ category: string; pairs_sold: number; net_billed: string }>;
  by_brand: Array<{ brand: string; pairs_sold: number; net_billed: string }>;
  by_size: Array<{ size: string; pairs_sold: number; net_billed: string }>;
  by_payment_method: Array<{ method: string; count: number; amount: string }>;
  discounts: {
    item_discounts: string;
    bill_discounts: string;
    total_discounts: string;
    discounted_bills_count: number;
    bills: Array<{
      sale_number: string;
      sale_date: string;
      subtotal: string;
      discount_amount: string;
      total_amount: string;
    }>;
  };
  returns: {
    return_count: number;
    pairs_returned: number;
    restockable_pairs: number;
    damaged_pairs: number;
    total_refund: string;
    cash_refund: string;
    upi_refund: string;
    rows: Array<{
      return_number: string;
      return_date: string;
      sale_number: string;
      total_refund: string;
      cash_refund: string;
      upi_refund: string;
      restockable_qty: number;
      damaged_qty: number;
      reason: string;
    }>;
  };
}

export interface InventoryReportRow {
  variant_id: string;
  sku: string;
  product_id: string;
  product_name: string;
  category: string;
  brand: string;
  size: string;
  colour: string;
  qty_on_hand: number;
  qty_damaged: number;
  avg_unit_cost: string;
  stock_valuation: string;
  net_sold_in_period: number;
  last_movement_at: string | null;
}

export interface InventoryReportResponse {
  period: { date_from: string; date_to: string };
  costing_method: string;
  thresholds: { low_stock_threshold: number; fast_moving_min_qty: number };
  summary: {
    total_variants: number;
    total_pairs_on_hand: number;
    total_damaged_qty: number;
    total_stock_valuation: string;
    low_stock_count: number;
    fast_moving_count: number;
    slow_moving_count: number;
    non_moving_count: number;
  };
  current_stock: InventoryReportRow[];
  by_product: Array<{
    product_id: string;
    product_name: string;
    category: string;
    brand: string;
    variants: number;
    qty_on_hand: number;
    qty_damaged: number;
    stock_valuation: string;
    net_sold_in_period: number;
  }>;
  by_size: Array<{ size: string; variants: number; qty_on_hand: number; stock_valuation: string }>;
  by_colour: Array<{ colour: string; variants: number; qty_on_hand: number; stock_valuation: string }>;
  fast_moving: InventoryReportRow[];
  slow_moving: InventoryReportRow[];
  non_moving: InventoryReportRow[];
  low_stock_products: InventoryReportRow[];
  damaged_stock: InventoryReportRow[];
  reorder_recommendations: Array<
    InventoryReportRow & { recommended_order_qty: number; basis: string }
  >;
  movement_history: Array<{
    id: string;
    movement_date: string;
    sku: string;
    product_name: string;
    size: string;
    colour: string;
    movement_type: string;
    qty_in: number;
    qty_out: number;
    balance_after: number;
    unit_cost: string;
    total_cost: string;
    reference: string;
    user: string;
  }>;
  purchase_history: Array<{
    purchase_number: string;
    purchase_date: string;
    supplier_name: string;
    status: string;
    total_cost: string;
  }>;
  calculation_notes: string[];
}

export interface PurchaseReportResponse {
  period: { date_from: string; date_to: string; supplier_id: string };
  summary: {
    total_purchases_count: number;
    total_purchase_value: string;
    total_ordered_qty: number;
    total_received_qty: number;
    total_pending_qty: number;
    supplier_payments_in_period: string;
    outstanding_payable_on_period_purchases: string;
  };
  by_period: Array<{
    month: string;
    purchases_count: number;
    total_cost: string;
    ordered_qty: number;
    received_qty: number;
    pending_qty: number;
  }>;
  by_supplier: Array<{
    supplier_id: string;
    supplier_name: string;
    purchases_count: number;
    total_purchase_value: string;
    ordered_qty: number;
    received_qty: number;
    pending_qty: number;
    paid_against_period_pos: string;
    payable_balance: string;
  }>;
  partial_and_outstanding: Array<{
    purchase_id: string;
    purchase_number: string;
    purchase_date: string;
    supplier_name: string;
    status: string;
    ordered_qty: number;
    received_qty: number;
    pending_qty: number;
    total_cost: string;
    paid_amount: string;
    payable_remaining: string;
  }>;
  supplier_payment_history: Array<{
    transaction_number: string;
    date: string;
    supplier_name: string;
    purchase_number: string;
    account: AccountCode;
    type: string;
    amount: string;
    reference: string;
    user: string;
  }>;
  calculation_notes: string[];
}

export interface ExpenseReportResponse {
  period: { date_from: string; date_to: string };
  summary: {
    total_posted_expenses: string;
    posted_count: number;
    draft_count: number;
    reversed_count: number;
    salary_expenses_total: string;
    rent_and_utilities_total: string;
  };
  daily_expenses: Array<{ date: string; count: number; amount: string }>;
  monthly_expenses: Array<{ month: string; count: number; amount: string }>;
  by_category: Array<{ category_id: string; category: string; group: string; count: number; amount: string }>;
  by_group: Array<{ group: string; label: string; count: number; amount: string }>;
  by_payment_method: Array<{ method: AccountCode; label: string; count: number; amount: string }>;
  salary_expenses: Array<{
    expense_number: string;
    expense_date: string;
    category: string;
    group: string;
    description: string;
    paid_to: string;
    payment_method: AccountCode;
    amount: string;
  }>;
  rent_and_utilities: Array<{
    expense_number: string;
    expense_date: string;
    category: string;
    group: string;
    description: string;
    paid_to: string;
    payment_method: AccountCode;
    amount: string;
  }>;
  recurring_templates: Array<{
    id: string;
    title: string;
    category: string;
    amount: string;
    payment_method: AccountCode;
    day_of_month: number;
    is_active: boolean;
    posted_for_period: boolean;
    reference_period: string;
  }>;
}

export interface CashbookReportResponse {
  period: { date_from: string; date_to: string };
  accounts: Array<{
    code: AccountCode;
    name: string;
    opening_balance: string;
    opening_date: string | null;
    current_balance: string;
    ledger_reconciles: boolean;
  }>;
  daily_cashbook: Array<{
    date: string;
    transactions: number;
    cash_in: string;
    cash_out: string;
    upi_in: string;
    upi_out: string;
    bank_in: string;
    bank_out: string;
  }>;
  monthly_cashbook: Array<{ month: string; transactions: number; money_in: string; money_out: string }>;
  daily_closings: Array<{
    closing_number: string;
    closing_date: string;
    status: string;
    opening_cash: string;
    cash_sales: string;
    other_cash_in: string;
    cash_expenses: string;
    supplier_cash_payments: string;
    cash_refunds: string;
    bank_deposits: string;
    expected_closing_cash: string;
    actual_counted_cash: string;
    difference: string;
    upi_balance_snapshot: string;
    bank_balance_snapshot: string;
    approved_by: string | null;
  }>;
  cash_difference_summary: {
    closing_count: number;
    total_difference: string;
    days_with_variance: number;
  };
  transfers: Array<{
    transaction_number: string;
    date: string;
    account: AccountCode;
    type: string;
    amount_in: string;
    amount_out: string;
    description: string;
    reference: string;
    user: string;
  }>;
  supplier_payments: Array<{
    transaction_number: string;
    date: string;
    supplier_name: string;
    purchase_number: string;
    account: AccountCode;
    type: string;
    amount_in: string;
    amount_out: string;
    description: string;
    reference: string;
    user: string;
  }>;
  employee_payments: Array<{
    payment_number: string;
    payment_date: string;
    employee_code: string;
    employee_name: string;
    salary_period: string;
    amount: string;
    payment_method: AccountCode;
    expense_number: string;
    reference: string;
  }>;
  refunds: Array<{
    return_number: string;
    return_date: string;
    sale_number: string;
    total_refund: string;
    cash_refund: string;
    upi_refund: string;
    reason: string;
  }>;
}

export interface ProfitAndLossResponse {
  period: { date_from: string; date_to: string };
  revenue: {
    gross_sales: string;
    discounts: string;
    sales_returns: string;
    net_sales: string;
    transaction_count: number;
    return_count: number;
  };
  cost: {
    sales_cogs: string;
    restocked_returns_cogs_credit: string;
    net_cogs: string;
  };
  gross_profit: string;
  gross_margin_percent: string;
  operating_expenses: {
    by_group: Array<{ group: string; label: string; amount: string }>;
    total_operating_expenses: string;
    posted_expense_count: number;
  };
  net_operating_profit: string;
  operating_margin_percent: string;
  non_pl_distinctions: {
    purchases_total: string;
    current_inventory_valuation: string;
    supplier_payments: string;
    owner_capital_introduced: string;
    owner_drawings: string;
    account_transfers: string;
    cash_balance: string;
    upi_balance: string;
    bank_balance: string;
  };
  calculation_notes: string[];
}
