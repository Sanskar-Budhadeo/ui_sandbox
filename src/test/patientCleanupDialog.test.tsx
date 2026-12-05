import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
const { rpc, invoke } = vi.hoisted(() => ({ rpc: vi.fn(), invoke: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, functions: { invoke } } }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
import { BulkConflictCleanupDialog } from '@/clinic-admin/components/import/BulkConflictCleanupDialog';
afterEach(() => { cleanup(); vi.resetAllMocks(); });
describe('secured cleanup wizard', () => {
  it('releases only archived IDs and refreshes the clinic before allowing continuation', async () => {
    rpc.mockResolvedValue({ data: { job: { id: 'current', status: 'running', total: 1 }, items: [] }, error: null });
    const archived = vi.fn(); const complete = vi.fn().mockResolvedValue(undefined); const close = vi.fn();
    render(<BulkConflictCleanupDialog open onOpenChange={close} clinicId="clinic" conflicts={[{ rowIndex: 2, id: '123', incomingName: 'Correct Patient', existingName: 'Wrong Patient', existingPatientId: 'patient' }]} onArchived={archived} onComplete={complete} />);
    await screen.findByText('Archiving patients… Please wait');
    rpc.mockResolvedValue({ data: { job: { id: 'current', status: 'completed', total: 1 }, items: [{ subject_id: 'patient', freed_id: '123', status: 'archived', error: null }] }, error: null });
    const next = await screen.findByRole('button', { name: /Next — continue import/ }, { timeout: 5000 });
    await waitFor(() => expect(next).toBeEnabled());
    expect(archived).toHaveBeenCalledWith([2]); expect(complete).toHaveBeenCalledOnce();
    fireEvent.click(next); expect(close).toHaveBeenCalledWith(false);
  });
  it('ignores previous completion and requires selection and verification before starting once', async () => {
    rpc.mockResolvedValue({ data: { job: { id: 'old', status: 'completed', total: 13 }, items: [] }, error: null });
    invoke.mockResolvedValue({ data: { ok: true, session_id: 'verified', session_expires_at: new Date(Date.now() + 900000).toISOString() }, error: null });
    const close = vi.fn();
    render(<BulkConflictCleanupDialog open onOpenChange={close} clinicId="clinic" conflicts={[{ rowIndex: 2, id: '123', incomingName: 'Correct Patient', existingName: 'Wrong Patient', existingPatientId: 'patient' }]} onArchived={vi.fn()} />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled());
    fireEvent.click(screen.getByRole('checkbox', { name: /Select all/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.change(screen.getByLabelText('Login password'), { target: { value: 'test-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify password' }));
    const confirm = await screen.findByRole('button', { name: 'Confirm and start cleanup' });
    rpc.mockImplementation(() => new Promise(() => {}));
    fireEvent.click(confirm);
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(close).not.toHaveBeenCalled();
    expect(rpc.mock.calls.filter(([name]) => name === 'start_patient_cleanup')).toHaveLength(1);
  });
});