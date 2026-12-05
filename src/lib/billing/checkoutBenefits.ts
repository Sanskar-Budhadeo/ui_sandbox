import type { PaymentSplit } from '@/components/billing/core/types';

/** Read selected benefits directly at submit time, never from queued React state updates. */
export function withCheckoutBenefits(payments: PaymentSplit[], benefits: PaymentSplit[], total: number): PaymentSplit[] {
  const selected = new Map(benefits.map(payment => [payment.method, payment]));
  const extra = benefits.filter(payment => payment.amount > 0).map(payment => ({ ...payment, amount: Number(payment.amount.toFixed(2)) }));
  const regular = payments.filter(payment => !selected.has(payment.method)).map(payment => ({ ...payment }));
  let excess = Math.max(0, regular.reduce((sum, payment) => sum + payment.amount, 0)
    + extra.reduce((sum, payment) => sum + payment.amount, 0) - total);
  for (let i = regular.length - 1; i >= 0 && excess > 0; i--) {
    const reduction = Math.min(regular[i].amount, excess);
    regular[i].amount = Number((regular[i].amount - reduction).toFixed(2));
    excess -= reduction;
  }
  return [...regular, ...extra].filter(payment => payment.amount > 0);
}