import { describe, it, expect } from 'vitest';
import { chooseNamed, parseNaturalTime, parseRequestedTime, inboxDisposition } from '../../supabase/functions/whatsapp-bot-webhook/choices';

describe('WhatsApp Receptionist Bot Choices & Natural Time Parsing', () => {
  it('parses natural times accurately', () => {
    expect(parseNaturalTime('Tomorrow 11 am')).toEqual({
      hour: 11,
      minute: 0,
      totalMinutes: 660,
      timeDisplay: '11:00 AM IST',
      time24: '11:00:00',
      period: 'morning',
      raw: 'tomorrow 11 am',
    });

    expect(parseNaturalTime('at 4:30 pm')).toEqual({
      hour: 16,
      minute: 30,
      totalMinutes: 990,
      timeDisplay: '4:30 PM IST',
      time24: '16:30:00',
      period: 'afternoon',
      raw: 'at 4:30 pm',
    });

    expect(parseNaturalTime('evening slot please')).toEqual({
      hour: 18,
      minute: 0,
      totalMinutes: 1080,
      timeDisplay: '6:00 PM IST',
      time24: '18:00:00',
      period: 'evening',
      raw: 'evening slot please',
    });

    expect(parseRequestedTime('1pm')).toEqual({
      hour: 13,
      minute: 0,
      totalMinutes: 780,
      timeDisplay: '1:00 PM IST',
    });
  });

  it('handles numeric choices and ambiguous doctor/treatment names', () => {
    const branches = [
      { id: 'b1', name: 'Baner Premium' },
      { id: 'b2', name: 'Hadapsar Medical' },
      { id: 'b3', name: 'Kothrud Express' },
    ];

    expect(chooseNamed(branches, null, '1')).toEqual({ id: 'b1', name: 'Baner Premium' });
    expect(chooseNamed(branches, null, '2')).toEqual({ id: 'b2', name: 'Hadapsar Medical' });
    expect(chooseNamed(branches, null, '#3')).toEqual({ id: 'b3', name: 'Kothrud Express' });

    // Ambiguous doctor match returns null so bot asks for clarification
    const doctors = [
      { id: 'd1', name: 'Dr. Mike Ross' },
      { id: 'd2', name: 'Dr. Mike Blaze' },
    ];
    expect(chooseNamed(doctors, null, 'Mike')).toBeNull();
    expect(chooseNamed(doctors, null, 'Blaze')).toEqual({ id: 'd2', name: 'Dr. Mike Blaze' });
  });

  it('reactivates conversation when patient types greetings or booking intents in human mode', () => {
    expect(inboxDisposition(null, 'human', 'hi')).toEqual({
      conversation: 'bot',
      message: 'queued',
      runBot: true,
      reactivate: true,
    });

    expect(inboxDisposition(null, 'human', 'Hii')).toEqual({
      conversation: 'bot',
      message: 'queued',
      runBot: true,
      reactivate: true,
    });

    expect(inboxDisposition(null, 'human', 'book appointment')).toEqual({
      conversation: 'bot',
      message: 'queued',
      runBot: true,
      reactivate: true,
    });

    expect(inboxDisposition(null, 'human', '1')).toEqual({
      conversation: 'bot',
      message: 'queued',
      runBot: true,
      reactivate: true,
    });

    // Automatically recovers and reactivates if previously marked human due to bot failure
    expect(inboxDisposition(null, 'human', 'any message here', 'Bot processing failed or outcome uncertain')).toEqual({
      conversation: 'bot',
      message: 'queued',
      runBot: true,
      reactivate: true,
    });

    expect(inboxDisposition(null, 'human', 'thank you for your call')).toEqual({
      conversation: 'human',
      message: 'blocked',
      runBot: false,
      reactivate: false,
    });
  });
});
