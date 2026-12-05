import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  toastWarning: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  toastFn: vi.fn(),
  invoke: vi.fn(),
  tableData: {
    medications: [] as any[],
    inventory_items: [] as any[],
    drug_brands: [] as any[],
    drug_master: [] as any[],
    drug_interactions: [] as any[],
    profiles: null as any,
    patient_skin_profiles: [] as any[],
  },
}));

const makeQuery = (table: string) => {
  const getResult = () => ({
    data: (mocks.tableData as any)[table] ?? [],
    error: null,
  });
  const q: any = {
    select: () => q,
    eq: () => q,
    is: () => q,
    in: () => q,
    or: () => q,
    ilike: () => q,
    not: () => q,
    order: () => q,
    limit: () => q,
    maybeSingle: async () => ({
      data: table === 'profiles' ? mocks.tableData.profiles : ((mocks.tableData as any)[table]?.[0] ?? null),
      error: null,
    }),
    then: (resolve: any, reject?: any) => Promise.resolve(getResult()).then(resolve, reject),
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

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ toast: mocks.toastFn }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (table: string) => makeQuery(table),
    functions: { invoke: mocks.invoke },
    auth: { getUser: async () => ({ data: { user: { id: 'doc-1' } } }) },
  },
}));

import {
  canonicalPairKey,
  extractMedicationsFromPrescriptionHtml,
  formatInteractionTitle,
  mergeInteractionFindings,
  splitIngredientTokens,
} from '@/lib/prescriptions/drugInteractions';
import {
  clearPrescriptionSafetyCache,
  usePrescriptionSafetyChecks,
} from '@/doctor/hooks/usePrescriptionSafetyChecks';
import { PrescriptionSafetyPanel } from '@/doctor/components/prescription/PrescriptionSafetyPanel';
import { PrescriptionGenerator } from '@/components/doctor/PrescriptionGenerator';

function SafetyHarness({
  initialMeds,
  clinicId = 'clinic-1',
  patientId = 'pat-1',
  notifyInteractions = true,
  enableAiFallback = true,
}: {
  initialMeds: Array<{ name: string; generic_name?: string }>;
  clinicId?: string;
  patientId?: string;
  notifyInteractions?: boolean;
  enableAiFallback?: boolean;
}) {
  const [meds, setMeds] = useState(initialMeds);
  const safety = usePrescriptionSafetyChecks({
    patientId,
    clinicId,
    medications: meds,
    notifyInteractions,
    enableAiFallback,
  });

  return (
    <div>
      <button
        type="button"
        onClick={() => setMeds((prev) => prev.map((m) => ({ ...m, name: m.name })))}
      >
        Touch
      </button>
      <button
        type="button"
        onClick={() => setMeds((prev) => prev.slice(0, 1))}
      >
        Remove Second
      </button>
      <div data-testid="blocked-state">{String(safety.isBlocked)}</div>
      <div data-testid="ack-required">{String(safety.requiresAcknowledgement)}</div>
      <div data-testid="has-interactions">{String(safety.hasInteractions)}</div>
      <PrescriptionSafetyPanel
        findings={safety.findings}
        loading={safety.loading}
        checkingInteractions={safety.checkingInteractions}
        requiresAcknowledgement={safety.requiresAcknowledgement}
        acknowledged={safety.acknowledged}
        onAcknowledgeChange={safety.setAcknowledged}
      />
      <button type="button" disabled={safety.isBlocked}>
        Save Rx
      </button>
    </div>
  );
}

describe('drugInteractions helpers', () => {
  it('extracts combination ingredients and builds order-independent pair keys', () => {
    expect(splitIngredientTokens('Doxycycline (100mg) + Lactobacillus')).toEqual(
      expect.arrayContaining(['doxycycline', 'lactobacillus']),
    );
    expect(canonicalPairKey('Isotretinoin 20mg', 'Doxycycline')).toBe(
      canonicalPairKey('doxycycline', 'isotretinoin'),
    );
    expect(formatInteractionTitle('Sotret 20', 'Doxt SL', 'Isotretinoin', 'Doxycycline')).toBe(
      'Possible interaction: Sotret 20 (Isotretinoin) + Doxt SL (Doxycycline)',
    );
  });

  it('extracts medicines cleanly from generated prescription HTML table and dedupes pairs', () => {
    const html = `<table><tbody>
      <tr><td>1</td><td><strong>Sotret 20</strong><br/><span>Generic: <strong>Isotretinoin</strong></span></td></tr>
      <tr><td>2</td><td><strong>Doxt SL</strong><br/><span>Generic: <strong>Doxycycline</strong></span></td></tr>
    </tbody></table>`;
    expect(extractMedicationsFromPrescriptionHtml(html)).toEqual([
      { name: 'Sotret 20', generic_name: 'Isotretinoin' },
      { name: 'Doxt SL', generic_name: 'Doxycycline' },
    ]);

    const merged = mergeInteractionFindings(
      [{ id: 'db-1', type: 'interaction', severity: 'major', title: 'DB', pairKey: 'a::b' }],
      [{ id: 'ai-1', type: 'interaction', severity: 'major', title: 'AI', pairKey: 'a::b' }],
    );
    expect(merged).toHaveLength(1);
    expect(merged[0].id).toBe('db-1');
  });
});

describe('usePrescriptionSafetyChecks & UI notifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearPrescriptionSafetyCache();
    mocks.tableData.medications = [];
    mocks.tableData.inventory_items = [];
    mocks.tableData.drug_brands = [];
    mocks.tableData.drug_master = [];
    mocks.tableData.drug_interactions = [];
    mocks.tableData.profiles = null;
    mocks.tableData.patient_skin_profiles = [];
    mocks.invoke.mockResolvedValue({ data: { interactions: [], ai_checked: true, checked_pair_keys: [] }, error: null });
  });

  afterEach(() => {
    cleanup();
  });

  it('resolves clinic formulary generics, matches drug_interactions DB first, notifies immediately, and never blocks Save', async () => {
    mocks.tableData.medications = [
      { name: 'Sotret 20', generic_name: 'Isotretinoin', contraindications: [] },
      { name: 'Doxt SL', generic_name: 'Doxycycline', contraindications: [] },
    ];
    mocks.tableData.drug_master = [
      { id: 'dm-iso', drug_name: 'Isotretinoin', generic_name: 'Isotretinoin', contraindications: [], indications: [] },
      { id: 'dm-doxy', drug_name: 'Doxycycline', generic_name: 'Doxycycline', contraindications: [], indications: [] },
    ];
    mocks.tableData.drug_interactions = [
      {
        id: 'int-1',
        drug_master_id_1: 'dm-iso',
        drug_master_id_2: 'dm-doxy',
        severity: 'major',
        description: 'Concurrent isotretinoin and tetracyclines increases risk of pseudotumor cerebri.',
        clinical_effect: 'Intracranial hypertension risk',
        recommendation: 'Avoid concurrent use or monitor closely for headache/visual changes.',
      },
    ];

    render(
      <SafetyHarness
        initialMeds={[
          { name: 'Sotret 20' },
          { name: 'Doxt SL' },
        ]}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/1 Possible Drug Interaction Detected/i);
    });

    expect(screen.getByRole('alert')).toHaveTextContent('Possible interaction: Sotret 20 (Isotretinoin) + Doxt SL (Doxycycline)');
    expect(screen.getByTestId('has-interactions')).toHaveTextContent('true');
    expect(screen.getByTestId('blocked-state')).toHaveTextContent('false');
    expect(screen.getByTestId('ack-required')).toHaveTextContent('false');
    expect(screen.getByRole('button', { name: 'Save Rx' })).toBeEnabled();

    expect(mocks.toastWarning).toHaveBeenCalledWith(
      'Possible interaction: Sotret 20 (Isotretinoin) + Doxt SL (Doxycycline)',
      expect.objectContaining({
        description: expect.stringContaining('You may review or continue if clinically appropriate.'),
      }),
    );
    // DB already covered the only pair, so AI fallback was skipped.
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it('falls back to check-drug-interactions for unlisted pairs, notifies doctor cleanly, and caches results', async () => {
    mocks.invoke.mockResolvedValue({
      data: {
        interactions: [
          {
            id: 'ai-int-1',
            med_a: 'Methotrexate 7.5mg',
            med_b: 'Ibuprofen 400mg',
            generic_a: 'Methotrexate',
            generic_b: 'Ibuprofen',
            severity: 'major',
            clinical_effect: 'NSAIDs reduce renal clearance of methotrexate.',
            recommendation: 'Monitor CBC/renal function or choose an alternative analgesic.',
            pair_key: 'ibuprofen::methotrexate',
            source: 'ai',
          },
        ],
        checked_pair_keys: ['ibuprofen::methotrexate'],
        ai_checked: true,
      },
      error: null,
    });

    render(
      <SafetyHarness
        initialMeds={[
          { name: 'Methotrexate 7.5mg', generic_name: 'Methotrexate' },
          { name: 'Ibuprofen 400mg', generic_name: 'Ibuprofen' },
        ]}
      />,
    );

    await waitFor(() => {
      expect(mocks.invoke).toHaveBeenCalledWith('check-drug-interactions', expect.objectContaining({
        body: expect.objectContaining({
          clinic_id: 'clinic-1',
          medications: [
            { name: 'Methotrexate 7.5mg', generic_name: 'Methotrexate', strength: null },
            { name: 'Ibuprofen 400mg', generic_name: 'Ibuprofen', strength: null },
          ],
        }),
      }));
    });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Possible interaction: Methotrexate 7.5mg (Methotrexate) + Ibuprofen 400mg (Ibuprofen)',
      );
    });
    expect(screen.getByRole('button', { name: 'Save Rx' })).toBeEnabled();
    expect(mocks.toastWarning).toHaveBeenCalledTimes(1);

    // Re-mounting / updating same pair uses cache instead of calling AI again.
    cleanup();
    mocks.invoke.mockClear();
    render(
      <SafetyHarness
        initialMeds={[
          { name: 'Methotrexate 7.5mg', generic_name: 'Methotrexate' },
          { name: 'Ibuprofen 400mg', generic_name: 'Ibuprofen' },
        ]}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('NSAIDs reduce renal clearance of methotrexate.');
    });
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it('still blocks until acknowledged for severe patient allergy conflicts', async () => {
    mocks.tableData.profiles = { allergies: ['Penicillin'] };

    render(
      <SafetyHarness
        initialMeds={[{ name: 'Penicillin V', generic_name: 'Penicillin' }]}
        enableAiFallback={false}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('blocked-state')).toHaveTextContent('true');
    });
    expect(screen.getByRole('button', { name: 'Save Rx' })).toBeDisabled();

    fireEvent.click(screen.getByRole('checkbox'));
    expect(screen.getByTestId('blocked-state')).toHaveTextContent('false');
    expect(screen.getByRole('button', { name: 'Save Rx' })).toBeEnabled();
  });

  it('surfaces drug interaction alerts inside Treatment Plan PrescriptionGenerator without blocking Print or PDF', async () => {
    mocks.invoke
      .mockResolvedValueOnce({
        data: {
          success: true,
          clinicId: 'clinic-1',
          prescription: {
            id: 'rx-1',
            prescription_number: 'RX-001',
            clinic_id: 'clinic-1',
            prescription_html: '<div>Rx</div>',
            medications: [
              { name: 'Azee 500', generic_name: 'Azithromycin' },
              { name: 'Zocon 150', generic_name: 'Fluconazole' },
            ],
          },
          prescriptionHtml: '<div>Rx</div>',
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          interactions: [
            {
              id: 'ai-az-fl',
              med_a: 'Azee 500',
              med_b: 'Zocon 150',
              generic_a: 'Azithromycin',
              generic_b: 'Fluconazole',
              severity: 'moderate',
              clinical_effect: 'Additive QT interval prolongation risk.',
              recommendation: 'Consider ECG monitoring or alternative if patient has cardiac risk factors.',
              pair_key: 'azithromycin::fluconazole',
              source: 'ai',
            },
          ],
          checked_pair_keys: ['azithromycin::fluconazole'],
          ai_checked: true,
        },
        error: null,
      });

    render(
      <PrescriptionGenerator
        treatmentPlanId="tp-1"
        doctorId="doc-1"
        patientId="pat-1"
        patientName="Test Patient"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Generate Prescription/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Possible interaction: Azee 500 (Azithromycin) + Zocon 150 (Fluconazole)');
    });

    expect(screen.getByRole('button', { name: /Print/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /PDF/i })).toBeEnabled();
  });
});
