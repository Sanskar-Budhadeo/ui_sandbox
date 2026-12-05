import { supabase } from '@/integrations/supabase/client';
import type { FunctionInvokeOptions } from '@supabase/supabase-js';

/** Only authentication refusals are retried: never retry uncertain sends or writes. */
export async function invokeWhatsApp(name: string, options: FunctionInvokeOptions = {}) {
  const current = await supabase.auth.getSession();
  if (current.error) throw current.error;
  let session = current.data.session;
  if (!session?.access_token) throw new Error('Please sign in to manage WhatsApp.');
  let refreshed = false;
  const refresh = async () => {
    const result = await supabase.auth.refreshSession();
    if (result.error) throw result.error;
    if (!result.data.session?.access_token) throw new Error('Please sign in again to manage WhatsApp.');
    refreshed = true;
    return result.data.session;
  };
  if (session.expires_at && session.expires_at <= Date.now() / 1000 + 30) session = await refresh();
  const invoke = (token: string) => supabase.functions.invoke(name, {
    ...options, headers: { ...options.headers, Authorization: `Bearer ${token}` },
  });
  let result = await invoke(session.access_token);
  if (result.error?.context?.status === 401 && !refreshed) {
    session = await refresh();
    result = await invoke(session.access_token);
  }
  if (result.error && (result.error as any).context && typeof (result.error as any).context.text === 'function') {
    try {
      const ctx = (result.error as any).context;
      const cloned = typeof ctx.clone === 'function' ? ctx.clone() : ctx;
      const text = await cloned.text();
      try {
        const parsed = JSON.parse(text);
        if (parsed?.error) {
          result.error.message = parsed.error;
        } else if (parsed?.message) {
          result.error.message = parsed.message;
        }
      } catch {
        if (text && text.length < 300) {
          result.error.message = text;
        }
      }
    } catch {
      /* ignore parsing error and keep original message */
    }
  }
  return result;
}