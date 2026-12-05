import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  invoke: vi.fn(),
  from: vi.fn(),
  toast: vi.fn(),
  sonnerSuccess: vi.fn(),
  sonnerError: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } } }),
    },
    rpc: mocks.rpc,
    functions: { invoke: mocks.invoke },
    from: mocks.from,
  },
}));

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ toast: mocks.toast }),
}));

vi.mock('sonner', () => ({
  toast: {
    success: mocks.sonnerSuccess,
    error: mocks.sonnerError,
    warning: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('@/shared/hooks/useClinicAdminAuth', () => ({
  useClinicAdminAuth: () => ({ clinicId: 'clinic-1' }),
}));

vi.mock('@/hooks/usePatientDobRequirement', () => ({
  usePatientDobRequirement: () => ({
    requirePatientDob: false,
    dobPolicyLoading: false,
    dobPolicyError: false,
  }),
}));

vi.mock('@/lib/clinicDoctors', () => ({
  loadClinicDoctors: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/shared/hooks/usePatientSearch', () => ({
  resolveClinicId: vi.fn().mockResolvedValue('clinic-1'),
}));

vi.mock('@/components/patients/PatientCustomFieldsSection', () => ({
  PatientCustomFieldsSection: () => null,
  savePatientCustomFieldValues: vi.fn().mockResolvedValue(undefined),
  usePatientCustomFields: () => ({ data: [] }),
}));

vi.mock('@/shared/components/patients/ReferralFields', () => ({
  ReferralFields: () => null,
}));

vi.mock('@/lib/patients/patientReferral', () => ({
  emptyReferral: { source: '', detail: '', doctorId: '', patientId: '' },
  hasReferral: () => false,
  saveClinicPatientReferral: vi.fn().mockResolvedValue(undefined),
}));

import { composePatientFullName, splitPatientFullName } from '@/lib/patients/patientNameParts';
import { EditPatientDialog } from '@/components/doctor/EditPatientDialog';
import { EditPatientNameButton } from '@/components/patient-profile/EditPatientNameButton';
import { AddPatientDialog } from '@/shared/components/patients/AddPatientDialog';
import PublicPatientRegistration from '@/pages/PublicPatientRegistration';

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('patientNameParts helper', () => {
  it('composes optional middle name seamlessly without extra spaces', () => {
    expect(composePatientFullName({ firstName: 'Harshvardhan', middleName: 'Sanjay', lastName: 'Kamble' })).toBe(
      'Harshvardhan Sanjay Kamble',
    );
    expect(composePatientFullName({ firstName: 'Priya', middleName: '', lastName: 'Sharma' })).toBe(
      'Priya Sharma',
    );
    expect(composePatientFullName({ firstName: '  Asha  ', middleName: undefined, lastName: ' ' })).toBe('Asha');
  });

  it('splits 1, 2, 3, and multi-word middle names losslessly', () => {
    expect(splitPatientFullName('Harshvardhan Sanjay Kamble')).toEqual({
      firstName: 'Harshvardhan',
      middleName: 'Sanjay',
      lastName: 'Kamble',
    });
    expect(splitPatientFullName('Priya Sharma')).toEqual({
      firstName: 'Priya',
      middleName: '',
      lastName: 'Sharma',
    });
    expect(splitPatientFullName('Prince')).toEqual({
      firstName: 'Prince',
      middleName: '',
      lastName: '',
    });
    expect(splitPatientFullName('A B C D')).toEqual({
      firstName: 'A',
      middleName: 'B C',
      lastName: 'D',
    });
  });
});

describe('patient forms optional Middle Name support', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rpc.mockResolvedValue({ data: { id: 'pat-1' }, error: null });
    mocks.invoke.mockResolvedValue({ data: { success: true, userId: 'pat-1' }, error: null });
    mocks.from.mockImplementation(() => {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        limit: () => Promise.resolve({ data: [{ user_id: 'doc-1' }], error: null }),
        update: () => chain,
        insert: () => Promise.resolve({ data: null, error: null }),
        maybeSingle: () => Promise.resolve({ data: null, error: null }),
        single: () =>
          Promise.resolve({
            data: {
              id: 'branch-1',
              branch_name: 'Main Branch',
              branch_code: 'MB',
              clinic_id: 'clinic-1',
              settings: {},
              is_active: true,
              clinics: { clinic_name: 'Aurora Clinic', clinic_logo_url: null },
            },
            error: null,
          }),
      };
      return chain;
    });
  });

  it('EditPatientDialog pre-fills First, Middle (optional), and Last names and updates full_name', async () => {
    const onUpdated = vi.fn();
    renderWithQuery(
      <EditPatientDialog
        patientId="pat-1"
        clinicId="clinic-1"
        initialData={{
          full_name: 'Harshvardhan Sanjay Kamble',
          email: 'h@example.com',
          phone: '+919000000001',
          birth_date: '2003-01-01',
          gender: 'male',
          medical_conditions: [],
          allergies: [],
        }}
        open={true}
        onOpenChange={vi.fn()}
        onPatientUpdated={onUpdated}
      />,
    );

    const first = screen.getByLabelText(/First Name/i) as HTMLInputElement;
    const middle = screen.getByLabelText(/Middle Name/i) as HTMLInputElement;
    const last = screen.getByLabelText(/Last Name/i) as HTMLInputElement;

    expect(first.value).toBe('Harshvardhan');
    expect(middle.value).toBe('Sanjay');
    expect(last.value).toBe('Kamble');
    expect(middle.required).toBe(false);
    expect(last.required).toBe(false);

    // Clear middle name (optional) and save
    fireEvent.change(middle, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(mocks.rpc).toHaveBeenCalledWith(
        'update_clinic_patient_profile',
        expect.objectContaining({
          p_changes: expect.objectContaining({
            full_name: 'Harshvardhan Kamble',
          }),
        }),
      );
    });
    expect(onUpdated).toHaveBeenCalled();
  });

  it('EditPatientNameButton renders optional Middle Name and saves composed full name', async () => {
    renderWithQuery(<EditPatientNameButton patientId="pat-1" currentName="Priya Sharma" />);
    fireEvent.click(screen.getByRole('button', { name: /Edit name/i }));

    const first = screen.getByLabelText(/First Name/i) as HTMLInputElement;
    const middle = screen.getByLabelText(/Middle Name/i) as HTMLInputElement;
    const last = screen.getByLabelText(/Last Name/i) as HTMLInputElement;

    expect(first.value).toBe('Priya');
    expect(middle.value).toBe('');
    expect(last.value).toBe('Sharma');
    expect(middle.required).toBe(false);

    fireEvent.change(middle, { target: { value: 'Arjun' } });
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));

    await waitFor(() => {
      expect(mocks.rpc).toHaveBeenCalledWith('update_clinic_patient_name', {
        p_patient_id: 'pat-1',
        p_clinic_id: 'clinic-1',
        p_new_name: 'Priya Arjun Sharma',
      });
    });
  });

  it('AddPatientDialog keeps Middle Name optional and sends composed patientName', async () => {
    mocks.rpc.mockResolvedValue({ data: { available: true }, error: null });
    renderWithQuery(
      <AddPatientDialog
        clinicId="clinic-1"
        doctorId="doc-1"
        open={true}
        onOpenChange={vi.fn()}
        onPatientAdded={vi.fn()}
        variant="sheet"
      />,
    );

    const first = screen.getByLabelText(/First Name/i) as HTMLInputElement;
    const middle = screen.getByLabelText(/Middle Name/i) as HTMLInputElement;
    const last = screen.getByLabelText(/Last Name/i) as HTMLInputElement;
    expect(middle.required).toBe(false);

    fireEvent.change(first, { target: { value: 'Priya' } });
    fireEvent.change(middle, { target: { value: 'Arjun' } });
    fireEvent.change(last, { target: { value: 'Sharma' } });

    const phoneInput = screen.getByPlaceholderText('Phone number');
    fireEvent.change(phoneInput, { target: { value: '9876543210' } });

    const genderSelect = screen.getByLabelText(/Gender/i);
    fireEvent.change(genderSelect, { target: { value: 'female' } });

    const addBtn = screen.getByRole('button', { name: /Add Patient/i });
    expect(addBtn).not.toBeDisabled();
    fireEvent.click(addBtn);

    await waitFor(() => {
      expect(mocks.invoke).toHaveBeenCalledWith(
        'invite-patient',
        expect.objectContaining({
          body: expect.objectContaining({
            patientName: 'Priya Arjun Sharma',
          }),
        }),
      );
    });
  });

  it('AddPatientDialog submits cleanly when Middle Name is left blank', async () => {
    mocks.rpc.mockResolvedValue({ data: { available: true }, error: null });
    renderWithQuery(
      <AddPatientDialog
        clinicId="clinic-1"
        doctorId="doc-1"
        open={true}
        onOpenChange={vi.fn()}
        onPatientAdded={vi.fn()}
        variant="sheet"
      />,
    );

    fireEvent.change(screen.getByLabelText(/First Name/i), { target: { value: 'Priya' } });
    fireEvent.change(screen.getByLabelText(/Last Name/i), { target: { value: 'Sharma' } });
    fireEvent.change(screen.getByPlaceholderText('Phone number'), { target: { value: '9876543210' } });
    fireEvent.change(screen.getByLabelText(/Gender/i), { target: { value: 'female' } });

    const addBtn = screen.getByRole('button', { name: /Add Patient/i });
    expect(addBtn).not.toBeDisabled();
    fireEvent.click(addBtn);

    await waitFor(() => {
      expect(mocks.invoke).toHaveBeenCalledWith(
        'invite-patient',
        expect.objectContaining({
          body: expect.objectContaining({
            patientName: 'Priya Sharma',
          }),
        }),
      );
    });
  });

  it('PublicPatientRegistration renders optional Middle Name and advances without filling it', async () => {
    // Polyfill pointer/scroll APIs needed by Radix Select in jsdom
    Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture || (() => false);
    Element.prototype.scrollIntoView = Element.prototype.scrollIntoView || (() => {});

    renderWithQuery(
      <MemoryRouter initialEntries={['/register/branch-1']}>
        <Routes>
          <Route path="/register/:branchId" element={<PublicPatientRegistration />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Aurora Clinic')).toBeInTheDocument();
    });

    const first = document.querySelector('[data-field="first_name"]') as HTMLInputElement;
    const middle = document.querySelector('[data-field="middle_name"]') as HTMLInputElement;
    const last = document.querySelector('[data-field="last_name"]') as HTMLInputElement;
    expect(middle).toBeTruthy();
    expect(middle.required).toBe(false);

    fireEvent.change(first, { target: { value: 'Priya' } });
    fireEvent.change(last, { target: { value: 'Sharma' } });
    fireEvent.change(screen.getByPlaceholderText('Phone number'), { target: { value: '9876543210' } });

    const genderTrigger = document.querySelector('[data-field="gender"]') as HTMLElement;
    fireEvent.click(genderTrigger);
    const femaleOpt = await screen.findByRole('option', { name: 'Female' });
    fireEvent.click(femaleOpt);

    fireEvent.click(screen.getByRole('button', { name: /Next/i }));

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/What brings you in today\?/i)).toBeInTheDocument();
    });
  });
});
