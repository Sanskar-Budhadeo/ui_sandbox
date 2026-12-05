import { describe, expect, it } from 'vitest';
import { canFallback, withWhatsAppFallback } from '../../supabase/functions/_shared/whatsapp-ai-fallback';

describe('WhatsApp OpenAI primary and Gemini fallback', () => {
  it('allows credit-exhaustion fallback only for explicit pure generation', async () => {
    const calls: string[] = [];
    expect(await withWhatsAppFallback({ openai: 'test', gemini: 'test' }, async provider => {
      calls.push(provider);
      if (provider === 'openai') throw { statusCode: 402 };
      return 'draft';
    }, () => false, undefined, true)).toBe('draft');
    expect(calls).toEqual(['openai', 'gemini']);
    expect(canFallback({ statusCode: 402 }, true, false, true)).toBe(false);
  });
  it('uses OpenAI first and Gemini once on a pre-output availability failure', async () => {
    const calls: string[] = [];
    const result = await withWhatsAppFallback({ openai: 'test', gemini: 'test' }, async provider => {
      calls.push(provider);
      if (provider === 'openai') throw { statusCode: 503 };
      return 'reply';
    });
    expect(calls).toEqual(['openai', 'gemini']);
    expect(result).toBe('reply');
  });
  it('never replays a tool execution or partially emitted reply', () => {
    expect(canFallback({ statusCode: 503 }, true)).toBe(false);
  });
  it.each([400, 401, 402, 403])('preserves denial or configuration status %i', statusCode => {
    expect(canFallback({ statusCode }, false)).toBe(false);
  });
  it('does not retry unknown network outcomes, refusals or cancellation', () => {
    expect(canFallback(new Error('network'), false)).toBe(false);
    expect(canFallback({ name: 'AbortError', statusCode: 503 }, false)).toBe(false);
    expect(canFallback({ statusCode: 503 }, false, true)).toBe(false);
  });
  it('allows Gemini when no OpenAI key is configured', async () => {
    expect(await withWhatsAppFallback({ gemini: 'test' }, async provider => provider)).toBe('gemini');
  });
  it('uses Gemini for a pre-output rate limit, but never recursively retries Gemini', async () => {
    const calls: string[] = [];
    await expect(withWhatsAppFallback({ openai: 'test', gemini: 'test' }, async provider => {
      calls.push(provider); throw { statusCode: 429 };
    })).rejects.toEqual({ statusCode: 429 });
    expect(calls).toEqual(['openai', 'gemini']);
  });
});