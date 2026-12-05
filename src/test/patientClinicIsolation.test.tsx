import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup, waitFor, renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
const state = vi.hoisted(() => ({ clinicId: 'clinic-A' as string | null, calls: [] as Array<{ table: string; ops: Array<[string, unknown[]]> }> }));
vi.mock('@/shared/hooks/useClinicAdminAuth', () => ({ useClinicAdminAuth: () => ({ clinicId: state.clinicId }) }));
vi.mock('@/hooks/useClinic', () => ({ useClinic: () => ({ clinic: state.clinicId ? { id: state.clinicId } : null }) }));
vi.mock('@/doctor/hooks/useDoctorAuth', () => ({ useDoctorAuth: () => ({ user: { id: 'doctor-1' } }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'staff-1' } }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/patient-profile/EntityDetailSheet', () => ({ default: () => null }));
vi.mock('@/components/patient-profile/components/RedeemOnInvoiceButton', () => ({ default: () => null }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: 'doctor-1' } } }, error: null }) },
  from: (table: string) => {
    const rec = { table, ops: [] as Array<[string, unknown[]]> }; state.calls.push(rec);
    const q: any = new Proxy({}, { get: (_, method: string) => {
      if (method === 'then') return (resolve: any) => {
        const clinic = rec.ops.find(([m, args]) => m === 'eq' && args[0] === 'clinic_id')?.[1][1];
        const data = table === 'patient_wallets' ? { id: `wallet-${clinic}`, balance: clinic === 'clinic-A' ? 50 : 90 } : [];
        return Promise.resolve({ data, error: null }).then(resolve);
      };
      return (...args: unknown[]) => { rec.ops.push([method, args]); return q; };
    } }); return q;
  },
} }));
import WalletTab from '@/components/patient-profile/tabs/WalletTab';
import { ClientNotesSection } from '@/components/patient-profile/tabs/ClientNotesSection';
import { useDoctorPrescriptions } from '@/doctor/hooks/useDoctorPrescriptions';
import { loadClinicAnalysis } from '@/lib/patients/clinicAnalysis';

const wrap = (client: QueryClient) => ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
beforeEach(() => { state.calls.length = 0; state.clinicId = 'clinic-A'; });
afterEach(cleanup);
describe('clinic-owned patient records', () => {
  it('loads only the current clinic wallet and separates caches on clinic switch', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = render(<WalletTab patientId="patient-1" />, { wrapper: wrap(client) });
    await waitFor(() => expect(client.getQueryData(['patient-wallet-v2', 'patient-1', 'clinic-A'])).toMatchObject({ balance: 50 }));
    expect(state.calls.find(c => c.table === 'patient_wallets')?.ops).toContainEqual(['eq', ['clinic_id', 'clinic-A']]);
    state.clinicId = 'clinic-B'; view.rerender(<WalletTab patientId="patient-1" />);
    await waitFor(() => expect(client.getQueryData(['patient-wallet-v2', 'patient-1', 'clinic-B'])).toMatchObject({ balance: 90 }));
    expect(state.calls.filter(c => c.table === 'patient_wallets')[1]?.ops).toContainEqual(['eq', ['clinic_id', 'clinic-B']]);
  });
  it('does not read wallets without a clinic', async () => {
    state.clinicId = null;
    const client = new QueryClient();
    render(<WalletTab patientId="patient-1" />, { wrapper: wrap(client) });
    await waitFor(() => expect(client.getQueryState(['patient-wallet-v2', 'patient-1', null])?.status).toBe('success'));
    expect(state.calls).toHaveLength(0);
  });
  it('scopes confidential notes to the supplied clinic', async () => {
    render(<ClientNotesSection patientId="patient-1" clinicId="clinic-B" />, { wrapper: wrap(new QueryClient()) });
    await waitFor(() => expect(state.calls.some(c => c.table === 'patient_notes')).toBe(true));
    expect(state.calls.find(c => c.table === 'patient_notes')?.ops).toContainEqual(['eq', ['clinic_id', 'clinic-B']]);
  });
  it('does not read confidential notes without clinic context', async () => {
    const client = new QueryClient();
    render(<ClientNotesSection patientId="patient-1" />, { wrapper: wrap(client) });
    await waitFor(() => expect(client.getQueryState(['patient-client-notes', 'patient-1', undefined])?.status).toBe('success'));
    expect(state.calls).toHaveLength(0);
  });
  it('scopes doctor history and statistics to the current clinic', async () => {
    const hook = renderHook(() => useDoctorPrescriptions());
    await act(async () => { await hook.result.current.fetchDoctorPrescriptions(); await hook.result.current.getPrescriptionStats(); });
    const queries = state.calls.filter(c => c.table === 'prescriptions');
    expect(queries).toHaveLength(2);
    for (const q of queries) expect(q.ops).toContainEqual(['eq', ['clinic_id', 'clinic-A']]);
    state.clinicId = null; hook.rerender(); state.calls.length = 0;
    await act(async () => { expect(await hook.result.current.fetchDoctorPrescriptions()).toEqual([]); });
    expect(state.calls).toHaveLength(0);
  });
  it('resolves analysis ownership through clinic-scoped scan sessions, not a nonexistent join', async () => {
    await loadClinicAnalysis('patient-1', 'clinic-B');
    expect(state.calls.find(c => c.table === 'patient_scan_sessions')?.ops).toContainEqual(['eq', ['clinic_id', 'clinic-B']]);
    expect(state.calls.some(c => c.table === 'analysis_results')).toBe(false);
    state.calls.length = 0;
    expect(await loadClinicAnalysis('patient-1', null)).toEqual([]);
    expect(state.calls).toHaveLength(0);
  });
});