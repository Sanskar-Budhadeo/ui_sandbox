import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { ClinicBotInbox } from './ClinicBotInbox';

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(), on: vi.fn(), subscribe: vi.fn(), remove: vi.fn(),
  sound: vi.fn(), info: vi.fn(), error: vi.fn(), notification: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { user: { id: 'staff' } }, loading: false }) }));
vi.mock('@/contexts/WhatsAppVoipContext', () => ({ useWhatsAppVoip: () => ({ callsEnabled: false }) }));
vi.mock('@/lib/invokeWhatsApp', () => ({ invokeWhatsApp: mocks.invoke }));
vi.mock('@/lib/audioNotifications', () => ({ playIncomingMessageSound: mocks.sound, unlockAudio: vi.fn() }));
vi.mock('./StaffWhisperBar', () => ({ StaffWhisperBar: () => null }));
vi.mock('sonner', () => ({ toast: { info: mocks.info, error: mocks.error } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  channel: () => ({ on: mocks.on, subscribe: mocks.subscribe }), removeChannel: mocks.remove,
} }));

const inbound = { id: 'message-b', conversation_id: 'chat-b', created_at: '2026-12-02T11:00:01Z', text_content: 'Please book a visit' };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.on.mockReturnThis();
  mocks.subscribe.mockReturnValue({});
  mocks.invoke.mockResolvedValue({ data: { conversations: [], inbound_messages: [] }, error: null });
  vi.stubGlobal('Notification', Object.assign(mocks.notification, { permission: 'granted' }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('notifies from the clinic signal with no open conversation and does not replay on repeated signals', async () => {
  render(<ClinicBotInbox clinicId="clinic-a" />);
  await waitFor(() => expect(mocks.invoke).toHaveBeenCalledWith('clinic-whatsapp-bot', { body: { action: 'inbox', clinic_id: 'clinic-a' } }));
  expect(mocks.sound).not.toHaveBeenCalled();
  mocks.invoke.mockResolvedValue({ data: { conversations: [], inbound_messages: [inbound] }, error: null });
  mocks.on.mock.calls[1][2]();
  await waitFor(() => expect(mocks.sound).toHaveBeenCalledOnce());
  expect(mocks.info).toHaveBeenCalledWith('WhatsApp message: Please book a visit');
  expect(mocks.notification).toHaveBeenCalledWith('Medikno WhatsApp Message', expect.objectContaining({ body: 'Please book a visit' }));
  const count = mocks.invoke.mock.calls.length;
  mocks.on.mock.calls[1][2]();
  await waitFor(() => expect(mocks.invoke.mock.calls.length).toBeGreaterThan(count));
  expect(mocks.sound).toHaveBeenCalledOnce();
  expect(mocks.info).toHaveBeenCalledOnce();
  expect(mocks.invoke.mock.calls.some(call => call[1].body.action === 'thread')).toBe(false);
});