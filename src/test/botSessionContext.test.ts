import { describe, expect, it } from 'vitest';
import { buildBotSessionContext, canSendBotReply, clinicClock, formatClinicTimestamp, restrictReceptionTools, selectManifestPatient } from '../../supabase/functions/_shared/bot-session-context';

const row = (id: string, created_at: string, text_content = 'Hello') => ({ id, created_at, text_content, direction: 'inbound', sender_type: 'patient' });

describe('UTC and session grounding', () => {
  it('converts 12:30 UTC to 6:00 PM IST, not 12:30 PM', () => {
    expect(formatClinicTimestamp('2026-11-22T12:30:00Z')).toBe('22 Nov 2026, 6:00 PM IST');
  });
  it('uses the next local date across UTC midnight boundaries', () => {
    expect(clinicClock(new Date('2026-11-22T20:00:00Z')).localDate).toBe('2026-11-23');
  });
  it('honors a configured timezone rather than always adding 5:30', () => {
    expect(formatClinicTimestamp('2026-11-22T12:30:00Z', 'America/New_York')).toBe('22 Nov 2026, 7:30 AM America/New_York');
  });
  it('does not invent a timezone for an ambiguous timestamp', () => {
    expect(formatClinicTimestamp('2026-11-22T12:30:00')).toBe('Unconfirmed timestamp');
  });
  it('includes 30 dated active turns rather than silently truncating to 24', () => {
    const rows = Array.from({ length: 30 }, (_, i) => row(String(i), new Date(Date.UTC(2026, 10, 22, 10, i)).toISOString()));
    const context = buildBotSessionContext(rows, { currentMessageId: '29' });
    expect(context.messages).toHaveLength(30);
    expect(context.messages[0].content).toContain('message 0');
  });
  it('keeps the current message last when multiple rows share a timestamp', () => {
    const context = buildBotSessionContext([row('a', '2026-11-22T08:00:00Z', 'Current'), row('b', '2026-11-22T08:00:00Z', 'Later')], { currentMessageId: 'a' });
    expect(context.messages).toHaveLength(1);
    expect(context.latestText).toBe('Current');
  });
  it('rolls after four hours inactivity while retaining previous dated excerpts', () => {
    const context = buildBotSessionContext([row('a', '2026-11-22T08:00:00Z', 'Medicine pickup'), row('b', '2026-11-22T12:00:00Z')], { currentMessageId: 'b' });
    expect(context.messages).toHaveLength(2);
    expect(context.messages[0].content).toContain('2026-11-22T08:00:00Z');
    expect(context.messages[0].content).toContain('Medicine pickup');
  });
  it('does not reset an unfinished conversation simply because the local date changed', () => {
    const context = buildBotSessionContext([row('a', '2026-11-22T18:20:00Z'), row('b', '2026-11-22T18:40:00Z')], { currentMessageId: 'b' });
    expect(context.messages[0].content).toContain('message a');
    expect(context.messages[0].content).not.toContain('ARCHIVED HISTORY');
  });
  it('retains the latest request in full even when historical context is budgeted', () => {
    const text = 'Current request '.repeat(100);
    const context = buildBotSessionContext([row('a', '2026-11-22T08:00:00Z'), row('b', '2026-11-22T08:01:00Z', text)], { currentMessageId: 'b', currentBudget: 100 });
    expect(context.messages).toHaveLength(1);
    expect(context.messages[0].content).toContain(text);
  });
  it('includes a coalesced burst exactly once without deleting original rows', () => {
    const rows = [row('a', '2026-11-22T08:00:00Z', 'Hi'), { ...row('b', '2026-11-22T08:00:01Z', 'Coming'), status: 'coalesced' }];
    const context = buildBotSessionContext(rows, { currentMessageId: 'a', currentText: 'Hi\nComing' });
    expect(context.messages).toHaveLength(1);
    expect(context.latestText).toBe('Hi\nComing');
    expect(rows[0].text_content).toBe('Hi');
  });
});

describe('pickup, arrival and shared-phone safeguards', () => {
  it('withholds a generated reply when staff took ownership', () => {
    expect(canSendBotReply({ status: 'human', pending_action: { reason: 'Staff takeover' } }, 'message-a', false)).toBe(false);
  });
  it('withholds a stale reply when a newer inbound message arrived', () => {
    expect(canSendBotReply({ status: 'bot' }, 'message-a', true)).toBe(false);
  });
  it('allows the current action’s own escalation acknowledgment', () => {
    expect(canSendBotReply({ status: 'human', pending_action: { message_id: 'message-a' } }, 'message-a', false)).toBe(true);
    expect(canSendBotReply({ status: 'human', pending_action: { message_id: 'message-b' } }, 'message-a', false)).toBe(false);
  });
  const tools = { book_appointment: true, reschedule_appointment: true, cancel_appointment: true,
    reschedule_or_cancel_appointment: true, get_available_appointment_slots: true, check_appointment_status: true, escalate_to_human_staff: true };
  it('does not expose booking actions for medicine collection', () => {
    expect(Object.keys(restrictReceptionTools(tools, 'I am coming to take my medicines')))
      .toEqual(['check_appointment_status', 'escalate_to_human_staff']);
  });
  it('does not expose booking actions for “on my way”', () => {
    expect(restrictReceptionTools(tools, 'Im on my way').book_appointment).toBeUndefined();
  });
  it('keeps booking available for an explicit appointment request', () => {
    expect(restrictReceptionTools(tools, 'I need to book an appointment').book_appointment).toBe(true);
  });
  it('does not pick the first family member from a shared phone', () => {
    expect(selectManifestPatient([{ patient_id: 'a' }, { patient_id: 'b' }])).toBeNull();
  });
  it('uses the explicitly selected clinic patient, not the first phone match', () => {
    expect(selectManifestPatient([{ patient_id: 'a' }, { patient_id: 'b' }], 'b')).toEqual({ patient_id: 'b' });
  });
  it('rejects a selected identity absent from the clinic matches', () => {
    expect(selectManifestPatient([{ patient_id: 'a' }], 'another-clinic-patient')).toBeNull();
  });
});