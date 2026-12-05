import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StaffWhisperBar } from './StaffWhisperBar';
const invoke = vi.hoisted(() => vi.fn());
vi.mock('@/lib/invokeWhatsApp', () => ({ invokeWhatsApp: invoke }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => {
  const q: any = { select: () => q, eq: () => q, gte: () => q, lt: () => q, not: () => q, order: () => q, limit: () => q,
    maybeSingle: async () => ({ data: null, error: null }), then: (resolve: any) => Promise.resolve({ data: [], error: null }).then(resolve) };
  return q;
} } }));
describe('staff-approved suggestions', () => {
  beforeEach(() => { invoke.mockReset(); });
  it('generating a suggestion never sends it until staff approves its saved draft identity', async () => {
    invoke.mockResolvedValue({ data: { draft_id: 'draft-one', text: 'A reviewed reply', source_message_id: 'message-one' }, error: null });
    const approve = vi.fn().mockResolvedValue(true);
    render(<MemoryRouter><StaffWhisperBar clinicId="clinic" conversationId="conversation" latestMessageId="message-one" latestIsInbound onInsert={vi.fn()} onApprove={approve} /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Draft reply' }));
    await screen.findByRole('button', { name: 'Approve & send' });
    expect(approve).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Approve & send' }));
    await waitFor(() => expect(approve).toHaveBeenCalledExactlyOnceWith('draft-one'));
  });
  it('does not offer approval for a draft completed after a newer patient message', async () => {
    let finish: ((v: any) => void) | undefined;
    invoke.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    const props = { clinicId: 'clinic', conversationId: 'conversation', latestIsInbound: true, onInsert: vi.fn(), onApprove: vi.fn() };
    const view = render(<MemoryRouter><StaffWhisperBar {...props} latestMessageId="old" /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Draft reply' }));
    view.rerender(<MemoryRouter><StaffWhisperBar {...props} latestMessageId="new" /></MemoryRouter>);
    finish?.({ data: { draft_id: 'stale', text: 'Old response', source_message_id: 'old' }, error: null });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Draft reply' })).not.toBeDisabled());
    expect(screen.queryByRole('button', { name: 'Approve & send' })).toBeNull();
  });
});