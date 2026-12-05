import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { track, useLoginEventTracker } from './useLoginEventTracker';

const mocks = vi.hoisted(() => ({ getSession: vi.fn(), refreshSession: vi.fn(), invoke: vi.fn(), onAuthStateChange: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: mocks, functions: { invoke: mocks.invoke } } }));

describe('best-effort login tracking', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getSession.mockResolvedValue({ data: { session: { access_token: 'current', expires_at: Date.now() / 1000 + 3600 } }, error: null });
    mocks.refreshSession.mockResolvedValue({ data: { session: { access_token: 'fresh' } }, error: null });
    mocks.invoke.mockResolvedValue({ data: { ok: true }, error: null });
    mocks.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
  });
  afterEach(() => vi.useRealTimers());

  it('explicitly sends the session token', async () => {
    await track('session_active');
    expect(mocks.invoke).toHaveBeenCalledWith('track-login-event', { body: { event_type: 'session_active' }, headers: { Authorization: 'Bearer current' } });
  });

  it('never calls tracking while signed out', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
    await track('sign_out');
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it('retries an authentication refusal once with the refreshed token', async () => {
    mocks.invoke.mockResolvedValue({ error: { context: { status: 401 } } });
    await track('sign_in');
    expect(mocks.refreshSession).toHaveBeenCalledTimes(1);
    expect(mocks.invoke).toHaveBeenCalledTimes(2);
    expect(mocks.invoke).toHaveBeenLastCalledWith('track-login-event', { body: { event_type: 'sign_in' }, headers: { Authorization: 'Bearer fresh' } });
  });

  it('refreshes an expired session before sending and never refreshes twice', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { access_token: 'expired', expires_at: 1 } }, error: null });
    mocks.invoke.mockResolvedValue({ error: { context: { status: 401 } } });
    await track('session_active');
    expect(mocks.refreshSession).toHaveBeenCalledTimes(1);
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
    expect(mocks.invoke).toHaveBeenCalledWith('track-login-event', { body: { event_type: 'session_active' }, headers: { Authorization: 'Bearer fresh' } });
  });

  it('skips a failed refresh without making an unauthorized request', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { access_token: 'expired', expires_at: 1 } }, error: null });
    mocks.refreshSession.mockResolvedValue({ data: { session: null }, error: new Error('refresh refused') });
    await expect(track('session_active')).resolves.toBeUndefined();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it('never retries a potentially completed write', async () => {
    mocks.invoke.mockResolvedValue({ error: { context: { status: 500 } } });
    await track('sign_in');
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
    expect(mocks.refreshSession).not.toHaveBeenCalled();
  });

  it('contains network failures without rejecting the login flow', async () => {
    mocks.invoke.mockRejectedValue(new Error('Failed to fetch'));
    await expect(track('sign_in')).resolves.toBeUndefined();
  });

  it('stops restored-session pings when the tracker unmounts', async () => {
    vi.useFakeTimers();
    const { unmount } = renderHook(() => useLoginEventTracker());
    await act(async () => { await Promise.resolve(); });
    unmount();
    await act(async () => { await vi.advanceTimersByTimeAsync(5 * 60_000); });
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it('does not send a queued sign-in after unmount', async () => {
    vi.useFakeTimers();
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
    const { unmount } = renderHook(() => useLoginEventTracker());
    const onAuth = mocks.onAuthStateChange.mock.calls[0][0];
    const token = `header.${btoa(JSON.stringify({ session_id: 'session-a' }))}.signature`;
    act(() => onAuth('SIGNED_IN', { user: { id: 'user-a' }, access_token: token }));
    unmount();
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it('never sends tracking after sign-out removes the session', async () => {
    vi.useFakeTimers();
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
    const { unmount } = renderHook(() => useLoginEventTracker());
    act(() => mocks.onAuthStateChange.mock.calls[0][0]('SIGNED_OUT', null));
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(mocks.invoke).not.toHaveBeenCalled();
    unmount();
  });
});