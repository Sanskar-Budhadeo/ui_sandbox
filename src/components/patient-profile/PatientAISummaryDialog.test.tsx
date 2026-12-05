import React from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@/shared/hooks/useClinicAdminAuth', () => ({ useClinicAdminAuth: () => ({ clinicId: 'clinic-a', loading: false }) }));
vi.mock('@/components/visit-workflow/BeforeAfterPanel', () => ({ BeforeAfterPanel: () => null }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  functions: { invoke: state.invoke },
  from: () => {
    const query: any = { select: () => query, eq: () => query, order: () => query, limit: () => query, abortSignal: () => query,
      maybeSingle: async () => ({ data: null, error: null }) };
    return query;
  },
} }));
import { PatientAISummaryDialog } from './PatientAISummaryDialog';

afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks(); });

describe('AI patient summary recovery', () => {
  it('stops a stalled request after 90 seconds and enables retry', async () => {
    vi.useFakeTimers();
    state.invoke.mockImplementation((_name, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
    }));
    await act(async () => { render(<PatientAISummaryDialog open onOpenChange={() => {}} patientId="patient-a" patientProfile={{ full_name: 'Patient A' }} />); });
    expect(state.invoke).toHaveBeenCalledWith('ai-patient-summary', expect.objectContaining({ body: expect.objectContaining({ clinicId: 'clinic-a', patientId: 'patient-a' }) }));
    await act(async () => { await vi.advanceTimersByTimeAsync(90000); });
    expect(screen.getByText('AI Summary timed out. Please try again.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generate' })).toBeEnabled();
  });
  it('does not mark an empty service response as a saved summary', async () => {
    state.invoke.mockResolvedValue({ data: {}, error: null });
    await act(async () => { render(<PatientAISummaryDialog open onOpenChange={() => {}} patientId="patient-a" patientProfile={{ full_name: 'Patient A' }} />); });
    expect(screen.getByText('No summary was returned. Please try again.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generate' })).toBeEnabled();
  });
});