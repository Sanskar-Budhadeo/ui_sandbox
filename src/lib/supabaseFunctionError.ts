/**
 * Extract a user-friendly error message from a Supabase functions.invoke error.
 */
export async function extractFunctionError(error: any): Promise<string> {
  // FunctionsHttpError has a context with json() or text()
  if (error?.context) {
    try {
      if (typeof error.context.json === 'function') {
        const body = await error.context.json();
        if (body?.error) return body.error;
        if (body?.message) return body.message;
      }
    } catch {
      try {
        if (typeof error.context.text === 'function') {
          const text = await error.context.text();
          if (text) {
            try {
              const parsed = JSON.parse(text);
              if (parsed?.error) return parsed.error;
              if (parsed?.message) return parsed.message;
            } catch {
              return text;
            }
          }
        }
      } catch {}
    }
  }
  
  if (error?.message) {
    // Common Supabase edge function error patterns
    if (error.message.includes('Failed to send')) return 'Could not reach server. Please check your connection.';
    if (error.message.includes('non-2xx')) return 'Server returned an error. Please check inputs and try again.';
    return error.message;
  }
  
  return 'An unexpected error occurred';
}
