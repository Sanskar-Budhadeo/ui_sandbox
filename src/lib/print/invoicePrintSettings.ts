/**
 * Sales Invoice Printing Settings (Phase 8)
 * Standard Paper vs Pre-printed Letterhead
 *
 * Rules:
 * - Tenant-scoped preference: invoice_print_mode ('standard' | 'letterhead', default 'standard')
 *   and letterhead_top_margin_mm (default 45 mm).
 * - Standard: Renders full clinic branding (logo, name, address, phone, GSTIN).
 * - Letterhead: Suppresses clinic header (.mk-hd-l) while retaining invoice number, date,
 *   patient details, line items, and totals; applies top margin clearance (default 45 mm).
 * - Never alters stored invoice data.
 */
import { supabase } from '@/integrations/supabase/client';

export type InvoicePrintMode = 'standard' | 'letterhead';

export interface InvoicePrintSettings {
  invoice_print_mode: InvoicePrintMode;
  letterhead_top_margin_mm: number;
}

export const DEFAULT_INVOICE_PRINT_SETTINGS: InvoicePrintSettings = {
  invoice_print_mode: 'standard',
  letterhead_top_margin_mm: 45,
};

const CACHE_KEY = 'medikno:invoice-print-settings';

export function getCachedInvoicePrintSettings(clinicId?: string | null): InvoicePrintSettings {
  try {
    const key = clinicId ? `${CACHE_KEY}:${clinicId}` : CACHE_KEY;
    const item = localStorage.getItem(key);
    if (item) {
      const parsed = JSON.parse(item);
      return {
        invoice_print_mode: parsed.invoice_print_mode === 'letterhead' ? 'letterhead' : 'standard',
        letterhead_top_margin_mm: Number.isFinite(Number(parsed.letterhead_top_margin_mm))
          ? Number(parsed.letterhead_top_margin_mm)
          : 45,
      };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_INVOICE_PRINT_SETTINGS };
}

export function cacheInvoicePrintSettings(settings: InvoicePrintSettings, clinicId?: string | null) {
  try {
    const key = clinicId ? `${CACHE_KEY}:${clinicId}` : CACHE_KEY;
    localStorage.setItem(key, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export async function fetchClinicInvoicePrintSettings(clinicId: string): Promise<InvoicePrintSettings> {
  if (!clinicId) return { ...DEFAULT_INVOICE_PRINT_SETTINGS };

  try {
    const { data, error } = await supabase.rpc('get_clinic_invoice_print_settings', {
      p_clinic_id: clinicId,
    });
    if (error) {
      console.warn('Failed to load clinic invoice print settings via RPC, checking cache:', error);
      return getCachedInvoicePrintSettings(clinicId);
    }
    const record = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    const res: InvoicePrintSettings = {
      invoice_print_mode: record.invoice_print_mode === 'letterhead' ? 'letterhead' : 'standard',
      letterhead_top_margin_mm: record.letterhead_top_margin_mm == null ? 45 : Number(record.letterhead_top_margin_mm),
    };
    cacheInvoicePrintSettings(res, clinicId);
    return res;
  } catch {
    return getCachedInvoicePrintSettings(clinicId);
  }
}

export async function saveClinicInvoicePrintSettings(
  clinicId: string,
  settings: Partial<InvoicePrintSettings>
): Promise<InvoicePrintSettings> {
  const current = getCachedInvoicePrintSettings(clinicId);
  const updated: InvoicePrintSettings = {
    invoice_print_mode: settings.invoice_print_mode ?? current.invoice_print_mode,
    letterhead_top_margin_mm: settings.letterhead_top_margin_mm ?? current.letterhead_top_margin_mm,
  };

  try {
    const { data, error } = await supabase.rpc('set_clinic_invoice_print_settings', {
      p_clinic_id: clinicId,
      p_settings: updated as any,
    });
    if (error) throw error;
    cacheInvoicePrintSettings(updated, clinicId);
    const record = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    return {
      invoice_print_mode: record.invoice_print_mode === 'letterhead' ? 'letterhead' : 'standard',
      letterhead_top_margin_mm: record.letterhead_top_margin_mm == null ? updated.letterhead_top_margin_mm : Number(record.letterhead_top_margin_mm),
    };
  } catch (err) {
    throw err;
  }
}

/** CSS snippet for pre-printed letterhead mode on invoice surfaces */
export function getLetterheadInvoiceCss(mode: InvoicePrintMode, topMarginMm = 45): string {
  if (mode !== 'letterhead') return '';
  const mm = Math.max(0, topMarginMm);
  return `
    .mk-inv.is-letterhead {
      padding-top: ${mm}mm !important;
    }
    .mk-inv.is-letterhead .mk-hd-l {
      display: none !important;
      visibility: hidden !important;
    }
    .mk-inv.is-letterhead .mk-hd {
      justify-content: flex-end !important;
    }
    @media print {
      .mk-inv.is-letterhead {
        padding-top: ${mm}mm !important;
      }
      .mk-inv.is-letterhead .mk-hd-l {
        display: none !important;
        visibility: hidden !important;
      }
      .mk-inv.is-letterhead .mk-hd {
        justify-content: flex-end !important;
      }
    }
  `;
}
