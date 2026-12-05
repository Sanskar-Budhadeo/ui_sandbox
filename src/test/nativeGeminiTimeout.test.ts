import { afterEach, expect, it, vi } from 'vitest';

vi.mock('../../supabase/functions/_shared/ai-model-observability.ts', () => ({ recordAiModelCall: vi.fn(), truncateAiError: () => 'Timed out' }));
vi.mock('../../supabase/functions/_shared/openai.ts', () => ({ OPENAI_MODELS: {}, openAIFetch: vi.fn(), resolveOpenAIModel: vi.fn() }));

afterEach(() => vi.unstubAllGlobals());

it('passes the report abort signal to the actual provider fetch', async () => {
  vi.stubGlobal('Deno', { env: { get: (name: string) => name === 'GEMINI_API_KEY' ? 'test-only-not-a-real-key' : undefined } });
  const fetch = vi.fn((_url: string, options: RequestInit) => new Promise<Response>((_, reject) => {
    options.signal?.addEventListener('abort', () => reject(options.signal?.reason), { once: true });
  }));
  vi.stubGlobal('fetch', fetch);
  // Load the Deno module at test runtime, without including server-only imports in the browser typecheck.
  const modulePath = '../../supabase/functions/_shared/gemini.ts';
  const { geminiNativeFetch } = await import(modulePath);
  const controller = new AbortController();
  const request = geminiNativeFetch('flash', {}, {}, { signal: controller.signal });
  const rejection = expect(request).rejects.toThrow('Deadline');
  controller.abort(new Error('Deadline'));
  await rejection;
  expect(fetch.mock.calls[0]?.[1].signal).toBe(controller.signal);
});