/**
 * Write-time guard for invoice line items.
 *
 * Every invoice write path (POS modal, quick invoice sheet, patient invoice
 * creator, calendar auto-invoice) runs its payloads through this before the
 * insert so we can never persist a ₹0 rate, a ₹0 total on a priced line, or a
 * placeholder name like `walk_in`.
 */
import { resolveServicePrice, resolveServiceHsn, resolveProductOrMedicinePrice } from './resolveServicePrice';

/** Placeholder names that leak in from booking rows / appointment types. */
const PLACEHOLDER_NAMES = new Set(['walk_in', 'walk-in', 'walkin', 'walk in', 'service', 'unknown', '']);

const PLACEHOLDER_FALLBACK = 'Consultation';

export const isPlaceholderItemName = (name?: string | null) =>
  PLACEHOLDER_NAMES.has((name || '').toLowerCase().trim());

export interface NormalizableItem {
  item_name?: string | null;
  item_type?: string | null;
  quantity?: number | null;
  unit_price?: number | null;
  discount_amount?: number | null;
  tax_percent?: number | null;
  tax_amount?: number | null;
  cgst_amount?: number | null;
  sgst_amount?: number | null;
  total_amount?: number | null;
  [key: string]: any;
}

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Resolves missing prices and recomputes derived amounts from
 * `unit_price × quantity` instead of trusting whatever the UI state held.
 */
export const normalizeInvoiceItems = async <T extends NormalizableItem>(
  items: T[],
  clinicId?: string | null,
): Promise<T[]> => {
  if (!items?.length) return items;

  return Promise.all(
    items.map(async (item) => {
      const next: NormalizableItem = { ...item };

      // 1. Placeholder / empty names → real service name where possible.
      let name = (next.item_name || '').trim();
      let unitPrice = Number(next.unit_price) || 0;

      // 2. Resolve a real price when the line came in at ₹0.
      if (unitPrice <= 0 && next.item_type !== 'discount') {
        const isProductType = ['consumable', 'product', 'medicine'].includes(next.item_type || '');
        if (isProductType) {
          const resolvedProd = await resolveProductOrMedicinePrice(name, clinicId);
          if (resolvedProd.price > 0) {
            unitPrice = resolvedProd.price;
            if (name !== resolvedProd.name && resolvedProd.name) name = resolvedProd.name;
            if (!next.tax_percent && resolvedProd.gstPercent != null) next.tax_percent = resolvedProd.gstPercent;
            if (!next.hsn_code && resolvedProd.hsnCode) next.hsn_code = resolvedProd.hsnCode;
          }
        }
        if (unitPrice <= 0) {
          const lookupName = isPlaceholderItemName(name) ? PLACEHOLDER_FALLBACK : name;
          const resolved = await resolveServicePrice(lookupName, clinicId);
          if (resolved.price > 0) {
            unitPrice = resolved.price;
            if (isPlaceholderItemName(name) || !name) name = resolved.name || lookupName;
          } else {
            const resolvedFallback = await resolveProductOrMedicinePrice(lookupName, clinicId);
            if (resolvedFallback.price > 0) {
              unitPrice = resolvedFallback.price;
              if (isPlaceholderItemName(name) || !name) name = resolvedFallback.name || lookupName;
              if (!next.tax_percent && resolvedFallback.gstPercent != null) next.tax_percent = resolvedFallback.gstPercent;
              if (!next.hsn_code && resolvedFallback.hsnCode) next.hsn_code = resolvedFallback.hsnCode;
            }
          }
        }
      }
      if (isPlaceholderItemName(name)) name = PLACEHOLDER_FALLBACK;

      const quantity = Number(next.quantity) > 0 ? Number(next.quantity) : 1;
      const discount = Math.max(Number(next.discount_amount) || 0, 0);
      const gross = round2(unitPrice * quantity);
      const taxable = Math.max(round2(gross - discount), 0);
      const taxPercent = Number(next.tax_percent) || 0;

      // 3. Recompute tax + total from the (possibly repaired) base.
      const taxAmount = round2(taxable * (taxPercent / 100));
      const total = round2(taxable + taxAmount);

      // 4. Ensure an HSN/SAC code is present on every taxable line so the
      //    generated invoice PDF never prints a blank HSN column.
      if (!next.hsn_code && next.item_type !== 'discount') {
        next.hsn_code = await resolveServiceHsn(name, clinicId);
      }

      next.item_name = name;
      next.quantity = quantity;
      next.unit_price = round2(unitPrice);
      next.tax_percent = taxPercent;
      next.tax_amount = taxAmount;
      next.cgst_amount = round2(taxAmount / 2);
      next.sgst_amount = round2(taxAmount / 2);
      next.total_amount = total;

      return next as T;
    }),
  );
};

/** Names of lines that are still ₹0 after normalization (blocks finalisation). */
export const zeroPricedItemNames = (items: NormalizableItem[]): string[] =>
  (items || [])
    .filter((i) => i.item_type !== 'discount' && (Number(i.unit_price) || 0) <= 0)
    .map((i) => (i.item_name || 'Unnamed item').toString());
