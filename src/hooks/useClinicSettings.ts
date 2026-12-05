import { useClinic } from '@/hooks/useClinic';

/**
 * Clinic settings interface for configurable values
 * These can be stored in the clinics.settings JSONB column
 */
export interface ClinicSettings {
  require_patient_dob: boolean;
  // Pricing defaults
  default_consultation_price: number;
  default_follow_up_price: number | null;
  default_procedure_duration: number;
  default_consultation_duration: number;
  
  // Tax configuration — separate rates per category
  procedure_tax_percent: number;
  procedure_tax_name: string;
  product_tax_percent: number;
  product_tax_name: string;
  consultation_tax_percent: number;
  consultation_tax_name: string;
  
  // Legacy single tax (kept for backward compat)
  tax_percent: number;
  tax_name: string;
  
  // Wallet configuration
  quick_topup_amounts: number[];
  wallet_enabled: boolean;
  wallet_min_balance: number;
  
  // Inventory defaults
  default_inventory_gst: number;
  default_min_stock_level: number;
  default_max_stock_level: number;
  
  // Report delivery
  auto_send_reports: boolean;
  
  // Default branch
  default_branch_id: string | null;
  // Default doctor
  default_doctor_id: string | null;

  // Bill price editing at Take Payment
  allow_bill_price_edit: boolean;
  bill_price_edit_roles: 'admins' | 'admins_billing';
  bill_price_edit_tax_inclusive: boolean;
  bill_price_edit_require_reason: boolean;
  bill_price_edit_max_reduction_pct: number | null;

  // When procedure payment is collected: 'pre' at check-in, 'post' after sign-off (default)
  procedure_payment_timing: 'pre' | 'post';
}

/** Normalises the stored value; anything other than 'pre' means after-procedure. */
export const getProcedurePaymentTiming = (settings: unknown): 'pre' | 'post' =>
  (settings as any)?.procedure_payment_timing === 'pre' ? 'pre' : 'post';

// Default values used when clinic settings are not configured
const DEFAULT_SETTINGS: ClinicSettings = {
  require_patient_dob: false,
  default_consultation_price: 500,
  default_follow_up_price: null,
  default_procedure_duration: 30,
  default_consultation_duration: 30,
  procedure_tax_percent: 18,
  procedure_tax_name: 'GST',
  product_tax_percent: 12,
  product_tax_name: 'GST',
  consultation_tax_percent: 18,
  consultation_tax_name: 'GST',
  tax_percent: 18,
  tax_name: 'GST',
  quick_topup_amounts: [500, 1000, 2000, 5000, 10000],
  wallet_enabled: true,
  wallet_min_balance: 0,
  default_inventory_gst: 12,
  default_min_stock_level: 10,
  default_max_stock_level: 1000,
  auto_send_reports: true,
  default_branch_id: null,
  default_doctor_id: null,
  allow_bill_price_edit: false,
  bill_price_edit_roles: 'admins',
  bill_price_edit_tax_inclusive: true,
  bill_price_edit_require_reason: true,
  bill_price_edit_max_reduction_pct: null,
  procedure_payment_timing: 'post',
};

/**
 * Hook to access clinic settings with fallback defaults
 */
export const useClinicSettings = () => {
  const { clinic, loading } = useClinic();
  
  const clinicSettings = clinic?.settings as Partial<ClinicSettings> | null;
  
  const settings: ClinicSettings = { ...DEFAULT_SETTINGS };
  if (clinicSettings) {
    for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof ClinicSettings)[]) {
      if (clinicSettings[key] !== undefined && clinicSettings[key] !== null) {
        (settings as any)[key] = clinicSettings[key];
      }
    }
  }
  
  // Helper functions
  const calculateTax = (amount: number, taxType: 'procedure' | 'product' | 'consultation' = 'procedure'): number => {
    const rate = taxType === 'product' ? settings.product_tax_percent : taxType === 'consultation' ? settings.consultation_tax_percent : settings.procedure_tax_percent;
    return amount * (rate / 100);
  };
  
  const getTaxRate = (taxType: 'procedure' | 'product' | 'consultation' = 'procedure'): number => {
    return taxType === 'product' ? settings.product_tax_percent : taxType === 'consultation' ? settings.consultation_tax_percent : settings.procedure_tax_percent;
  };
  
  const formatTaxLabel = (taxType: 'procedure' | 'product' | 'consultation' = 'procedure'): string => {
    const name = taxType === 'product' ? settings.product_tax_name : taxType === 'consultation' ? settings.consultation_tax_name : settings.procedure_tax_name;
    const rate = getTaxRate(taxType);
    return `${name} ${rate}%`;
  };
  
  return {
    settings,
    
    // Convenience accessors
    defaultConsultationPrice: settings.default_consultation_price,
    defaultFollowUpPrice: settings.default_follow_up_price,
    defaultProcedureDuration: settings.default_procedure_duration,
    defaultConsultationDuration: settings.default_consultation_duration,
    procedureTaxPercent: settings.procedure_tax_percent,
    productTaxPercent: settings.product_tax_percent,
    consultationTaxPercent: settings.consultation_tax_percent,
    taxPercent: settings.tax_percent,
    taxName: settings.tax_name,
    quickTopupAmounts: settings.quick_topup_amounts,
    walletEnabled: settings.wallet_enabled,
    walletMinBalance: settings.wallet_min_balance,
    defaultInventoryGst: settings.default_inventory_gst,
    defaultMinStockLevel: settings.default_min_stock_level,
    defaultMaxStockLevel: settings.default_max_stock_level,
    autoSendReports: settings.auto_send_reports,
    defaultBranchId: settings.default_branch_id,
    defaultDoctorId: settings.default_doctor_id,
    
    // Helper functions
    calculateTax,
    getTaxRate,
    getTaxMultiplier: (taxType: 'procedure' | 'product' | 'consultation' = 'procedure') => 1 + (getTaxRate(taxType) / 100),
    formatTaxLabel,
    
    // CGST/SGST helpers
    calculateCgstSgst: (taxAmount: number) => ({
      cgst: taxAmount / 2,
      sgst: taxAmount / 2,
    }),
    getCgstSgstRate: (taxType: 'procedure' | 'product' | 'consultation' = 'procedure') => getTaxRate(taxType) / 2,
    formatCgstSgstLabel: (taxType: 'procedure' | 'product' | 'consultation' = 'procedure') => {
      const halfRate = getTaxRate(taxType) / 2;
      return `CGST ${halfRate}% + SGST ${halfRate}%`;
    },
    
    // Loading state
    isLoading: loading,
  };
};

export const CLINIC_DEFAULTS = DEFAULT_SETTINGS;
