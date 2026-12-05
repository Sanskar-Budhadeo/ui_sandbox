import React from 'react';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: state.rpc } }));
import { useClinicAppointmentsByDate } from '@/hooks/useClinicAppointmentsByDate';
afterEach(cleanup);
it('AT-20 queries the whole selected local-day range including its last day', async () => {
  state.rpc.mockResolvedValue({ data: { appointments: [{ id: 'last-day', appointment_date: '2026-11-04T12:00:00', patient_name: 'Test patient' }] }, error: null });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const range = { from: new Date(2026, 10, 3), to: new Date(2026, 10, 4) };
  const view = renderHook(() => useClinicAppointmentsByDate('clinic', 'branch', range), { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
  await waitFor(() => expect(view.result.current.isSuccess).toBe(true));
  const start = new Date(2026, 10, 3, 0, 0, 0, 0).toISOString();
  const end = new Date(2026, 10, 4, 23, 59, 59, 999).toISOString();
  expect(state.rpc).toHaveBeenCalledWith('get_clinic_day_activities', { _clinic_id: 'clinic', _branch_id: 'branch', _day_start: start, _day_end: end });
  expect(view.result.current.data?.map(row => row.id)).toEqual(['last-day']);
});