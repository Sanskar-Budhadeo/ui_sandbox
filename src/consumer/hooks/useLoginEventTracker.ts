import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

type EventType = "sign_in" | "sign_out" | "session_active";

function getSessionIdFromAccessToken(accessToken?: string | null): string | null {
  if (!accessToken) return null;
  try {
    const payload = JSON.parse(atob(accessToken.split(".")[1]));
    return payload.session_id || payload.sid || null;
  } catch {
    return null;
  }
}

export async function track(event_type: EventType) {
  try {
    const current = await supabase.auth.getSession();
    let session = current.data.session;
    if (current.error || !session?.access_token) return;
    let refreshed = false;
    const refresh = async () => {
      const { data, error } = await supabase.auth.refreshSession();
      if (error || !data.session?.access_token) return null;
      refreshed = true;
      return data.session;
    };
    // If token is expired/near-expiry, try to refresh before invoking.
    const expiresAt = session.expires_at ?? 0;
    if (expiresAt * 1000 - Date.now() < 30_000) {
      const fresh = await refresh();
      if (!fresh) return;
      session = fresh;
    }
    const invoke = (token: string) => supabase.functions.invoke("track-login-event", {
      body: { event_type },
      headers: { Authorization: `Bearer ${token}` },
    });
    const result = await invoke(session.access_token);
    // Authentication refusals happen before writes; retry only those, once.
    if (result.error?.context?.status === 401 && !refreshed) {
      const fresh = await refresh();
      if (fresh) await invoke(fresh.access_token);
    }
  } catch {
    // Optional telemetry must never interrupt login or expose session details.
  }
}

export function useLoginEventTracker() {
  const lastSignedInSessionId = useRef<string | null>(null);
  const pingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const trackedInitialSessionRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const ping = () => { if (!cancelled) void track("session_active"); };

    // Initial mount: best-effort, off the critical render path.
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (cancelled || !session?.user) return;

        lastSignedInSessionId.current = getSessionIdFromAccessToken(session.access_token);
        if (!trackedInitialSessionRef.current) {
          trackedInitialSessionRef.current = true;
          window.setTimeout(() => { if (!cancelled) void ping(); }, 3000);
        }
      } catch {
        // ignore — tracking is best-effort
      }
    })();

    pingIntervalRef.current = setInterval(ping, 5 * 60_000);

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      const sid = getSessionIdFromAccessToken(session?.access_token);
      if (event === "SIGNED_IN" && session?.user) {
        if (lastSignedInSessionId.current !== sid) {
          lastSignedInSessionId.current = sid;
          setTimeout(() => {
            if (cancelled) return;
            void track("sign_in");
            void track("session_active");
          }, 0);
        }
      } else if (event === "SIGNED_OUT") {
        lastSignedInSessionId.current = null;
        // The session has been removed; never send an anonymous tracking call.
      }
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
      if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
    };
  }, []);
}
