import { render, waitFor, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WhatsAppVoipProvider } from './WhatsAppVoipContext';

const mocks = vi.hoisted(() => ({
  invoke: vi.fn().mockResolvedValue({ data: { configured: false }, error: null }),
  voip: vi.fn(() => ({ callState: 'idle', callInfo: null, duration: 0, isMuted: false })),
  auth: { session: { access_token: 'user-token' } as { access_token: string } | null, loading: false },
  getSession: vi.fn(),
  refreshSession: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => mocks.auth }));
vi.mock('@/hooks/useClinic', () => ({ useClinic: () => ({ clinic: { id: 'clinic-test' } }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: mocks.invoke }, auth: { getSession: mocks.getSession, refreshSession: mocks.refreshSession } } }));
vi.mock('@/hooks/useGreenApiVoip', () => ({ useGreenApiVoip: mocks.voip }));
vi.mock('@/components/voip', () => ({ IncomingCallToast: () => null, WhatsAppCallModal: () => null }));

describe('WhatsApp clinic call configuration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.session = { access_token: 'user-token' };
    mocks.auth.loading = false;
    mocks.getSession.mockResolvedValue({ data: { session: { access_token: 'user-token', expires_at: Date.now() / 1000 + 3600 } }, error: null });
    mocks.refreshSession.mockResolvedValue({ data: { session: { access_token: 'fresh-token' } }, error: null });
    mocks.invoke.mockReset().mockResolvedValue({ data: { configured: false }, error: null });
  });
  afterEach(cleanup);
  it('supplies the current clinic to the member-checked service', async () => {
    render(<WhatsAppVoipProvider><div /></WhatsAppVoipProvider>);
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledWith(
      'clinic-whatsapp-calls-config?clinic_id=clinic-test',
      expect.objectContaining({ method: 'GET', headers: expect.objectContaining({ Authorization: 'Bearer user-token' }) }),
    ));
    expect(mocks.voip).toHaveBeenLastCalledWith(expect.objectContaining({ clinicId: 'clinic-test', apiToken: null }));
  });
  it('does not request credentials while signed out', async () => {
    mocks.auth.session = null;
    render(<WhatsAppVoipProvider><div /></WhatsAppVoipProvider>);
    expect(mocks.invoke).not.toHaveBeenCalled();
    expect(mocks.getSession).not.toHaveBeenCalled();
  });
  it('waits for restored authentication and reloads when it arrives', async () => {
    mocks.auth.loading = true;
    const view = render(<WhatsAppVoipProvider><div /></WhatsAppVoipProvider>);
    expect(mocks.invoke).not.toHaveBeenCalled();
    mocks.auth.loading = false;
    view.rerender(<WhatsAppVoipProvider><div /></WhatsAppVoipProvider>);
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledTimes(1));
  });
  it('refreshes an expired token before requesting settings', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { access_token: 'expired-token', expires_at: 1 } }, error: null });
    render(<WhatsAppVoipProvider><div /></WhatsAppVoipProvider>);
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer fresh-token' }) })));
    expect(mocks.refreshSession).toHaveBeenCalledTimes(1);
  });
  it('retries a rejected session once with a refreshed user token', async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: { context: { status: 401 } } });
    render(<WhatsAppVoipProvider><div /></WhatsAppVoipProvider>);
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledTimes(2));
    expect(mocks.refreshSession).toHaveBeenCalledTimes(1);
    expect(mocks.invoke).toHaveBeenLastCalledWith(expect.any(String), expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer fresh-token' }) }));
  });
  it('does not retry a clinic permission denial', async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: { context: { status: 403 } } });
    render(<WhatsAppVoipProvider><div /></WhatsAppVoipProvider>);
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledTimes(1));
    expect(mocks.refreshSession).not.toHaveBeenCalled();
  });
});