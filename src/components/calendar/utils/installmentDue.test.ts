import { describe, expect, it } from 'vitest';
import { sessionInstallmentDue } from './installmentDue';

// ₹60,000 package: ₹10k down payment + 5 monthly ₹10k installments (KAN-41 example).
const plan = (paidCount: number, paidOn = '2026-10-01') =>
  Array.from({ length: 6 }, (_, i) => ({
    id: String(i + 1), installment_no: i + 1, amount: 10000,
    paid_amount: i < paidCount ? 10000 : 0,
    paid_at: i < paidCount ? paidOn : null,
    due_date: `2026-${String(10 + i).padStart(2, '0')}-01`.replace('2026-13', '2027-01').replace('2026-14', '2027-02').replace('2026-15', '2027-03'),
  }));

describe('package session asks for its installment (KAN-41)', () => {
  it('first session on the day the down payment was taken asks for nothing more', () => {
    expect(sessionInstallmentDue(plan(1), '2026-10-01').amount).toBe(0);
  });
  it('a later session asks for the next ₹10,000 installment even before its due date', () => {
    const r = sessionInstallmentDue(plan(1), '2026-10-20');
    expect(r.amount).toBe(10000);
    expect(r.next?.installment_no).toBe(2);
  });
  it('overdue installments are all asked for', () => {
    expect(sessionInstallmentDue(plan(1), '2026-12-05').amount).toBe(20000);
  });
  it('a fully paid plan asks for nothing', () => {
    expect(sessionInstallmentDue(plan(6), '2027-01-10').amount).toBe(0);
  });
});

describe('KAN-41 unpaid installment stays due', () => {
  it('an installment unpaid on its due day is still due the next day', () => {
    const rows = [{ amount: 10000, paid_amount: 0, due_date: '2026-10-26' }];
    expect(sessionInstallmentDue(rows, '2026-10-26').amount).toBe(10000);
    expect(sessionInstallmentDue(rows, '2026-10-27').amount).toBe(10000);
  });
});

import { isPackageSession } from './installmentDue';
describe('isPackageSession (KAN-41)', () => {
  it('treats a session saved as paid but linked to a package session as a package session', () => {
    expect(isPackageSession({ paymentStatus: 'paid', procedureSessionId: 'ps-1' })).toBe(true);
  });
  it('treats package-covered visits as package sessions', () => {
    expect(isPackageSession({ paymentStatus: 'package_covered' })).toBe(true);
  });
  it('leaves ordinary paid visits alone', () => {
    expect(isPackageSession({ paymentStatus: 'paid' })).toBe(false);
  });
});
