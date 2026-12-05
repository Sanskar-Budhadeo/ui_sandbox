import { beforeEach, describe, expect, it, vi } from 'vitest';
import { invokeWhatsApp } from './invokeWhatsApp';
const mocks = vi.hoisted(() => ({ getSession: vi.fn(), refreshSession: vi.fn(), invoke: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: mocks, functions: { invoke: mocks.invoke } } }));
describe('WhatsApp authenticated requests', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getSession.mockResolvedValue({ data: { session: { access_token: 'current', expires_at: Date.now()/1000+3600 } }, error: null });
    mocks.refreshSession.mockResolvedValue({ data: { session: { access_token: 'fresh' } }, error: null });
    mocks.invoke.mockResolvedValue({ data: {}, error: null });
  });
  it('never calls a protected service while signed out', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
    await expect(invokeWhatsApp('clinic-whatsapp-bot')).rejects.toThrow('sign in');
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it('sends the current user token and preserves the clinic request', async () => {
    await invokeWhatsApp('clinic-whatsapp-bot', { body: { clinic_id: 'clinic-a', action: 'account' } });
    expect(mocks.invoke).toHaveBeenCalledWith('clinic-whatsapp-bot', { body: { clinic_id: 'clinic-a', action: 'account' }, headers: { Authorization: 'Bearer current' } });
  });
  it('refreshes a 401 once', async () => {
    mocks.invoke.mockResolvedValue({ error: { context: { status: 401 } }, data: null });
    await invokeWhatsApp('clinic-whatsapp-bot');
    expect(mocks.invoke).toHaveBeenCalledTimes(2);
    expect(mocks.refreshSession).toHaveBeenCalledTimes(1);
  });
  it('never retries uncertain delivery or permission refusals', async () => {
    for (const status of [403, 409, 500, 502]) {
      mocks.invoke.mockClear().mockResolvedValue({ error: { context: { status } }, data: null });
      await invokeWhatsApp('green-api-partner-manager', { body: { action: 'send_test_message' } });
      expect(mocks.invoke).toHaveBeenCalledTimes(1);
    }
    expect(mocks.refreshSession).not.toHaveBeenCalled();
  });
  it('does not refresh twice when an expired token remains rejected', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { access_token: 'expired', expires_at: 1 } }, error: null });
    mocks.invoke.mockResolvedValue({ error: { context: { status: 401 } }, data: null });
    await invokeWhatsApp('clinic-whatsapp-bot');
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
    expect(mocks.refreshSession).toHaveBeenCalledTimes(1);
  });
  it('unpacks descriptive error messages from non-2xx edge function responses', async () => {
    const errorObj = { message: 'Edge Function returned a non-2xx status code', context: { status: 400, text: vi.fn().mockResolvedValue(JSON.stringify({ error: 'Specific reason' })) } };
    mocks.invoke.mockResolvedValue({ error: errorObj, data: null });
    const res = await invokeWhatsApp('green-api-partner-manager', { body: { action: 'delete_instance' } });
    expect(res.error?.message).toBe('Specific reason');
  });
});