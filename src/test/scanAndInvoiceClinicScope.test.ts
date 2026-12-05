import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ calls: [] as Array<{ table: string; ops: Array<[string, unknown[]]> }> }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (table: string) => {
  const row = { table, ops: [] as Array<[string, unknown[]]> };
  state.calls.push(row);
  const query: any = new Proxy({}, { get: (_, method: string) => {
    if (method === 'then') return (resolve: any) => Promise.resolve({ data: null, error: null }).then(resolve);
    return (...args: unknown[]) => { row.ops.push([method, args]); return query; };
  } });
  return query;
} } }));
vi.mock('@/components/billing/settlementAudit', () => ({ logSettlementAudit: vi.fn() }));
import { resolveCurrentAppointmentId, getOrCreateScanSession } from '@/lib/scan-session';
import { reconcileInvoiceById, reconcileInvoiceIfNeeded } from '@/components/billing/reconcileInvoice';

beforeEach(() => { state.calls.length = 0; });
describe('shared doctor scan and invoice clinic boundaries', () => {
  it('does not resolve appointments without an active clinic', async () => {
    expect(await resolveCurrentAppointmentId('patient', 'shared-doctor')).toBeNull();
    expect(state.calls).toEqual([]);
  });
  it('limits same-day appointment resolution to clinic B', async () => {
    await resolveCurrentAppointmentId('patient', 'shared-doctor', 'clinic-B');
    expect(state.calls[0].ops).toContainEqual(['eq', ['clinic_id', 'clinic-B']]);
  });
  it('refuses scan creation without an explicit clinic', async () => {
    await expect(getOrCreateScanSession({ patientId: 'patient', doctorId: 'shared-doctor', clinicId: null, sessionType: 'baseline' })).rejects.toThrow('Select a clinic');
    expect(state.calls).toEqual([]);
  });
  it('never reconciles an invoice from another clinic', async () => {
    expect(await reconcileInvoiceIfNeeded({ id: 'bill-A', clinic_id: 'clinic-A', total_amount: 100, paid_amount: 99.99 }, 'clinic-B')).toEqual({ reconciled: false, reason: 'error' });
    expect(state.calls).toEqual([]);
  });
  it('requires clinic context before looking up an invoice', async () => {
    expect(await reconcileInvoiceById('bill', null)).toEqual({ reconciled: false, reason: 'error' });
    expect(state.calls).toEqual([]);
  });
  it('reads invoice IDs only inside the selected clinic', async () => {
    await reconcileInvoiceById('bill', 'clinic-B');
    expect(state.calls[0].ops).toContainEqual(['eq', ['clinic_id', 'clinic-B']]);
  });
});