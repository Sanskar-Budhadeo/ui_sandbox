import { z } from 'zod';

const packageDoctorSchema = z.string().trim().uuid('Please select a consulting doctor for this package');

/** Non-package invoices keep their existing optional attribution. */
export function requirePackageDoctor(packageCount: number, doctorId?: string | null): void {
  if (packageCount === 0) return;
  const result = packageDoctorSchema.safeParse(doctorId);
  if (!result.success) throw new Error('Please select a consulting doctor for this package');
}

/** Reject invalid prices and stale benefits before any package or invoice write. */
export function requirePackageAmounts(price: number, total: number, coupon: number, benefits: number[]): void {
  if (![price, total, coupon, ...benefits].every(value => Number.isFinite(value) && value >= 0)) {
    throw new Error('Package price and payment amounts must be zero or greater');
  }
  if (coupon > price) throw new Error('Reapply the coupon for the current package price');
  const benefitPaise = benefits.reduce((sum, value) => sum + Math.round(value * 100), 0);
  if (benefitPaise > Math.round(total * 100)) {
    throw new Error('Wallet, voucher and gift card amounts exceed the current total. Please update them.');
  }
}