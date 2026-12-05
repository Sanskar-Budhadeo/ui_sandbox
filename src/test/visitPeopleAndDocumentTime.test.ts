import { describe, expect, it, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import { resolveVisitPeople } from '@/lib/patients/visitPeople';
import { documentDateTime } from '@/components/billing/invoice/documentDateTime';
import { buildInvoiceDocumentModel } from '@/components/billing/invoice/buildInvoiceDocumentModel';

describe('distinct visit responsibilities', () => {
  const names = new Map([
    ['creator', 'Receptionist'], ['doctor', 'Consulting Doctor'],
    ['therapist', 'Assigned Therapist'], ['signer', 'Treating Therapist'],
    ['supervisor', 'Supervising Doctor'],
  ]);
  const appointment = { created_by: 'creator', doctor_id: 'doctor', therapist_id: 'therapist' };

  it('keeps creator, consulting doctor, assigned therapist and signed performer separate', () => {
    expect(resolveVisitPeople(appointment, {
      therapist_id: 'signer', therapist_signed_at: '2026-11-30T10:00:00', supervised_by: 'supervisor',
    }, names)).toEqual({
      createdBy: 'Receptionist', consultingDoctor: 'Consulting Doctor', therapist: 'Assigned Therapist',
      performedBy: 'Treating Therapist', supervisingDoctor: 'Supervising Doctor',
    });
  });

  it('does not call an assigned therapist or completion action author the treatment performer', () => {
    expect(resolveVisitPeople(appointment, { therapist_id: 'therapist', completed_by: 'creator' }, names).performedBy).toBeNull();
  });
});

describe('saved invoice and receipt date/time', () => {
  it('preserves the invoice business date and adds the saved creation time', () => {
    expect(documentDateTime('2026-11-29', '2026-11-30T10:19:00')).toBe('29 Nov 2026, 10:19 AM');
  });

  it('does not fabricate a time for a historical date-only invoice', () => {
    expect(documentDateTime('2026-11-29')).toBe('29 Nov 2026');
  });

  it('passes date and time into the shared invoice/receipt model and payment ledger', () => {
    const model = buildInvoiceDocumentModel({
      invoice: { invoice_date: '2026-11-30', created_at: '2026-11-30T10:19:00', total_amount: 100 },
      payments: [{ payment_date: '2026-11-30', created_at: '2026-11-30T11:45:00', amount: 100 }],
    });
    expect(model.invoice.date).toBe('30 Nov 2026, 10:19 AM');
    expect(model.payments[0].paidAt).toBe('30 Nov 2026, 11:45 AM');
  });
});