import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'doc-1' } } }),
    },
    from: mocks.from,
    rpc: mocks.rpc,
    functions: { invoke: mocks.invoke },
  },
}));

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ toast: mocks.toast }),
}));

vi.mock('@/hooks/useClinic', () => ({
  useClinic: () => ({ activeClinic: { id: 'clinic-1' } }),
}));

vi.mock('@/hooks/useClinicSettings', () => ({
  useClinicSettings: () => ({ settings: {} }),
}));

vi.mock('@/hooks/usePatientDobRequirement', () => ({
  usePatientDobRequirement: () => ({
    requirePatientDob: false,
    dobPolicyLoading: false,
    dobPolicyError: false,
  }),
}));

vi.mock('@/hooks/useDoctorConsultationFee', () => ({
  useDoctorBranchFees: () => ({
    resolveFee: () => ({ consultation_fee: 500, follow_up_fee: 300 }),
  }),
}));

vi.mock('@/hooks/useAppointmentAvailability', () => ({
  useAppointmentAvailability: () => ({
    slots: [],
    window: null,
    loading: false,
    checkConflict: vi.fn().mockResolvedValue({ hasConflict: false }),
  }),
}));

vi.mock('@/hooks/useBranchBusinessHours', () => ({
  useBranchBusinessHours: () => ({
    isLoading: false,
    isError: false,
    isClosed: false,
    openMinutes: 540,
    closeMinutes: 1200,
    isWithinHours: () => true,
  }),
}));

vi.mock('@/shared/hooks/usePatientSearch', () => ({
  resolveClinicId: vi.fn().mockResolvedValue('clinic-1'),
  searchClinicPatients: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/components/appointments/BookingComplaintField', () => ({
  BookingComplaintField: () => null,
}));
vi.mock('@/components/appointments/BookingReminderField', () => ({
  BookingReminderField: () => null,
}));
vi.mock('@/components/appointments/ActivePackageRedeemSection', () => ({
  ActivePackageRedeemSection: () => null,
}));
vi.mock('@/components/appointments/TherapistSelector', () => ({
  TherapistSelector: () => null,
}));
vi.mock('@/components/appointments/RoomSelector', () => ({
  RoomSelector: () => null,
}));
vi.mock('@/shared/components/patients/TemporaryPatientIdReview', () => ({
  TemporaryPatientIdReview: () => null,
}));
vi.mock('@/shared/components/patients/ReferralFields', () => ({
  ReferralFields: () => null,
}));
vi.mock('@/components/calendar/POSModal', () => ({
  POSModal: () => null,
}));
vi.mock('@/components/lab/LabTestBookingDialog', () => ({
  LabTestBookingDialog: () => null,
}));
vi.mock('@/components/doctor/EditPatientDialog', () => ({
  EditPatientDialog: () => null,
}));

import { ZenotiStyleBookingForm } from '@/components/appointments/ZenotiStyleBookingForm';

describe('ZenotiStyleBookingForm optional Middle Name', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rpc.mockResolvedValue({ data: [], error: null });
    mocks.invoke.mockResolvedValue({ data: { success: true, userId: 'pat-99' }, error: null });
    mocks.from.mockImplementation(() => {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        in: () => chain,
        order: () => chain,
        limit: () => Promise.resolve({ data: [], error: null }),
        maybeSingle: () => Promise.resolve({ data: { id: 'pat-99', full_name: 'Harshvardhan Sanjay Kamble' }, error: null }),
        then: (resolve: any) => Promise.resolve({ data: [], error: null }).then(resolve),
      };
      return chain;
    });
  });

  it('allows entering optional Middle Name or leaving it blank when registering a New Patient', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <ZenotiStyleBookingForm
          mode="quick"
          selectedDate={new Date('2026-12-03T09:00:00')}
          selectedTime="10:00"
          clinicId="clinic-1"
          doctorId="doc-1"
          onSuccess={vi.fn()}
          onCancel={vi.fn()}
        />
      </QueryClientProvider>,
    );

    const regBtn = await screen.findByRole('button', { name: /Register New Patient/i });
    fireEvent.click(regBtn);

    const first = screen.getByLabelText(/First Name/i) as HTMLInputElement;
    const middle = screen.getByLabelText(/Middle Name/i) as HTMLInputElement;
    const last = screen.getByLabelText(/Last Name/i) as HTMLInputElement;
    expect(middle.required).toBe(false);
    expect(last.required).toBe(false);

    fireEvent.change(first, { target: { value: 'Harshvardhan' } });
    fireEvent.change(middle, { target: { value: 'Sanjay' } });
    fireEvent.change(last, { target: { value: 'Kamble' } });
    fireEvent.change(screen.getByPlaceholderText('Phone number'), { target: { value: '9000000001' } });

    const submitNewBtn = screen.getByRole('button', { name: /Register & Select|Save & Select Patient|Add Patient|Create Patient|Register Patient/i });
    fireEvent.click(submitNewBtn);

    await waitFor(() => {
      expect(mocks.invoke).toHaveBeenCalledWith(
        'invite-patient',
        expect.objectContaining({
          body: expect.objectContaining({
            patientName: 'Harshvardhan Sanjay Kamble',
          }),
        }),
      );
    });
  });

  it('allows submitting New Patient cleanly when optional Middle Name is left blank', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <ZenotiStyleBookingForm
          mode="quick"
          selectedDate={new Date('2026-12-03T09:00:00')}
          selectedTime="10:00"
          clinicId="clinic-1"
          doctorId="doc-1"
          onSuccess={vi.fn()}
          onCancel={vi.fn()}
        />
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Register New Patient/i }));
    fireEvent.change(screen.getByLabelText(/First Name/i), { target: { value: 'Harshvardhan' } });
    fireEvent.change(screen.getByLabelText(/Last Name/i), { target: { value: 'Kamble' } });
    fireEvent.change(screen.getByPlaceholderText('Phone number'), { target: { value: '9000000001' } });

    fireEvent.click(screen.getByRole('button', { name: /Register & Select/i }));

    await waitFor(() => {
      expect(mocks.invoke).toHaveBeenCalledWith(
        'invite-patient',
        expect.objectContaining({
          body: expect.objectContaining({
            patientName: 'Harshvardhan Kamble',
          }),
        }),
      );
    });
  });
});
