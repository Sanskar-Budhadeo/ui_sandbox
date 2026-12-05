import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const state = vi.hoisted(() => ({
  invoke: vi.fn(),
  toast: vi.fn(),
}));

const makeQuery = () => {
  const result = { data: [], error: null };
  const q: any = {
    select: () => q,
    eq: () => q,
    is: () => q,
    in: () => q,
    order: () => q,
    limit: () => q,
    maybeSingle: async () => ({ data: null, error: null }),
    then: (resolve: any) => Promise.resolve(result).then(resolve),
  };
  return q;
};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => makeQuery(),
    functions: { invoke: state.invoke },
    auth: { getUser: async () => ({ data: { user: { id: 'doc-1' } } }) },
  },
}));
vi.mock('@/hooks/useClinic', () => ({ useClinic: () => ({ clinic: { id: 'clinic-1' } }) }));
vi.mock('@/hooks/useTrainingWorkflowSettings', () => ({
  useTrainingWorkflowSettings: () => ({ settings: { auto_populate_rx_template_on_diagnosis: false }, isLoading: false, error: null }),
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: state.toast }) }));
vi.mock('@/lib/prescriptions/rxWorkspacePrefs', () => ({
  useRxWorkspacePrefs: () => ({ mode: 'steps', locked: false, save: vi.fn() }),
}));
vi.mock('@/doctor/hooks/useVoicePrescription', () => ({
  useVoicePrescription: () => ({
    state: 'idle',
    prescription: null,
    prescriptionHtml: '',
    isRecording: false,
    transcript: '',
    startRecording: vi.fn(),
    stopRecording: vi.fn(),
    cancelRecording: vi.fn(),
    reset: vi.fn(),
  }),
}));
vi.mock('@/shared/components/prescriptions/DiagnosisPicker', () => ({ DiagnosisPicker: () => null }));
vi.mock('@/shared/components/prescriptions/UnavailableMedicinesDialog', () => ({ UnavailableMedicinesDialog: () => null }));
vi.mock('@/doctor/components/PrescriptionPreviewEditor', () => ({
  PrescriptionPreviewEditor: ({ prescriptionData }: any) => <div data-testid="rx-preview">{prescriptionData?.diagnosis}</div>,
}));

import { QuickPrescriptionDialog } from '@/doctor/components/QuickPrescriptionDialog';

describe('QuickPrescriptionDialog AI generation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    cleanup();
  });

  it('surfaces real gateway/runtime error message instead of generic non-2xx boilerplate', async () => {
    state.invoke.mockResolvedValueOnce({
      data: null,
      error: {
        message: 'Edge Function returned a non-2xx status code',
        context: new Response(JSON.stringify({ code: 'WORKER_LIMIT', message: 'Worker memory limit exceeded' }), { status: 546 }),
      },
    });

    render(
      <QuickPrescriptionDialog
        open
        onOpenChange={vi.fn()}
        patientId="33333333-3333-4333-8333-333333333333"
        patientName="Harshvardhan Kamble"
        doctorId="22222222-2222-4222-8222-222222222222"
        clinicId="11111111-1111-4111-8111-111111111111"
        sessionId=""
        initialTab="ai"
      />,
    );

    const input = screen.getByPlaceholderText(/Acne grade 2/i);
    fireEvent.change(input, { target: { value: 'acne grade 2' } });
    fireEvent.click(screen.getByRole('button', { name: /Generate Prescription/i }));

    await waitFor(() => {
      expect(state.invoke).toHaveBeenCalledWith('suggest-prescription-from-condition', {
        body: expect.objectContaining({
          condition: 'acne grade 2',
          clinicId: '11111111-1111-4111-8111-111111111111',
          sessionId: undefined,
        }),
      });
      expect(state.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Failed to generate prescription',
          description: 'Worker memory limit exceeded',
          variant: 'destructive',
        }),
      );
    });
  });

  it('opens prescription preview editor when AI generation succeeds', async () => {
    state.invoke.mockResolvedValueOnce({
      data: {
        success: true,
        prescription: {
          diagnosis: 'Acne grade 2',
          medications: [{ name: 'XERINA CREAM', dosage: 'Thin layer', frequency: '0-0-1', duration: '14 days' }],
          procedures: [],
        },
        prescriptionHtml: '<div>Rx</div>',
        unavailable_medications: [],
      },
      error: null,
    });

    render(
      <QuickPrescriptionDialog
        open
        onOpenChange={vi.fn()}
        patientId="33333333-3333-4333-8333-333333333333"
        patientName="Harshvardhan Kamble"
        doctorId="22222222-2222-4222-8222-222222222222"
        clinicId="11111111-1111-4111-8111-111111111111"
        initialTab="ai"
      />,
    );

    fireEvent.change(screen.getByPlaceholderText(/Acne grade 2/i), { target: { value: 'acne grade 2' } });
    fireEvent.click(screen.getByRole('button', { name: /Generate Prescription/i }));

    await waitFor(() => {
      expect(screen.getByTestId('rx-preview')).toHaveTextContent('Acne grade 2');
    });
  });
});
