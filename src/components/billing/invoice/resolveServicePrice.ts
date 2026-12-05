/**
 * Single source of truth for "what does this service cost?" when the booked
 * row carries no price (₹0). Used by the calendar auto-invoice, the POS modal
 * and the billing sheet so the same service never shows ₹0.00 in one surface
 * and a real price in another.
 */
import { supabase } from '@/integrations/supabase/client';
import { getBranchPrice } from '@/lib/branchServiceFilter';
import { clinicConsultationPrice, isFollowUpService } from '@/lib/consultationPricing';

/**
 * Consultation prices are never guessed: they come from the doctor's configured
 * fee or the clinic setting. When nothing is configured the price stays 0 so the
 * billing screen asks for it instead of inventing ₹500.
 */
const KEYWORD_DEFAULTS: Array<{ match: (t: string) => boolean; price: number }> = [
  { match: (t) => t.includes('targeted skin'), price: 400 },
  { match: (t) => t.includes('facial') && (t.includes('scan') || t.includes('analysis')), price: 600 },
  { match: (t) => t.includes('hair') && (t.includes('scan') || t.includes('analysis')), price: 600 },
  { match: (t) => t.includes('dermatoscope') || t.includes('dermoscopy'), price: 500 },
  { match: (t) => t.includes('scan') || t.includes('analysis'), price: 500 },
];

export const keywordServicePrice = (name?: string | null): number => {
  const t = (name || '').toLowerCase().trim();
  if (!t) return 0;
  return KEYWORD_DEFAULTS.find((k) => k.match(t))?.price ?? 0;
};

/**
 * Default SAC codes when a service has no HSN/SAC on the catalogue row. */
export const DEFAULT_SERVICE_SAC = '999722';   // beauty & physical well-being services
export const DEFAULT_MEDICAL_SAC = '999312';   // medical / consultation services

export const defaultSacForName = (name?: string | null): string => {
  const t = (name || '').toLowerCase();
  return t.includes('consult') || t.includes('follow-up') || t.includes('followup')
    ? DEFAULT_MEDICAL_SAC
    : DEFAULT_SERVICE_SAC;
};

/**
 * Resolves the HSN/SAC code for a service name from the clinic catalogue,
 * falling back to the standard SAC defaults so invoices are never blank.
 */
export const resolveServiceHsn = async (
  name: string | null | undefined,
  clinicId?: string | null,
): Promise<string> => {
  const raw = (name || '').trim();
  if (raw && clinicId) {
    for (const pattern of [raw, `%${raw}%`]) {
      const { data } = await supabase
        .from('clinic_procedures')
        .select('hsn_code')
        .eq('clinic_id', clinicId)
        .ilike('procedure_name', pattern)
        .not('hsn_code', 'is', null)
        .limit(1)
        .maybeSingle();
      if (data?.hsn_code) return data.hsn_code as string;
    }
  }
  return defaultSacForName(raw);
};

/**
 * Resolves a non-zero price for `name`, trying:
 *  1. exact clinic_procedures match (clinic scoped)
 *  2. partial clinic_procedures match
 *  3. keyword defaults
 * Returns `{ price, name }` — `name` may be the canonical procedure name
 * (which also corrects typos stored on the booking row).
 */
export const resolveServicePrice = async (
  name: string | null | undefined,
  clinicId?: string | null,
  branchId?: string | null,
): Promise<{ price: number; name: string }> => {
  const raw = (name || '').trim();
  if (!raw) return { price: 0, name: '' };

  if (clinicId) {
    for (const pattern of [raw, `%${raw}%`]) {
      const { data } = await supabase
        .from('clinic_procedures')
        .select('id, procedure_name, base_price')
        .eq('clinic_id', clinicId)
        .ilike('procedure_name', pattern)
        .order('base_price', { ascending: false })
        .maybeSingle();
      if (data && branchId) {
        const bp = await getBranchPrice((data as any).id, branchId);
        if (bp && bp > 0) return { price: bp, name: data.procedure_name || raw };
      }
      if (data && Number(data.base_price) >= 0) {
        return { price: Number(data.base_price), name: data.procedure_name || raw };
      }
    }

    // Check clinic consultation fee settings if this looks like a consultation or follow-up
    const isFollowUp = isFollowUpService(raw);
    const isConsult = isFollowUp || raw.toLowerCase().includes('consult');
    if (isConsult) {
      const { data: clinicData } = await supabase
        .from('clinics')
        .select('settings')
        .eq('id', clinicId)
        .maybeSingle();
      const s = (clinicData?.settings as Record<string, any>) || {};

      const price = clinicConsultationPrice(raw, s);
      if (price !== null) return { price, name: raw };
    }
  }

  return { price: keywordServicePrice(raw), name: raw };
};

/** Fills ₹0 prices on a list of booked services. */
export const backfillServicePrices = async <T extends { name: string; price: number }>(
  services: T[],
  clinicId?: string | null,
  branchId?: string | null,
): Promise<T[]> =>
  Promise.all(
    services.map(async (s) => {
      if (Number(s.price) > 0) return s;
      const resolved = await resolveServicePrice(s.name, clinicId, branchId);
      return resolved.price > 0 ? { ...s, price: resolved.price, name: resolved.name } : s;
    }),
  );

export interface ResolvedProductPrice {
  price: number;
  name: string;
  mrp?: number;
  gstPercent?: number;
  hsnCode?: string;
}

/**
 * Resolves a non-zero selling price for a consumable, product, or medicine from:
 *  1. inventory_items (clinic + optional branch)
 *  2. medications table (clinic + optional branch)
 */
export const resolveProductOrMedicinePrice = async (
  name: string | null | undefined,
  clinicId?: string | null,
  branchId?: string | null,
): Promise<ResolvedProductPrice> => {
  const raw = (name || '').trim();
  if (!raw) return { price: 0, name: '' };

  if (clinicId) {
    for (const pattern of [raw, `%${raw}%`]) {
      // 1. Try inventory_items
      let invQ = supabase
        .from('inventory_items')
        .select('id, item_name, selling_price, mrp, gst_percent, hsn_code, branch_id')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .ilike('item_name', pattern);
      if (branchId) {
        invQ = invQ.or(`branch_id.eq.${branchId},branch_id.is.null`);
      }
      const { data: invItems } = await invQ.order('selling_price', { ascending: false }).limit(2);
      if (invItems && invItems.length > 0) {
        const item = invItems[0];
        const p = Number(item.selling_price || item.mrp || 0);
        if (p > 0) {
          return {
            price: p,
            name: item.item_name || raw,
            mrp: Number(item.mrp || 0) || undefined,
            gstPercent: item.gst_percent != null ? Number(item.gst_percent) : undefined,
            hsnCode: item.hsn_code || undefined,
          };
        }
      }

      // 2. Try medications master
      let medQ = supabase
        .from('medications')
        .select('id, name, selling_price, mrp, gst_percent, branch_id')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .ilike('name', pattern);
      if (branchId) {
        medQ = medQ.or(`branch_id.eq.${branchId},branch_id.is.null`);
      }
      const { data: medItems } = await medQ.order('selling_price', { ascending: false }).limit(2);
      if (medItems && medItems.length > 0) {
        const med = medItems[0];
        const p = Number(med.selling_price || med.mrp || 0);
        if (p > 0) {
          return {
            price: p,
            name: med.name || raw,
            mrp: Number(med.mrp || 0) || undefined,
            gstPercent: med.gst_percent != null ? Number(med.gst_percent) : undefined,
          };
        }
      }
    }
  }

  return { price: 0, name: raw };
};

/** Fills ₹0 prices on a list of consumables/products. */
export const backfillConsumablePrices = async <
  T extends { name: string; quantity?: number; unitCost?: number; totalCost?: number; [key: string]: any }
>(
  consumables: T[],
  clinicId?: string | null,
  branchId?: string | null,
): Promise<T[]> =>
  Promise.all(
    consumables.map(async (c) => {
      const qty = Number(c.quantity) || 1;
      let unitCost = Number(c.unitCost) || 0;
      let totalCost = Number(c.totalCost) || 0;

      if (unitCost > 0 && totalCost <= 0) {
        totalCost = unitCost * qty;
      }

      if (unitCost <= 0) {
        const resolved = await resolveProductOrMedicinePrice(c.name, clinicId, branchId);
        if (resolved.price > 0) {
          unitCost = resolved.price;
          totalCost = unitCost * qty;
          return {
            ...c,
            unitCost,
            totalCost,
            name: resolved.name || c.name,
            ...(resolved.mrp ? { mrp: resolved.mrp } : {}),
            ...(resolved.gstPercent != null ? { gst_percent: resolved.gstPercent } : {}),
          };
        }
      }

      return {
        ...c,
        unitCost,
        totalCost: totalCost > 0 ? totalCost : unitCost * qty,
      };
    }),
  );
