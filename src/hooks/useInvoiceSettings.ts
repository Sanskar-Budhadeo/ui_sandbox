import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export type PrintFormat = 'thermal_80mm' | 'a4' | 'a5' | 'a6' | 'a7';

export interface InvoiceSettings {
  id?: string;
  clinic_id: string;
  default_print_format: PrintFormat;
  show_price_with_names: boolean;
  apply_tax_default: boolean;
  flat_discount_on_subtotal: boolean;
  show_customer_state: boolean;
  default_item_id: string | null;
  default_stylist_id: string | null;
  enabled_payment_methods: string[];
  scan_items_enabled: boolean;
  send_invoice_email_default: boolean;
  send_invoice_sms_default: boolean;
  default_tip_suggestions: number[];
  require_redeem_otp: boolean;
  custom_payment_labels: { key: string; label: string }[];
  auto_consume_trigger: 'mark_done' | 'invoice_finalize';
  /** Free-text notes / refund & cancellation terms printed on every invoice copy */
  invoice_terms?: string | null;
}

export const DEFAULT_INVOICE_SETTINGS: Omit<InvoiceSettings, 'clinic_id'> = {
  default_print_format: 'a4',
  show_price_with_names: false,
  apply_tax_default: true,
  flat_discount_on_subtotal: false,
  show_customer_state: true,
  default_item_id: null,
  default_stylist_id: null,
  enabled_payment_methods: ['cash', 'card', 'upi', 'online', 'custom', 'petty_cash', 'due', 'wallet', 'voucher', 'gift_card', 'bank_transfer'],
  scan_items_enabled: false,
  send_invoice_email_default: true,
  send_invoice_sms_default: true,
  default_tip_suggestions: [5, 10, 15],
  require_redeem_otp: false,
  custom_payment_labels: [],
  auto_consume_trigger: 'mark_done',
  invoice_terms: null,
};

export function useInvoiceSettings(clinicId: string | null | undefined) {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ['invoice-settings', clinicId],
    queryFn: async (): Promise<InvoiceSettings> => {
      if (!clinicId) throw new Error('clinicId required');
      const { data, error } = await supabase
        .from('invoice_settings' as any)
        .select('*')
        .eq('clinic_id', clinicId)
        .maybeSingle();
      if (error) throw error;
      if (!data) {
        return { clinic_id: clinicId, ...DEFAULT_INVOICE_SETTINGS };
      }
      const row = data as any;
      return {
        ...row,
        default_tip_suggestions: Array.isArray(row.default_tip_suggestions)
          ? row.default_tip_suggestions
          : [5, 10, 15],
      } as InvoiceSettings;
    },
    enabled: !!clinicId,
    staleTime: 60_000,
  });

  const save = useMutation({
    mutationFn: async (next: Partial<InvoiceSettings>) => {
      if (!clinicId) throw new Error('clinicId required');
      const payload = { ...query.data, ...next, clinic_id: clinicId };
      delete (payload as any).id;
      delete (payload as any).created_at;
      delete (payload as any).updated_at;
      const { error } = await supabase
        .from('invoice_settings' as any)
        .upsert(payload, { onConflict: 'clinic_id' });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoice-settings', clinicId] });
      toast.success('Invoice settings saved');
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to save settings'),
  });

  return { ...query, save };
}
