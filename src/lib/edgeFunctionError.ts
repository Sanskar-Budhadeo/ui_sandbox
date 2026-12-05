/**
 * supabase.functions.invoke() only reports "non-2xx status code" for failures.
 * This reads the real message out of the function response body so setup
 * screens can tell the user what actually went wrong.
 */
export async function readEdgeFunctionError(
  error: unknown,
  fallback: string,
): Promise<string> {
  const context = (error as { context?: unknown } | null)?.context;
  if (context && typeof (context as Response).json === 'function') {
    const res = context as Response;
    const jsonTarget = typeof res.clone === 'function' ? res.clone() : res;
    try {
      const body = await jsonTarget.json();
      const message = body?.error || body?.message || body?.msg;
      if (typeof message === 'string' && message.trim()) return message;
    } catch {
      try {
        const textTarget = typeof res.clone === 'function' ? res.clone() : res;
        if (typeof textTarget.text === 'function') {
          const text = await textTarget.text();
          if (text.trim()) return text.trim().slice(0, 300);
        }
      } catch {
        /* ignore */
      }
    }
  } else if (context && typeof context === 'object') {
    const obj = context as { error?: unknown; message?: unknown; msg?: unknown };
    const message = obj.error || obj.message || obj.msg;
    if (typeof message === 'string' && message.trim()) return message;
  }
  const message = (error as { message?: string } | null)?.message;
  if (message && !/non-2xx status code/i.test(message)) return message;
  return fallback;
}
