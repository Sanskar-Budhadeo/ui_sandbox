import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, renderHook, screen, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useLiveWhatsAppInquiries } from './useLiveWhatsAppInquiries';
import { LiveWhatsAppInquiries } from './LiveWhatsAppInquiries';

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(), on: vi.fn(), subscribe: vi.fn(), remove: vi.fn(), inbox: vi.fn(),
  session: { user: { id: 'staff-user' } } as { user: { id: string } } | null,
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: mocks.session }) }));
vi.mock('@/lib/invokeWhatsApp', () => ({ invokeWhatsApp: mocks.invoke }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  channel: () => ({ on: mocks.on, subscribe: mocks.subscribe }), removeChannel: mocks.remove,
} }));
vi.mock('@/components/marketing/ClinicBotInbox', () => ({ ClinicBotInbox: (props: unknown) => { mocks.inbox(props); return null; } }));

const clinicId = 'clinic-a';
const inquiry = { id: 'conversation-a', phone: '919999999999', status: 'bot', patient_name: 'Patient', last_message: 'Book facial today', last_inbound_at: '2026-11-29T12:00:00Z', treatment_key: null, stage: null, inquiry: null };
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return { client, wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> };
}
beforeEach(() => {
  cleanup(); vi.clearAllMocks();
  mocks.session = { user: { id: 'staff-user' } };
  mocks.on.mockReturnThis(); mocks.subscribe.mockReturnValue({});
  mocks.invoke.mockResolvedValue({ data: { inquiries: [inquiry], total: 1 }, error: null });
});

describe('Live WhatsApp inquiry scope and takeover', () => {
  it('loads the requested clinic and page and subscribes only to scoped insert/update signals', async () => {
    const { wrapper } = setup();
    const { result, unmount } = renderHook(() => useLiveWhatsAppInquiries(clinicId, 2), { wrapper });
    await waitFor(() => expect(result.current.data?.total).toBe(1));
    expect(mocks.invoke).toHaveBeenCalledWith('clinic-whatsapp-bot', { body: { action: 'inquiries', clinic_id: 'clinic-a', page: 2 } });
    expect(mocks.on.mock.calls.map(call => call[1])).toEqual([
      { event: 'INSERT', schema: 'public', table: 'clinic_bot_inquiry_signals', filter: 'clinic_id=eq.clinic-a' },
      { event: 'UPDATE', schema: 'public', table: 'clinic_bot_inquiry_signals', filter: 'clinic_id=eq.clinic-a' },
    ]);
    unmount(); expect(mocks.remove).toHaveBeenCalledOnce();
  });
  it('does not read or subscribe without a signed-in session', () => {
    mocks.session = null;
    const { wrapper } = setup();
    renderHook(() => useLiveWhatsAppInquiries(clinicId, 0), { wrapper });
    expect(mocks.invoke).not.toHaveBeenCalled(); expect(mocks.on).not.toHaveBeenCalled();
  });
  it('a live signal refetches the clinic inquiry list', async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => useLiveWhatsAppInquiries(clinicId, 0), { wrapper });
    await waitFor(() => expect(result.current.data?.total).toBe(1));
    mocks.invoke.mockResolvedValue({ data: { inquiries: [inquiry], total: 2 }, error: null });
    mocks.on.mock.calls[1][2]();
    await waitFor(() => expect(result.current.data?.total).toBe(2));
  });
  it('takes over only the selected clinic conversation and opens it without sending a reply', async () => {
    const { wrapper } = setup();
    render(<LiveWhatsAppInquiries clinicId={clinicId} />, { wrapper });
    fireEvent.click(screen.getByTitle('Live WhatsApp inquiries'));
    fireEvent.click(await screen.findByRole('button', { name: 'Take over' }));
    await waitFor(() => expect(mocks.inbox).toHaveBeenCalled());
    expect(mocks.invoke).toHaveBeenCalledWith('clinic-whatsapp-bot', { body: { action: 'takeover', clinic_id: 'clinic-a', conversation_id: 'conversation-a' } });
    expect(mocks.inbox.mock.calls[0][0]).toMatchObject({ clinicId: 'clinic-a', initialConversationId: 'conversation-a' });
    expect(mocks.invoke.mock.calls.some(call => call[1].body.action === 'reply')).toBe(false);
  });
  it('a rejected takeover never opens the chat or sends a message', async () => {
    const { wrapper } = setup();
    render(<LiveWhatsAppInquiries clinicId={clinicId} />, { wrapper });
    fireEvent.click(screen.getByTitle('Live WhatsApp inquiries'));
    const button = await screen.findByRole('button', { name: 'Take over' });
    mocks.invoke.mockResolvedValueOnce({ data: null, error: new Error('No access') });
    fireEvent.click(button);
    await waitFor(() => expect(button).not.toBeDisabled());
    expect(mocks.inbox).not.toHaveBeenCalled();
    expect(mocks.invoke.mock.calls.some(call => call[1].body.action === 'reply')).toBe(false);
  });
});