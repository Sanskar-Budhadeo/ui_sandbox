import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { invoke, upload, from, rpc } = vi.hoisted(() => ({ invoke: vi.fn(), upload: vi.fn(), from: vi.fn(), rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from, rpc, functions: { invoke }, storage: { from: () => ({ upload }) } } }));
vi.mock('@/lib/clinicDoctors', () => ({ loadClinicDoctors: async () => [{ user_id: 'doctor-a', full_name: 'Doctor A' }] }));
vi.mock('@/components/patient-profile/HistoricalImportReviewDialog', () => ({ HistoricalImportReviewDialog: () => null }));
import { HistoricalPdfBatchUpload } from '@/clinic-admin/components/HistoricalPdfBatchUpload';

afterEach(() => { cleanup(); vi.resetAllMocks(); });
describe('historical PDF batch re-entry', () => {
  it('reopens persisted batch and doctor, and registers another PDF into the same batch', async () => {
    from.mockImplementation((table: string) => {
      const result = table === 'historical_pdf_batches'
        ? { data: [{ id: 'batch-a', doctor_id: 'doctor-a', status: 'uploading', created_at: '2026-11-04T00:00:00Z' }], error: null }
        : { data: [{ id: 'file-old', file_name: 'CP1.pdf', patient_id: null, job_id: null, status: 'uploaded', error_message: null, historical_import_jobs: null }], count: 1, error: null };
      const chain: Record<string, unknown> = {};
      for (const name of ['select', 'eq', 'order', 'range', 'limit']) chain[name] = () => chain;
      chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve);
      return chain;
    });
    upload.mockResolvedValue({ error: null });
    invoke.mockResolvedValue({ data: { success: true }, error: null });
    const mount = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><HistoricalPdfBatchUpload clinicId="clinic-a" /></QueryClientProvider>);
    const first = mount();
    await screen.findByText('CP1.pdf');
    first.unmount();
    mount();
    await screen.findByText('CP1.pdf');
    fireEvent.change(screen.getByLabelText('PDF files or ZIP'), { target: { files: [new File(['pdf'], 'CP2.pdf', { type: 'application/pdf' })] } });
    const submit = await screen.findByRole('button', { name: 'Upload PDFs (1)' });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await waitFor(() => expect(invoke).toHaveBeenCalled());
    expect(invoke.mock.calls[0]?.[1].body).toMatchObject({ action: 'register', clinic_id: 'clinic-a', batch_id: 'batch-a' });
    expect(invoke.mock.calls.some(([, options]) => options.body.action === 'create')).toBe(false);
    expect(upload.mock.calls[0]?.[0]).toMatch(/^clinic-a\/bulk-history\/batch-a\/.+\.pdf$/);
    await waitFor(() => expect(screen.getByRole('button', { name: 'New batch' })).toBeEnabled());
  });

  it('renders approve all ready button when items are ready for review and triggers batch approval', async () => {
    from.mockImplementation((table: string) => {
      const result = table === 'historical_pdf_batches'
        ? { data: [{ id: 'batch-a', doctor_id: 'doctor-a', status: 'ready', created_at: '2026-11-04T00:00:00Z' }], error: null }
        : { data: [{ id: 'file-1', file_name: 'CP1.pdf', patient_id: 'p1', job_id: 'j1', status: 'ready_for_review', error_message: null, historical_import_jobs: { status: 'ready_for_review', error_message: null } }], count: 1, error: null };
      const chain: Record<string, unknown> = {};
      for (const name of ['select', 'eq', 'order', 'range', 'limit']) chain[name] = () => chain;
      chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve);
      return chain;
    });
    rpc.mockResolvedValue({ data: { approved: 1, skipped_duplicates: 0 }, error: null });

    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><HistoricalPdfBatchUpload clinicId="clinic-a" /></QueryClientProvider>);
    const approveBtn = await screen.findByRole('button', { name: /Approve all ready/i });
    expect(approveBtn).toBeInTheDocument();
    fireEvent.click(approveBtn);
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('batch_approve_historical_pdf_batch', { p_batch_id: 'batch-a', p_override_duplicates: false }));
  });
});