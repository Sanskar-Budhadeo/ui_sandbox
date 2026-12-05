import { beforeEach, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useDoctorPreferences } from './useDoctorPreferences';

const mock = vi.hoisted(() => ({ getUser: vi.fn(), updateUser: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: mock } }));
beforeEach(() => {
  vi.clearAllMocks();
  mock.getUser.mockResolvedValue({ data: { user: { id: 'doctor-a', user_metadata: { doctor_preferences: { isCompactView: true, autoSaveReports: false, displayOrientation: 'horizontal' } } } }, error: null });
  mock.updateUser.mockResolvedValue({ error: null });
});
const setup = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(() => useDoctorPreferences('doctor-a'), { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
};
it('restores cross-device preferences and saves one change without erasing the others', async () => {
  const { result, unmount } = setup();
  await waitFor(() => expect(result.current.saved).toBe(true));
  expect(result.current.preferences).toEqual({ isCompactView: true, autoSaveReports: false, displayOrientation: 'horizontal' });
  await act(async () => { await result.current.save({ isCompactView: false }); });
  expect(mock.updateUser).toHaveBeenCalledWith({ data: { doctor_preferences: { isCompactView: false, autoSaveReports: false, displayOrientation: 'horizontal' } } });
  unmount();
});
it('keeps the last confirmed preference when saving fails', async () => {
  const { result, unmount } = setup();
  await waitFor(() => expect(result.current.saved).toBe(true));
  mock.updateUser.mockResolvedValue({ error: new Error('Offline') });
  await act(async () => { await expect(result.current.save({ isCompactView: false })).rejects.toThrow('Offline'); });
  expect(result.current.preferences.isCompactView).toBe(true);
  unmount();
});