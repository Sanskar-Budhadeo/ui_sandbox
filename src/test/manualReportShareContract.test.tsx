import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ send: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/invokeWhatsApp', () => ({ invokeWhatsApp: mocks.send }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'doctor' } }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      const query: any = {
        select: () => query, eq: () => query, order: () => query, limit: () => query,
        maybeSingle: async () => ({ error: null, data: table === 'profiles'
          ? { id: 'patient', full_name: 'Registered Patient', phone: '+447700900123' }
          : table === 'clinic_patient_relationships' ? { consent_given: true } : null }),
      };
      return query;
    },
  },
}));

import { ManualReportShareModal } from '@/components/reports/ManualReportShareModal';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('manual report sender contract', () => {
  it('sends both ID-based and legacy fields using the registered patient details', async () => {
    mocks.send.mockResolvedValue({ data: { skipped: true }, error: null });
    render(<ManualReportShareModal open analysisId="analysis" analysisType="hair"
      patientId="patient" clinicId="clinic" branchId="branch"
      patientName="Outdated Name" patientPhone="9876543210" />);
    await screen.findByText('Registered Patient');
    const button = screen.getByRole('button', { name: /Send Report$/ });
    await waitFor(() => expect(button).not.toBeDisabled());
    fireEvent.click(button);
    await waitFor(() => expect(mocks.send).toHaveBeenCalledWith('send-report-whatsapp', {
      body: {
        analysisId: 'analysis', analysisType: 'hair', patientId: 'patient', clinicId: 'clinic',
        patientName: 'Registered Patient', patientPhone: '+447700900123',
        branchId: 'branch', doctorRemarks: null,
      },
    }));
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });
});