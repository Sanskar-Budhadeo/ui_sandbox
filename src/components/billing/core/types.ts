/**
 * Unified Billing Core — Shared Types
 * All billing portals (Calendar POS, Clinic Admin, Staff, Doctor/Patient) use these types.
 */

// ─── Line Items ────────────────────────────────────────────────

export type BillingItemType = 'consultation' | 'procedure' | 'lab_test' | 'service' | 'product' | 'medicine' | 'consumable' | 'voucher';

export interface BillingLineItem {
  /** Client-side UUID for keying */
  uid: string;
  item_type: BillingItemType;
  item_name: string;
  item_description?: string;
  quantity: number;
  unit_price: number;
  /** Price before tier/area/branch adjustments */
  original_price?: number;
  discount_percent: number;
  tax_percent: number;
  /** Auto-calculated: (qty × price − discount) + tax */
  total_amount: number;
  /** FK to clinic_procedures, procedure_services, lab_test_catalog */
  ref_id?: string;
  /** FK to inventory_items (for product/medicine/consumable) */
  inventory_item_id?: string;
  hsn_code?: string;
  tier_name?: string;
  stock_warning?: string;
  /** Who upsold the product (for commission tracking) */
  sold_by?: string;
  consultation_subtype?: 'new' | 'follow_up' | 'emergency';
  custom_tax_id?: string;
  hsn_sac_code?: string;
  /** Package name when item comes from a treatment package */
  package_name?: string;
  /** False when the service master locks the charge */
  price_editable?: boolean;
}

// ─── Totals ────────────────────────────────────────────────────

export interface InvoiceTotals {
  subtotal: number;
  itemDiscounts: number;
  invoiceDiscount: number;
  totalDiscount: number;
  taxableAmount: number;
  taxAmount: number;
  cgst: number;
  sgst: number;
  /** IGST when interstate (CGST/SGST will be 0) */
  igst: number;
  /** True when patient state ≠ clinic/branch state (IGST applies) */
  isInterstate: boolean;
  /** Grand total before post-tax discount */
  grandTotalBeforePostDisc: number;
  /** Post-tax discount (flat ₹ reduction after tax) */
  postTaxDiscount: number;
  /** Reverse-calculated discount when Final Amount is set (GST back-calculated) */
  reverseDiscount: number;
  total: number;
}

// ─── Payment ───────────────────────────────────────────────────

export type PaymentMethod =
  | 'cash'
  | 'card'
  | 'upi'
  | 'online'
  | 'custom'
  | 'petty_cash'
  | 'due'
  | 'wallet'
  | 'points'
  | 'voucher'
  | 'gift_card';

export interface PaymentSplit {
  method: PaymentMethod;
  amount: number;
  reference?: string;
}

export interface PromoCode {
  id: string;
  code: string;
  discount_type: 'percentage' | 'flat';
  discount_value: number;
  max_discount?: number;
  min_purchase?: number;
  used_count: number;
}

// ─── Catalog Items ─────────────────────────────────────────────

export interface CatalogProcedure {
  id: string;
  procedure_name: string;
  procedure_category: string;
  base_price: number | null;
  tax_type: string | null;
  discount_type: string | null;
  discount_value: number | null;
  hsn_code?: string | null;
}

export interface CatalogService {
  id: string;
  service_name: string;
  default_price: number | null;
  procedure_id: string;
  base_price?: number | null;
  price?: number | null;
}

export interface CatalogProduct {
  id: string;
  item_name: string;
  item_category: string;
  selling_price: number | null;
  mrp: number;
  current_stock: number | null;
  gst_percent: number | null;
  hsn_code: string | null;
  discount_type: string | null;
  discount_value: number | null;
  barcode?: string | null;
  sku?: string | null;
}

export interface CatalogLabTest {
  id: string;
  test_name: string;
  test_code: string | null;
  price: number | null;
  discount_type: string | null;
  discount_value: number | null;
  category: string;
  sample_type: string | null;
}

export interface PricingTier {
  id: string;
  ref_id: string;
  ref_type: string;
  tier_name: string;
  tier_type: string;
  price: number | null;
  discount_percent: number | null;
  is_active: boolean;
}

export interface ServiceArea {
  id: string;
  area_name: string;
  area_code: string;
  price_multiplier: number;
}

// ─── Catalog Search Option ─────────────────────────────────────

export interface CatalogOption {
  id: string;
  label: string;
  detail: string;
  /** Optional codes (barcode/SKU/test code) used for scan-and-add matching */
  codes?: string[];
}

// ─── Invoice Type Filter ───────────────────────────────────────

export const INVOICE_TYPE_MAP: Record<string, BillingItemType[]> = {
  mixed: ['consultation', 'procedure', 'lab_test', 'service', 'product', 'medicine', 'voucher'],
  consultation: ['consultation'],
  procedure: ['procedure', 'service'],
  lab: ['lab_test'],
  pharmacy: ['product', 'medicine'],
};

export const LAB_CATEGORIES = ['lab', 'lab_test', 'laboratory', 'pathology', 'radiology', 'imaging'];

// ─── Builder Config ────────────────────────────────────────────

export interface InvoiceBuilderConfig {
  clinicId: string;
  branchId?: string | null;
  doctorId?: string | null;
  /** If set, restricts allowed item types */
  invoiceType?: string;
  /** Pre-populated items (e.g. from appointment services) */
  initialItems?: BillingLineItem[];
}

// ─── DB Payloads ───────────────────────────────────────────────

export interface InvoiceInsertPayload {
  clinic_id: string;
  patient_id: string;
  doctor_id?: string | null;
  branch_id?: string | null;
  token_id?: string | null;
  invoice_type?: string;
  subtotal: number;
  discount_amount: number;
  discount_percent: number;
  tax_amount: number;
  cgst_total: number;
  sgst_total: number;
  igst_total?: number;
  is_interstate?: boolean;
  customer_state_code?: string | null;
  tax_percent: number;
  total_amount: number;
  paid_amount: number;
  balance_amount: number;
  status: string;
  payment_status: string;
  notes?: string | null;
  created_by?: string | null;
  invoice_number: string;
  case_sheet_id?: string | null;
  promo_code_id?: string | null;
  therapist_id?: string | null;
  referral_source_id?: string | null;
  linked_invoice_id?: string | null;
  billing_entity?: 'clinic' | 'pharmacy';
  seller_business_name?: string | null;
  seller_gstin?: string | null;
  drug_license_number?: string | null;
  financial_account_id?: string | null;
}

export interface InvoiceItemInsertPayload {
  invoice_id: string;
  item_type: string;
  item_name: string;
  item_description?: string | null;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  discount_amount: number;
  tax_percent: number;
  tax_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount?: number;
  total_amount: number;
  ref_id?: string | null;
  ref_type?: string | null;
  inventory_item_id?: string | null;
  hsn_code?: string | null;
  sold_by?: string | null;
}
