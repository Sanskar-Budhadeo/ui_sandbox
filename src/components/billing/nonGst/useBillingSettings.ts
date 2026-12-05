import { useClinicSettings } from '@/hooks/useClinicSettings';
import { useClinicTaxMode } from '@/hooks/useClinicTaxMode';

type TaxType = 'procedure' | 'product' | 'consultation';

/**
 * Billing-side view of clinic settings.
 * - GST clinics: returns useClinicSettings() exactly as-is (no behaviour change).
 * - No-GST clinics: same object, but every tax rate / helper resolves to 0 and
 *   tax-inclusive price edits are off. The original hook is not modified.
 */
export function useBillingSettings() {
  const base = useClinicSettings();
  const { isNoGst } = useClinicTaxMode();
  if (!isNoGst) return { ...base, isNoGst: false as const };

  const zero = (_t: TaxType = 'procedure') => 0;
  return {
    ...base,
    isNoGst: true as const,
    settings: { ...base.settings, bill_price_edit_tax_inclusive: false },
    procedureTaxPercent: 0,
    productTaxPercent: 0,
    consultationTaxPercent: 0,
    taxPercent: 0,
    calculateTax: (_amount: number, _t: TaxType = 'procedure') => 0,
    getTaxRate: zero,
    getTaxMultiplier: (_t: TaxType = 'procedure') => 1,
    formatTaxLabel: (_t: TaxType = 'procedure') => 'No GST',
    calculateCgstSgst: (_taxAmount: number) => ({ cgst: 0, sgst: 0 }),
    getCgstSgstRate: zero,
    formatCgstSgstLabel: (_t: TaxType = 'procedure') => 'No GST',
  };
}
