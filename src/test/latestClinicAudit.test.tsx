import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const state = vi.hoisted(() => ({ calls: [] as Array<{ table: string; ops: Array<[string, unknown[]]> }>, rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc: state.rpc,
  from: (table: string) => {
    const rec = { table, ops: [] as Array<[string, unknown[]]> }; state.calls.push(rec);
    const q: any = new Proxy({}, { get: (_, method: string) => {
      if (method === 'then') return (resolve: any) => Promise.resolve({
        data: table === 'clinic_patient_relationships' ? { consent_given: true, created_at: '2026-11-02', patient: { id: 'patient', full_name: 'Patient', created_at: '2026-11-02' } }
          : table === 'patient_scan_sessions' ? [{ id: 'scan-B' }]
          : table === 'patient_wallets' ? { balance: 30 } : [], error: null,
      }).then(resolve);
      return (...args: unknown[]) => { rec.ops.push([method, args]); return q; };
    } });
    return q;
  },
} }));
import { usePatientOverview } from '@/hooks/usePatientOverview';
import { usePatientOneSheet } from '@/hooks/usePatientOneSheet';
vi.mock('@/components/billing/invoice/normalizeInvoiceItems', () => ({ normalizeInvoiceItems: async (items: unknown[]) => items, zeroPricedItemNames: () => [] }));
vi.mock('@/components/billing/settlementAudit', () => ({ logSettlementAudit: async () => {} }));
import { usePaymentProcessor } from '@/components/billing/core/usePaymentProcessor';

function wrapper({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;
}
beforeEach(() => { state.calls.length = 0; state.rpc.mockReset(); });
describe('latest clinic audit boundaries', () => {
  it('saves the selected clinic voucher in the invoice transaction without later balance writes', async () => {
    state.rpc.mockResolvedValue({ data: { id: 'invoice-B', paid_amount: 100 }, error: null });
    const h = renderHook(() => usePaymentProcessor({ totalAmount: 100 }));
    act(() => { h.result.current.addPaymentMethod('voucher'); });
    await act(async () => {
      await h.result.current.createInvoiceWithPayment({
        clinicId: 'clinic-B', patientId: 'patient', voucherId: 'voucher-B', discountPercent: 0,
        totals: { subtotal: 100, taxableAmount: 100, totalDiscount: 0, taxAmount: 0, cgst: 0, sgst: 0, igst: 0, total: 100, isInterstate: false } as any,
        itemPayloads: [{ item_type: 'service', item_name: 'Treatment', quantity: 1, unit_price: 100, total_amount: 100 } as any],
      });
    });
    expect(state.rpc).toHaveBeenCalledWith('create_clinic_invoice_with_benefits', expect.objectContaining({
      _invoice: expect.objectContaining({ clinic_id: 'clinic-B', patient_id: 'patient' }),
      _payments: [expect.objectContaining({ payment_method: 'voucher', voucher_id: 'voucher-B', amount: 100 })],
    }));
    expect(state.calls.some(c => ['vouchers', 'voucher_redemptions', 'patient_wallets', 'wallet_transactions'].includes(c.table))).toBe(false);
  });
  it('rejects supplementary wallet collection before any invoice mutation', async () => {
    const h = renderHook(() => usePaymentProcessor({ totalAmount: 100 }));
    act(() => { h.result.current.addPaymentMethod('wallet'); });
    await expect(h.result.current.recordSupplementaryPayment({ clinicId: 'clinic-B', existingInvoiceId: 'invoice-B', totals: {} as any, discountPercent: 0 })).rejects.toThrow('balance collection');
    expect(state.calls).toEqual([]);
    expect(state.rpc).not.toHaveBeenCalled();
  });
  it('does not load overview for a shared doctor without a clinic', async () => {
    const h = renderHook(() => usePatientOverview('patient', 'shared-doctor'), { wrapper });
    expect(h.result.current.fetchStatus).toBe('idle');
    expect(state.calls).toEqual([]);
  });
  it('does not load the one-sheet wallet without a clinic', () => {
    const h = renderHook(() => usePatientOneSheet('patient', 'shared-doctor'), { wrapper });
    expect(h.result.current.fetchStatus).toBe('idle');
    expect(state.calls).toEqual([]);
  });
  it('limits overview package usage to clinic B and its patient before downloading rows', async () => {
    const h = renderHook(() => usePatientOverview('patient', 'shared-doctor', 'clinic-B'), { wrapper });
    await waitFor(() => expect(h.result.current.isSuccess).toBe(true));
    const usage = state.calls.find(c => c.table === 'package_session_usage');
    expect(usage?.ops).toContainEqual(['eq', ['package.clinic_id', 'clinic-B']]);
    expect(usage?.ops).toContainEqual(['eq', ['package.patient_id', 'patient']]);
    expect(state.calls.find(c => c.table === 'comprehensive_facial_analysis')?.ops).toContainEqual(['in', ['session_id', ['scan-B']]]);
  });
  it('limits the wallet and invoices to clinic B, not just the shared patient', async () => {
    const h = renderHook(() => usePatientOneSheet('patient', 'shared-doctor', 'clinic-B'), { wrapper });
    await waitFor(() => expect(h.result.current.isSuccess).toBe(true));
    for (const table of ['patient_wallets', 'invoices', 'appointments', 'patient_packages', 'prescriptions']) {
      expect(state.calls.find(c => c.table === table)?.ops).toContainEqual(['eq', ['clinic_id', 'clinic-B']]);
    }
    expect(h.result.current.data?.stats.walletBalance).toBe(30);
    expect(state.calls.some(c => c.table === 'doctor_patient_relationships')).toBe(false);
  });
});