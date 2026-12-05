import { describe, expect, it } from 'vitest';
import { applyCalendarEnrichment } from './applyCalendarEnrichment';

const card = (extra: Record<string, any> = {}) => ({
  id: 'apt-1',
  paymentStatus: 'pending',
  startTime: new Date('2026-10-31T10:00:00'),
  ...extra,
});

describe('applyCalendarEnrichment', () => {
  it('marks a visit Paid when its bill has no balance left', () => {
    const [a] = applyCalendarEnrichment([card()], [
      { appointment_id: 'apt-1', invoice_id: 'inv-1', invoice_balance: 0, invoice_paid_any: true },
    ]);
    expect(a.paymentStatus).toBe('paid');
    expect((a as any).invoiceId).toBe('inv-1');
  });

  it('marks a visit Partial when some of the bill was paid', () => {
    const [a] = applyCalendarEnrichment([card()], [
      { appointment_id: 'apt-1', invoice_id: 'inv-1', invoice_balance: 500, invoice_paid_any: true },
    ]);
    expect(a.paymentStatus).toBe('partial');
  });

  it('shows the clinic patient ID on the card', () => {
    const [a] = applyCalendarEnrichment([card()], [{ appointment_id: 'apt-1', patient_code: 'PC-0042' }]);
    expect((a as any).patientCode).toBe('PC-0042');
  });

  it('an installment already paid on the visit day keeps the package session Paid', () => {
    const [a] = applyCalendarEnrichment([card({ paymentStatus: 'package_covered' })], [
      {
        appointment_id: 'apt-1',
        package_due: {
          invoice_id: 'pkg-inv',
          balance: 10000,
          installments: [
            { installment_no: 1, amount: 10000, paid_amount: 10000, due_date: '2026-10-01', paid_at: '2026-10-31' },
            { installment_no: 2, amount: 10000, paid_amount: 0, due_date: '2026-12-01' },
          ],
        },
      },
    ]);
    expect(a.paymentStatus).toBe('package_covered');
  });

  it('an overdue package installment shows as due on the package session', () => {
    const [a] = applyCalendarEnrichment([card({ paymentStatus: 'package_covered' })], [
      {
        appointment_id: 'apt-1',
        package_due: {
          invoice_id: 'pkg-inv',
          balance: 10000,
          installments: [{ installment_no: 1, amount: 10000, paid_amount: 0, due_date: '2026-10-15' }],
        },
      },
    ]);
    expect(a.paymentStatus).toBe('partial');
    expect((a as any).packageBalanceDue).toBe(10000);
  });

  it('package balance never touches a non-package visit', () => {
    const [a] = applyCalendarEnrichment([card({ paymentStatus: 'paid' })], [
      { appointment_id: 'apt-1', package_due: { invoice_id: 'pkg-inv', balance: 10000, installments: [] } },
    ]);
    expect(a.paymentStatus).toBe('paid');
  });

  it('marks hasPurchasedPackage and populates activePackage when patient has a purchased package', () => {
    const [a] = applyCalendarEnrichment([card()], [
      {
        appointment_id: 'apt-1',
        has_purchased_package: true,
        purchased_package: { name: 'Acnelan Peel', completed_sessions: 1, total_sessions: 6 },
      },
    ]);
    expect((a as any).hasPurchasedPackage).toBe(true);
    expect((a as any).activePackage).toEqual({
      name: 'Acnelan Peel',
      completedSessions: 1,
      totalSessions: 6,
    });
  });
});
