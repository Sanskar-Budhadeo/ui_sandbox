export type PackageTaxMode = 'none' | 'inclusive' | 'exclusive';

export interface PackageTaxSettings {
  tax_enabled?: boolean | null;
  tax_phase?: string | null;
  tax_mode?: string | null;
}

/** How a package's own tax settings apply to its lines on a sale bill. */
export function packageTaxMode(pkg: PackageTaxSettings | null | undefined, noGst = false): PackageTaxMode {
  if (noGst || !pkg) return noGst ? 'none' : 'exclusive';
  if (pkg.tax_enabled === false) return 'none';
  if (['on_redeem', 'on_redemption'].includes(pkg.tax_phase || 'on_sell')) return 'none';
  return (pkg.tax_mode || 'exclusive') === 'inclusive' ? 'inclusive' : 'exclusive';
}

/**
 * Line price/tax so the bill total equals what the package was sold at:
 * none = no GST; inclusive = GST taken out of the price; exclusive = GST on top.
 */
export function packageLineTax(unitPrice: number, taxPercent: number, mode: PackageTaxMode) {
  if (mode === 'none') return { unit_price: unitPrice, tax_percent: 0 };
  if (mode === 'inclusive' && taxPercent > 0) {
    return { unit_price: Number((unitPrice / (1 + taxPercent / 100)).toFixed(4)), tax_percent: taxPercent };
  }
  return { unit_price: unitPrice, tax_percent: taxPercent };
}
