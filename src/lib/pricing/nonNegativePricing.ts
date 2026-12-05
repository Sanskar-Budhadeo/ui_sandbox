/**
 * Shared validation and clamping helpers to prevent negative prices, costs,
 * or over-100% discounts across packages, procedures, medications, products, and lab tests.
 */
export interface NonNegativeFieldCheck {
  label: string;
  value: number | string | null | undefined;
  maxPercent?: boolean;
}

export function validateNonNegativeAmounts(fields: NonNegativeFieldCheck[]): string | null {
  for (const field of fields) {
    if (field.value === null || field.value === undefined || field.value === '') continue;
    const num = typeof field.value === 'number' ? field.value : parseFloat(String(field.value));
    if (Number.isNaN(num)) continue;
    if (num < 0) {
      return `${field.label} cannot be negative`;
    }
    if (field.maxPercent && num > 100) {
      return `${field.label} cannot exceed 100%`;
    }
  }
  return null;
}

export function clampDiscountPercent(raw: string | number): number {
  const num = typeof raw === 'number' ? raw : parseFloat(raw);
  if (Number.isNaN(num) || num < 0) return 0;
  return Math.min(num, 100);
}

export function clampNonNegativeNumber(raw: string | number): number {
  const num = typeof raw === 'number' ? raw : parseFloat(raw);
  if (Number.isNaN(num) || num < 0) return 0;
  return num;
}
