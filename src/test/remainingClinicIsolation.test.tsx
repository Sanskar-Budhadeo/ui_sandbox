import React from 'react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const state = vi.hoisted(() => ({ clinicId: 'clinic-A' as string | null, calls: [] as Array<{ table: string; ops: Array<[string, unknown[]]> }> }));
vi.mock('@/hooks/useClinic', () => ({ useClinic: () => ({ clinic: state.clinicId ? { id: state.clinicId } : null }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (table: string) => {
  const record = { table, ops: [] as Array<[string, unknown[]]> };
  state.calls.push(record);
  const query: any = new Proxy({}, { get: (_, method: string) => {
    if (method === 'then') return (resolve: any) => Promise.resolve({ data: table === 'patient_scan_sessions' ? [{ id: 'session-B' }] : table === 'consent_templates' ? [{ id: 'template-B' }] : table === 'appointments' ? [{ id: 'visit-B' }] : [], error: null }).then(resolve);
    return (...args: unknown[]) => { record.ops.push([method, args]); return query; };
  } });
  return query;
} } }));
import { MemoryRouter } from 'react-router-dom';
import { NextBestActionCard } from '@/components/patient-profile/tabs/overview/NextBestActionCard';
import { PendingOrdersCard } from '@/components/patient-profile/tabs/overview/PendingOrdersCard';
import { CarePlanCard } from '@/components/patient-profile/tabs/overview/CarePlanCard';
import { AlertsOrdersCard } from '@/components/patient-profile/tabs/overview/AlertsOrdersCard';
import CouponsTab from '@/components/patient-profile/tabs/CouponsTab';
import PaymentsTab from '@/components/patient-profile/tabs/PaymentsTab';
import ProductsTab from '@/components/patient-profile/tabs/ProductsTab';
import { fetchClinicServices } from '@/lib/fetchClinicServices';
import { loadClinicConsents } from '@/lib/patients/clinicConsents';

beforeEach(() => { state.clinicId = 'clinic-A'; state.calls.length = 0; });
afterEach(cleanup);
function mount(Component: React.ComponentType<{ patientId: string }>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(<QueryClientProvider client={client}><MemoryRouter><Component patientId="same-patient" /></MemoryRouter></QueryClientProvider>);
  return { client, view, Component };
}
describe('remaining clinic-owned queries', () => {
  it.each([
    ['next action', NextBestActionCard, 'invoices', 'clinic_id'],
    ['pending orders', PendingOrdersCard, 'prescriptions', 'clinic_id'],
    ['care plans', CarePlanCard, 'procedure_bookings', 'clinic_procedures.clinic_id'],
    ['alerts', AlertsOrdersCard, 'lab_test_orders', 'clinic_id'],
    ['coupon history', CouponsTab, 'invoices', 'clinic_id'],
    ['payments', PaymentsTab, 'payments', 'invoices.clinic_id'],
    ['product history', ProductsTab, 'invoice_items', 'invoices.clinic_id'],
  ] as const)('keeps %s in the selected clinic across switches', async (_, Component, table, column) => {
    const { client, view } = mount(Component);
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(state.calls.find(row => row.table === table)?.ops).toContainEqual(['eq', [column, 'clinic-A']]);
    state.clinicId = 'clinic-B';
    view.rerender(<QueryClientProvider client={client}><MemoryRouter><Component patientId="same-patient" /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(state.calls.filter(row => row.table === table)).toHaveLength(2));
    expect(state.calls.filter(row => row.table === table)[1].ops).toContainEqual(['eq', [column, 'clinic-B']]);
  });
  it('does not query patient finance without a clinic', async () => {
    state.clinicId = null;
    const { client } = mount(CouponsTab);
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(state.calls).toEqual([]);
  });
  it('never falls back to a shared doctor catalog when clinic context is missing', async () => {
    expect(await fetchClinicServices('shared-doctor')).toEqual([]);
    expect(state.calls).toEqual([]);
    await fetchClinicServices('shared-doctor', undefined, 'clinic-B');
    expect(state.calls[0].ops).toContainEqual(['eq', ['clinic_id', 'clinic-B']]);
    expect(state.calls[0].ops.some(([method, args]) => method === 'eq' && args[0] === 'doctor_id')).toBe(false);
  });
  it('resolves consent ownership through clinic visits and standalone templates', async () => {
    await loadClinicConsents('same-patient', 'clinic-B');
    expect(state.calls.find(row => row.table === 'appointments')?.ops).toContainEqual(['eq', ['clinic_id', 'clinic-B']]);
    expect(state.calls.find(row => row.table === 'procedure_sessions')?.ops).toContainEqual(['eq', ['procedure_bookings.clinic_procedures.clinic_id', 'clinic-B']]);
    const templates = state.calls.filter(row => row.table === 'patient_consents').find(row => row.ops.some(([method, args]) => method === 'in' && args[0] === 'template_id'));
    expect(templates?.ops).toContainEqual(['is', ['appointment_id', null]]);
    expect(templates?.ops).toContainEqual(['is', ['procedure_session_id', null]]);
    state.calls.length = 0;
    expect(await loadClinicConsents('same-patient', null)).toEqual([]);
    expect(state.calls).toEqual([]);
  });
});