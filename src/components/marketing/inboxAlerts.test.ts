import { describe, expect, it } from 'vitest';
import { InboxAlertTracker, type InboxInbound } from './inboxAlerts';

const message = (id: string, conversation_id: string, second: number): InboxInbound => ({
  id, conversation_id, created_at: `2026-12-02T11:00:${String(second).padStart(2, '0')}Z`, text_content: 'Hello',
});

describe('Clinic-wide inbox alerts', () => {
  it('silently establishes the initial history baseline', () => {
    expect(new InboxAlertTracker().consume([message('old', 'a', 1)])).toEqual([]);
  });
  it('alerts for other conversations without needing an open thread', () => {
    const tracker = new InboxAlertTracker();
    tracker.consume([message('old', 'a', 1)]);
    const incoming = message('new', 'b', 2);
    expect(tracker.consume([message('old', 'a', 1), incoming])).toEqual([incoming]);
  });
  it('alerts after an empty baseline and deduplicates polls and realtime refreshes', () => {
    const tracker = new InboxAlertTracker();
    tracker.consume([]);
    const incoming = message('new', 'a', 1);
    expect(tracker.consume([incoming])).toEqual([incoming]);
    expect(tracker.consume([incoming])).toEqual([]);
  });
  it('does not replay messages on stale responses, but recognizes equal-time new IDs', () => {
    const tracker = new InboxAlertTracker();
    tracker.consume([message('old', 'a', 1)]);
    const incoming = message('new', 'a', 2);
    expect(tracker.consume([incoming])).toEqual([incoming]);
    expect(tracker.consume([message('old', 'a', 1)])).toEqual([]);
    const sameTime = message('other', 'b', 2);
    expect(tracker.consume([incoming, sameTime])).toEqual([sameTime]);
  });
});