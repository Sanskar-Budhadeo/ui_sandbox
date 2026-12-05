import { fireEvent, render, screen, waitFor, cleanup, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DayRow } from '@/clinic-admin/pages/BusinessHoursSettings';
import { useBranchBusinessHours } from '@/hooks/useBranchBusinessHours';

const db = vi.hoisted(() => ({ closed: true, calls: [] as Array<[string, unknown]> }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => {
  const query = {
    select: () => query,
    eq: (key: string, value: unknown) => { db.calls.push([key, value]); return query; },
    then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: [{
      open_time: '09:00:00', close_time: '18:00:00', is_closed: db.closed, weekday: 2,
    }], error: null }).then(resolve),
  };
  return query;
} } }));
vi.mock('@/clinic-admin/hooks/useClinicAdminAuth', () => ({ useClinicAdminAuth: () => ({ clinicId: 'clinic-a' }) }));
vi.mock('@/components/bulk-upload', () => ({ MasterBulkImportButton: () => null }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

afterEach(() => { cleanup(); db.closed = true; db.calls = []; });
const initial = { open_time: '09:00', close_time: '18:00', is_closed: true };
function row(onSave: (value: unknown) => Promise<unknown>, props = {}) {
  return render(<table><tbody><DayRow name="Tuesday" weekday={2} mode="continuous"
    initial={initial} saving={false} onSave={onSave} {...props} /></tbody></table>);
}

describe('opening-day saving', () => {
  it('saves Tuesday open immediately without pressing Save', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    row(save);
    fireEvent.click(screen.getByRole('switch', { name: 'Tuesday open' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ weekday: 2, is_closed: false, open_time: '09:00', close_time: '18:00' })));
  });
  it('saves Tuesday closed immediately', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    row(save, { initial: { ...initial, is_closed: false } });
    fireEvent.click(screen.getByRole('switch', { name: 'Tuesday open' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ weekday: 2, is_closed: true })));
  });
  it('restores closed state if saving fails', async () => {
    row(vi.fn().mockRejectedValue(new Error('Permission denied')));
    fireEvent.click(screen.getByRole('switch', { name: 'Tuesday open' }));
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Tuesday open' })).not.toBeChecked());
  });
  it('does not open a day with invalid hours', () => {
    const save = vi.fn().mockResolvedValue(undefined);
    row(save, { initial: { ...initial, open_time: '18:00', close_time: '09:00' } });
    fireEvent.click(screen.getByRole('switch', { name: 'Tuesday open' }));
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByRole('switch', { name: 'Tuesday open' })).not.toBeChecked();
  });
  it('saves edited timings together with the open state', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    row(save, { initial: { ...initial, is_closed: false } });
    fireEvent.change(screen.getByLabelText('Tuesday opening time'), { target: { value: '11:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ weekday: 2, open_time: '11:00', is_closed: false })));
  });
});

describe('booking-hours freshness', () => {
  it('reopening booking replaces cached Tuesday closure with saved hours', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const first = renderHook(() => useBranchBusinessHours('branch-a', new Date(2026, 10, 24)), { wrapper });
    await waitFor(() => expect(first.result.current.isClosed).toBe(true));
    first.unmount();
    db.closed = false;
    const reopened = renderHook(() => useBranchBusinessHours('branch-a', new Date(2026, 10, 24)), { wrapper });
    await waitFor(() => expect(reopened.result.current.isClosed).toBe(false));
    expect(reopened.result.current.openMinutes).toBe(540);
    expect(reopened.result.current.closeMinutes).toBe(1080);
    expect(db.calls).toContainEqual(['branch_id', 'branch-a']);
    expect(db.calls).toContainEqual(['weekday', 2]);
    const options = client.getQueryCache().find({ queryKey: ['branch-business-hours', 'branch-a', 2] })?.options;
    expect(options).toMatchObject({ staleTime: 0, refetchOnWindowFocus: 'always', refetchInterval: 30000 });
    reopened.unmount();
    client.clear();
  });
});