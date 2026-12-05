/**
 * useInvoiceTemplateDefaults — clinic-wide defaults for new-invoice creators.
 * Source: `invoice_template_settings` (one row per clinic, optional branch override).
 */
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface InvoiceTemplateDefaults {
  id: string | null;
  default_invoice_series_id: string | null;
  default_item_type: string | null;
  default_stylist_id: string | null;
  visible_payment_methods: string[];
  show_tax: boolean;
  enable_scan_items: boolean;
  default_customer_state_code: string | null;
  flat_discount_default_percent: number;
}

const FALLBACK: InvoiceTemplateDefaults = {
  id: null,
  default_invoice_series_id: null,
  default_item_type: null,
  default_stylist_id: null,
  visible_payment_methods: ['cash', 'card', 'upi', 'wallet'],
  show_tax: true,
  enable_scan_items: true,
  default_customer_state_code: null,
  flat_discount_default_percent: 0,
};

export function useInvoiceTemplateDefaults(clinicId: string | null | undefined, branchId?: string | null) {
  return useQuery({
    queryKey: ['invoice-template-defaults', clinicId, branchId || 'clinic'],
    enabled: !!clinicId,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<InvoiceTemplateDefaults> => {
      if (!clinicId) return FALLBACK;
      // Prefer branch-specific row, fall back to clinic-wide
      let row: any = null;
      if (branchId) {
        const { data } = await supabase
          .from('invoice_template_settings')
          .select('*')
          .eq('clinic_id', clinicId)
          .eq('branch_id', branchId)
          .maybeSingle();
        row = data;
      }
      if (!row) {
        const { data } = await supabase
          .from('invoice_template_settings')
          .select('*')
          .eq('clinic_id', clinicId)
          .is('branch_id', null)
          .maybeSingle();
        row = data;
      }
      if (!row) return FALLBACK;
      return {
        id: row.id,
        default_invoice_series_id: row.default_invoice_series_id ?? null,
        default_item_type: row.default_item_type ?? null,
        default_stylist_id: row.default_stylist_id ?? null,
        visible_payment_methods: Array.isArray(row.visible_payment_methods) && row.visible_payment_methods.length > 0
          ? row.visible_payment_methods
          : FALLBACK.visible_payment_methods,
        show_tax: row.show_tax ?? true,
        enable_scan_items: row.enable_scan_items ?? true,
        default_customer_state_code: row.default_customer_state_code ?? null,
        flat_discount_default_percent: Number(row.flat_discount_default_percent ?? 0),
      };
    },
  });
}
