import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
vi.mock('@/lib/patients/fetchClinicPatientId', () => ({ fetchClinicPatientId: async () => '2611517' }));
vi.mock('@/components/visit-workflow/StartVisitDrawer', () => ({ default: () => null }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => {
  const q = { select: () => q, eq: () => q, in: () => q, order: () => q, limit: () => q, maybeSingle: async () => ({ data: null }) }; return q;
} } }));
import { PatientIdentityCard } from '@/components/patient-profile/PatientIdentityCard';
afterEach(cleanup);

describe('KAN-213 clinic UHID copy', () => {
  it('copies the clinic ID 2611517 rather than the profile UUID', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    render(<QueryClientProvider client={new QueryClient()}><PatientIdentityCard patientId="uuid-123456789" profile={{ full_name: 'Harshvardhan Kamble' }} /></QueryClientProvider>);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Copy UHID' })).toBeDefined());
    await waitFor(() => expect(screen.getByText(/2611517/)).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: 'Copy UHID' }));
    expect(writeText).toHaveBeenCalledWith('2611517');
  });
});