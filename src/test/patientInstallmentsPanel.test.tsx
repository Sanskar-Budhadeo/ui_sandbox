import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { PatientInstallmentsPanel } from '@/shared/components/packages/PatientInstallmentsPanel';
import { supabase } from '@/integrations/supabase/client';

vi.mock('@/integrations/supabase/client', () => {
  return {
    supabase: {
      from: vi.fn(),
    },
  };
});

describe('PatientInstallmentsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders only the current package installment plan, excluding completed packages', async () => {
    // Mock package_session_usage returning pkg-2 for appointment-current
    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'package_session_usage') {
        return {
          select: () => ({
            eq: () => ({
              neq: () => ({
                limit: () => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { patient_package_id: 'pkg-2' },
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === 'patient_packages') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: 'pkg-2',
                  status: 'active',
                  created_at: '2026-11-05T00:00:00Z',
                  treatment_packages: { name: 'Acne Control Package' },
                },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === 'patient_package_installments') {
        return {
          select: () => ({
            eq: (col: string, val: string) => ({
              order: vi.fn().mockResolvedValue({
                data: [
                  {
                    id: 'inst-1',
                    patient_package_id: 'pkg-2',
                    installment_no: 1,
                    due_date: '2026-11-05',
                    amount: 6000,
                    paid_amount: 6000,
                    status: 'paid',
                  },
                  {
                    id: 'inst-2',
                    patient_package_id: 'pkg-2',
                    installment_no: 2,
                    due_date: '2026-12-20',
                    amount: 27000,
                    paid_amount: 0,
                    status: 'due',
                  },
                ],
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === 'package_installment_plans') {
        return {
          select: () => ({
            in: vi.fn().mockResolvedValue({ data: [], error: null }),
          }),
        };
      }
      return { select: () => ({ eq: () => ({}) }) };
    });

    render(
      <PatientInstallmentsPanel
        patientId="pat-1"
        appointmentId="appointment-current"
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/Installment plan/i)).toBeInTheDocument();
      expect(screen.getByText(/Acne Control Package/i)).toBeInTheDocument();
      expect(screen.getByText(/Down payment/i)).toBeInTheDocument();
      expect(screen.getByText(/Installment 1/i)).toBeInTheDocument();
      expect(screen.getByText(/₹27,000 remaining/i)).toBeInTheDocument();
    });
  });

  it('does not render anything if the target package is completed', async () => {
    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'package_session_usage') {
        return {
          select: () => ({
            eq: () => ({
              neq: () => ({
                limit: () => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { patient_package_id: 'pkg-completed' },
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === 'patient_packages') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: 'pkg-completed',
                  status: 'completed',
                  created_at: '2026-09-01T00:00:00Z',
                  treatment_packages: { name: 'Old Completed Package' },
                },
                error: null,
              }),
            }),
          }),
        };
      }
      return { select: () => ({ eq: () => ({}) }) };
    });

    const { container } = render(
      <PatientInstallmentsPanel
        patientId="pat-1"
        appointmentId="appointment-current"
      />
    );

    await waitFor(() => {
      expect(screen.queryByText(/Installment plan/i)).not.toBeInTheDocument();
      expect(container.firstChild).toBeNull();
    });
  });
});

