import { supabase } from '@/integrations/supabase/client';

export interface InvokeWithRetryOptions {
  /** Abort the call after this many ms (default 120s — AI analyses are slow). */
  timeoutMs?: number;
  /** How many extra attempts after the first one (default 1). */
  retries?: number;
  /** Delay before the retry attempt, in ms (default 1200). */
  retryDelayMs?: number;
  /** Called before each retry so callers can surface progress to the user. */
  onRetry?: (attempt: number, error: unknown) => void;
}

export class InvokeTimeoutError extends Error {
  constructor(public readonly functionName: string, public readonly timeoutMs: number) {
    super(`${functionName} timed out after ${Math.round(timeoutMs / 1000)}s`);
    this.name = 'InvokeTimeoutError';
  }
}

const isTransient = (error: unknown) => {
  const message = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();
  return (
    error instanceof InvokeTimeoutError ||
    message.includes('failed to fetch') ||
    message.includes('network') ||
    message.includes('load failed') ||
    message.includes('timeout') ||
    message.includes('aborted') ||
    message.includes('429') ||
    message.includes('502') ||
    message.includes('503') ||
    message.includes('504') ||
    message.includes('temporarily unavailable') ||
    message.includes('overloaded')
  );
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Invokes an edge function with an abort-based timeout and one retry on transient
 * failures (network blips, cold starts, upstream 429/5xx). Long-running AI calls
 * otherwise hang forever with no feedback.
 */
export async function invokeWithRetry<T = any>(
  functionName: string,
  body: unknown,
  options: InvokeWithRetryOptions = {},
): Promise<{ data: T | null; error: Error | null }> {
  const { timeoutMs = 120_000, retries = 1, retryDelayMs = 1200, onRetry } = options;

  let lastError: unknown = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const { data, error } = await supabase.functions.invoke(functionName, {
        body: body as Record<string, unknown>,
        // Forwarded to fetch so the timeout above actually cancels the request.
        signal: controller.signal,
      });

      if (error) throw error;
      return { data: data as T, error: null };
    } catch (err) {
      lastError = controller.signal.aborted ? new InvokeTimeoutError(functionName, timeoutMs) : err;

      const canRetry = attempt < retries && isTransient(lastError);
      if (!canRetry) break;

      onRetry?.(attempt + 1, lastError);
      await sleep(retryDelayMs);
    } finally {
      clearTimeout(timer);
    }
  }

  const error =
    lastError instanceof Error ? lastError : new Error(String((lastError as any)?.message ?? lastError ?? 'Request failed'));
  return { data: null, error };
}
