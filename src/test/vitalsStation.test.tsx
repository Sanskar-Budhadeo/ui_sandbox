import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ insert: vi.fn(async (_payload: unknown) => ({ error: null })) }));
vi.mock('@/shared/hooks/useStaffAuth', () => ({ useStaffAuth: () => ({ staffProfile: { user_id: 'staff-a', clinic_id: 'clinic-a', branch_id: 'branch-a', staff_role: 'nurse' } }) }));
vi.mock('@/lib/vitalsContext', () => ({ resolveVitalsClinicId: async () => 'clinic-a', resolveVitalsContext: async () => ({ tokenId: null, sessionId: null }) }));
vi.mock('@/components/shared/TodayPatientQueue', () => ({ TodayPatientQueue: ({ onRecordVitals }: any) => <button onClick={() => onRecordVitals('patient-a', 'appointment-a')}>Record patient vitals</button> }));
vi.mock('@/staff/components/StaffTaskBoard', () => ({ StaffTaskBoard: () => null }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ insert: state.insert }) } }));
import { VitalsStation } from '@/staff/pages/VitalsStation';
afterEach(() => cleanup());

it('saves staff SpO2 under the calendar measurement field and refreshes vitals badges', async () => {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  render(<QueryClientProvider client={client}><VitalsStation /></QueryClientProvider>);
  fireEvent.click(screen.getByRole('button', { name: 'Record patient vitals' }));
  fireEvent.change(screen.getByPlaceholderText('98'), { target: { value: '97' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save vitals' }));
  await waitFor(() => expect(state.insert).toHaveBeenCalledWith(expect.objectContaining({
    clinic_id: 'clinic-a', patient_id: 'patient-a', appointment_id: 'appointment-a', oxygen_saturation: 97,
  })));
  expect(state.insert.mock.calls[0]?.[0]).not.toHaveProperty('spo2');
  await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['vitals-status'] }));
  client.clear();
});