import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  toastWarning: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  invoke: vi.fn(),
}));

const makeQuery = () => {
  const result = { data: [], error: null };
  const q: any = {
    select: () => q,
    eq: () => q,
    is: () => q,
    in: () => q,
    or: () => q,
    not: () => q,
    ilike: () => q,
    order: () => q,
    limit: () => q,
    maybeSingle: async () => ({ data: null, error: null }),
    then: (resolve: any, reject?: any) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

vi.mock('sonner', () => ({
  toast: {
    warning: mocks.toastWarning,
    error: mocks.toastError,
    success: mocks.toastSuccess,
    info: vi.fn(),
  },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => makeQuery(),
    functions: { invoke: mocks.invoke },
    auth: { getUser: async () => ({ data: { user: { id: 'doc-1' } } }) },
  },
}));

vi.mock('@/utils/clinicLetterhead', () => ({
  fetchActiveLetterhead: async () => ({ margins: {} }),
}));

vi.mock('@/hooks/useClinicWatermarkSettings', () => ({
  useClinicWatermarkSettings: () => ({ data: null }),
}));

vi.mock('@/lib/print/watermark', () => ({
  WatermarkLayer: () => null,
  buildWatermarkHtml: () => '',
  isWatermarkActiveForScope: () => false,
}));

vi.mock('@/lib/prescriptions/rxSectionLayout', () => ({
  useRxSectionLayout: () => ({
    layout: [
      { key: 'medications', title: 'Medications', enabled: true },
      { key: 'diagnosis', title: 'Diagnosis', enabled: true },
    ],
    save: vi.fn(),
  }),
  rxOrderMap: () => ({ medications: 1, diagnosis: 0 }),
  isRxSectionOn: (_layout: any, k: string) => k === 'medications',
}));

vi.mock('@/lib/prescriptions/rxWorkspacePrefs', () => ({
  useRxWorkspacePrefs: () => ({ mode: 'steps', grouping: false, locked: false, save: vi.fn() }),
}));

vi.mock('@/shared/hooks/useRxOptions', () => ({
  RX_DEFAULTS: {
    rx_dosage: [],
    rx_frequency: [],
    rx_timing: [],
    rx_duration: [],
    rx_site: [],
    rx_instructions: [],
  },
  useRxOptions: () => ({
    rx_dosage: [{ value: '1 tablet', label: '1 tablet' }],
    rx_frequency: [{ value: '1-0-1', label: 'Morning & Evening' }],
    rx_timing: [{ value: 'After food', label: 'After food' }],
    rx_duration: [{ value: '7 days', label: '7 days' }],
    rx_site: [],
    rx_instructions: [],
  }),
}));

vi.mock('@/shared/components/prescriptions/DiagnosisPicker', () => ({ DiagnosisPicker: () => null }));
vi.mock('@/components/doctor/BodyMapAnnotator', () => ({ BodyMapAnnotator: () => null }));
vi.mock('@/doctor/components/RxSectionSettingsDialog', () => ({ RxSectionSettingsDialog: () => null }));
vi.mock('@/shared/components/prescriptions/AddMedicineToMasterDialog', () => ({
  AddMedicineToMasterDialog: () => null,
}));
vi.mock('@/shared/components/prescriptions/RxOptionsManager', () => ({ RxOptionsManager: () => null }));
vi.mock('@/shared/components/prescriptions/RxComboCell', () => ({
  RxComboCell: ({ value, onChange, placeholder, id }: any) => (
    <input
      id={id}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}));
vi.mock('@/doctor/hooks/useMedicationSuggestions', () => ({
  useMedicationSuggestions: () => ({
    favorites: [],
    saved: [],
    results: [],
    loading: false,
    search: vi.fn(),
    toggleFavorite: vi.fn(),
    isFavorite: () => undefined,
    bumpUsage: vi.fn(),
    resolveShortcut: () => undefined,
    defaultFor: () => null,
  }),
}));

import { clearPrescriptionSafetyCache } from '@/doctor/hooks/usePrescriptionSafetyChecks';
import { PrescriptionPreviewEditor } from '@/doctor/components/PrescriptionPreviewEditor';

describe('PrescriptionPreviewEditor manual Rx interaction alerts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearPrescriptionSafetyCache();
  });

  afterEach(() => {
    cleanup();
  });

  it('notifies doctor when adding an interacting second medicine in Manual Rx while keeping Save/Print/WhatsApp enabled', async () => {
    mocks.invoke.mockResolvedValue({
      data: {
        interactions: [
          {
            id: 'ai-iso-doxy',
            med_a: 'Isotretinoin 20mg',
            med_b: 'Doxycycline 100mg',
            severity: 'major',
            clinical_effect: 'Increased risk of benign intracranial hypertension.',
            recommendation: 'Avoid combination or monitor closely.',
            pair_key: 'doxycycline::isotretinoin',
            source: 'ai',
          },
        ],
        checked_pair_keys: ['doxycycline::isotretinoin'],
        ai_checked: true,
      },
      error: null,
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <PrescriptionPreviewEditor
          prescriptionData={{
            medications: [{ name: 'Isotretinoin 20mg', dosage: '1 cap', frequency: '0-0-1', duration: '30 days' }],
            procedures: [],
            diagnosis: 'Severe acne',
            instructions: '',
            warnings: [],
            followUp: '',
            notes: '',
          }}
          prescriptionHtml=""
          patientName="Harshvardhan Kamble"
          patientId="pat-1"
          doctorId="doc-1"
          clinicId="clinic-1"
          canEndConsultation
          onSave={vi.fn(async () => {})}
          onCancel={vi.fn()}
        />
      </QueryClientProvider>,
    );

    // Doctor clicks Add row and enters the 2nd medicine manually
    fireEvent.click(screen.getByRole('button', { name: /^Add$/i }));
    const brandInputs = screen.getAllByPlaceholderText('Brand / generic');
    expect(brandInputs).toHaveLength(2);
    fireEvent.change(brandInputs[1], { target: { value: 'Doxycycline 100mg' } });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Possible interaction: Isotretinoin 20mg + Doxycycline 100mg',
      );
    });

    expect(mocks.toastWarning).toHaveBeenCalledWith(
      'Possible interaction: Isotretinoin 20mg + Doxycycline 100mg',
      expect.any(Object),
    );

    // Doctor can still save/print/WhatsApp/complete consultation if they choose to continue
    expect(screen.getByRole('button', { name: /^Save$/i })).toBeEnabled();
    expect(screen.getAllByRole('button', { name: /^Print$/i }).every((b) => !b.hasAttribute('disabled'))).toBe(true);
    expect(screen.getByRole('button', { name: /WhatsApp/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Save & End Consultation/i })).toBeEnabled();
  });
});
