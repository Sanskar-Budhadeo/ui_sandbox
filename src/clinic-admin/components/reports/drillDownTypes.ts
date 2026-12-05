/**
 * Drill-down framework: shared types.
 *
 * Each kind maps to one fetcher in `drillDownFetchers.ts` that returns the
 * underlying records for a clicked aggregate row/bar.
 */

export type DrillKind =
  | 'invoices'
  | 'appointments'
  | 'sessions'
  | 'patients'
  | 'procedure_bookings'
  | 'stock_movements'        // alias → stock_transactions
  | 'stock_transactions'
  | 'payments'
  | 'leads'
  | 'purchase_orders'
  | 'inventory_writeoffs'
  | 'stock_batches'
  | 'inventory_transfers'
  | 'inventory_items'
  | 'cash_registers';

export interface DrillFilters {
  clinicId: string;
  branchId?: string | null;
  /** ISO date (yyyy-mm-dd), inclusive */
  dateFrom?: string;
  /** ISO date (yyyy-mm-dd), inclusive */
  dateTo?: string;
  /** Exact calendar date — convenience for one-day drills */
  date?: string;
  doctorId?: string;
  patientId?: string;
  categoryId?: string;
  procedureId?: string;
  productId?: string;
  paymentMode?: string;
  paymentStatus?: string;
  status?: string;
  vendorId?: string;
  /** Free-form extra filter for kind-specific needs */
  extra?: Record<string, any>;
}

export interface DrillRequest {
  kind: DrillKind;
  title: string;
  subtitle?: string;
  filters: DrillFilters;
}

export interface DrillRow {
  id: string;
  primary: string;
  secondary?: string;
  date?: string;
  amount?: number;
  status?: string;
  href?: string;
  /** Extra named columns rendered as additional table columns. */
  meta?: Array<{ label: string; value: string | number | null | undefined }>;
  raw?: any;
}

export interface DrillResult {
  rows: DrillRow[];
  total?: number;
  totalAmount?: number;
  truncated?: boolean;
}
