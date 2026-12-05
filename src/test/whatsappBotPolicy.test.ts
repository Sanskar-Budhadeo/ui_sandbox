import { describe, it, expect } from 'vitest';
import { botAccess, BOT_CREDIT_COSTS, normalizeBotPhone, resolveBotIdentity, urgentBotMessage } from '../../supabase/functions/whatsapp-bot-webhook/policy';
describe('clinic WhatsApp bot safeguards', () => {
  it('requires Super Admin enablement and clinic opt-in', () => {
    expect(botAccess({ enabled: false, bot_enabled: true, credits: 500 })).toBe('Bot is disabled');
    expect(botAccess({ enabled: true, bot_enabled: false, credits: 500 })).toBe('Bot is disabled');
    expect(botAccess({ enabled: true, bot_enabled: true, credits: 1 })).toBeNull();
  });
  it('blocks exhausted and paused bot accounts', () => {
    expect(botAccess({ enabled: true, bot_enabled: true, credits: 0 })).toBe('Out of bot credits');
    expect(botAccess({ enabled: true, bot_enabled: true, credits: 500, paused_reason: 'Access denied' })).toBe('Access denied');
  });
  it('meters chat, voice, targeted photo and reminder separately', () => {
    expect(BOT_CREDIT_COSTS).toEqual({ chat: 1, voice: 3, targeted_photo: 10, reminder: 1 });
  });
  it('requires an explicit unique identity for a shared phone', () => {
    const family = [{ patient_id: '1', full_name: 'Pooja Sharma' }, { patient_id: '2', full_name: 'Rahul Sharma' }];
    expect(resolveBotIdentity(family, 'hello')).toBeNull();
    expect(resolveBotIdentity(family, 'Rahul Sharma')?.patient_id).toBe('2');
    expect(resolveBotIdentity([...family, family[1]], 'Rahul Sharma')).toBeNull();
  });
  it('normalizes personal WhatsApp numbers without accepting groups', () => {
    expect(normalizeBotPhone('919876543210@c.us')).toBe('919876543210');
    expect(normalizeBotPhone('+44 7700 900123')).toBe('447700900123');
    expect(normalizeBotPhone('12345@g.us')).toBeNull();
  });
  it('escalates blistering instead of giving medical treatment', () => {
    expect(urgentBotMessage('After a peel there are fluid blisters')).toBe(true);
    expect(urgentBotMessage('What are your opening hours?')).toBe(false);
  });
});