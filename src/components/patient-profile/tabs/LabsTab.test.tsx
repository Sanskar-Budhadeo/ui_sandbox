import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  order: { id: 'order-a', clinic_id: 'clinic-a', patient_id: 'patient-a', test_name: 'CBC', status: 'pending', ordered_at: '2026-11-26T06:00:00Z', created_at: '2026-11-26T06:00:00Z' },
  result: null as any,
  upload: vi.fn(async (_path: string, _file: File) => ({ error: null })),
}));
vi.mock('@/hooks/useClinic', () => ({ useClinic: () => ({ clinic: { id: 'clinic-a' } }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'doctor-a' } }) }));
vi.mock('@/doctor/components/lab/LabOrderDialog', () => ({ LabOrderDialog: () => null }));
vi.mock('../EntityDetailSheet', () => ({ default: () => null }));
vi.mock('react-webcam', () => ({ default: () => null }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getUser: async () => ({ data: { user: { id: 'doctor-a' } } }) },
  storage: { from: () => ({ upload: state.upload, getPublicUrl: (path: string) => ({ data: { publicUrl: `https://example.invalid/lab-reports/${path}` } }) }) },
  channel: () => { const channel: any = { on: () => channel, subscribe: () => channel }; return channel; },
  removeChannel: vi.fn(),
  from: (table: string) => {
    const data = () => table === 'lab_test_orders' ? [state.order] : table === 'lab_test_results' ? (state.result ? [state.result] : []) : [];
    const query: any = {
      select: () => query, eq: () => query, order: () => query, is: () => query, in: () => query,
      update: (payload: any) => { if (table === 'lab_test_orders') Object.assign(state.order, payload); return query; },
      insert: (payload: any) => { if (table === 'lab_test_results') state.result = { id: 'result-a', ...payload }; return query; },
      maybeSingle: async () => ({ data: table === 'clinic_patient_relationships' ? { clinic_id: 'clinic-a', branch_id: 'branch-a' } : data()[0] || null, error: null }),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: data(), error: null }).then(resolve),
    };
    return query;
  },
} }));
import LabsTab from './LabsTab';
afterEach(() => cleanup());

it('uploads a report from the patient Labs tab, saves it and reads the attachment back', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><LabsTab patientId="patient-a" /></QueryClientProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'Enter or upload results for CBC' }));
  fireEvent.mouseDown(screen.getByRole('tab', { name: 'Upload' }));
  fireEvent.click(screen.getByRole('tab', { name: 'Upload' }));
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error('Lab report file input was not opened');
  fireEvent.change(input, { target: { files: [new File(['report'], 'cbc.pdf', { type: 'application/pdf' })] } });
  await waitFor(() => expect(state.upload).toHaveBeenCalled());
  const path = state.upload.mock.calls[0]?.[0] as string | undefined;
  expect(path).toMatch(/^clinic-a\/order-a\/.+\.pdf$/);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save Result' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Save Result' }));
  expect(await screen.findByText('1 report file(s)')).toBeInTheDocument();
  expect(state.result.order_id).toBe('order-a');
  expect(state.result.attachment_urls).toEqual([`https://example.invalid/lab-reports/${path}`]);
  expect(state.order.status).toBe('completed');
  client.clear();
});