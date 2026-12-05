import React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

const { fromMock, printHtmlDocumentMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  printHtmlDocumentMock: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: fromMock,
    functions: { invoke: vi.fn() },
  },
}));

vi.mock('@/utils/printHtmlDocument', () => ({
  printHtmlDocument: printHtmlDocumentMock,
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

import { PackageConsentViewerDialog } from '@/components/packages/PackageConsentViewerDialog';

describe('PackageConsentViewerDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders terms_snapshot, contact_number, valid_until, and declaration_snapshot and includes them in print HTML', async () => {
    const consentRecord = {
      id: 'consent-1',
      patient_id: 'patient-1',
      clinic_id: 'clinic-1',
      patient_package_id: 'pp-1',
      status: 'signed',
      patient_name: 'Sanskar Budhadeo',
      contact_number: '+919876543210',
      package_name: 'Acnelan Peel × 6',
      total_sessions: 6,
      valid_until: '2027-06-30',
      terms_snapshot: [
        {
          title: 'Package Validity',
          text: 'The package will remain valid only until the expiry date mentioned above.',
        },
        {
          title: 'No Refund Policy',
          text: 'No full or partial refund will be provided once booked.',
        },
      ],
      declaration_snapshot: 'Custom clinic declaration text for package consent.',
      signed_at: '2026-11-30T05:11:00Z',
    };

    fromMock.mockImplementation((table: string) => {
      if (table === 'patient_package_consents') {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                eq: async () => ({ data: [consentRecord], error: null }),
              }),
            }),
          }),
        };
      }
      if (table === 'clinics') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { clinic_name: 'APEX AESTHETICS' }, error: null }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    render(
      <PackageConsentViewerDialog
        open={true}
        onOpenChange={vi.fn()}
        patientId="patient-1"
        clinicId="clinic-1"
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Sanskar Budhadeo')).toBeInTheDocument();
    });

    expect(screen.getByText('+919876543210')).toBeInTheDocument();
    expect(screen.getByText('30/06/2027')).toBeInTheDocument();
    expect(screen.getByText('1. Package Validity:')).toBeInTheDocument();
    expect(
      screen.getByText('The package will remain valid only until the expiry date mentioned above.')
    ).toBeInTheDocument();
    expect(screen.getByText('2. No Refund Policy:')).toBeInTheDocument();
    expect(screen.getByText('No full or partial refund will be provided once booked.')).toBeInTheDocument();
    expect(screen.getByText('Custom clinic declaration text for package consent.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Print \/ PDF/i }));
    expect(printHtmlDocumentMock).toHaveBeenCalledTimes(1);
    const [html] = printHtmlDocumentMock.mock.calls[0];
    expect(html).toContain('1. Package Validity:');
    expect(html).toContain('The package will remain valid only until the expiry date mentioned above.');
    expect(html).toContain('+919876543210');
    expect(html).toContain('30/06/2027');
    expect(html).toContain('Custom clinic declaration text for package consent.');
  });
});
