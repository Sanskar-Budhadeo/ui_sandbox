/**
 * Lightweight crash reporter — captures uncaught errors, unhandled promise
 * rejections, and React error-boundary catches, posts them to the
 * `log-crash` edge function, and keeps a small in-memory ring buffer so the
 * Report-a-Problem dialog can attach the last few crashes automatically.
 */
import { supabase } from "@/integrations/supabase/client";

export interface CrashEvent {
  message: string;
  errorName?: string;
  stack?: string;
  componentStack?: string;
  url?: string;
  route?: string;
  userAgent?: string;
  appVersion?: string;
  context?: Record<string, unknown>;
  timestamp: string;
}

const RING_SIZE = 5;
const ring: CrashEvent[] = [];
const seen = new Map<string, number>(); // fingerprint -> last sent (ms)
const DEDUP_WINDOW_MS = 5_000;
let initialized = false;

function fingerprint(err: { message?: string; stack?: string }) {
  const stackHead = (err.stack || "").split("\n").slice(0, 3).join("|");
  return `${err.message || "?"}::${stackHead}`;
}

function appVersion() {
  return (import.meta.env.VITE_APP_VERSION as string) || "2.4.1";
}

function safeStack(s?: string, max = 8000) {
  if (!s) return undefined;
  return s.length > max ? s.slice(0, max) : s;
}

export const crashReporter = {
  init() {
    if (initialized || typeof window === "undefined") return;
    initialized = true;

    window.addEventListener("error", (event) => {
      const err = event.error || { message: event.message, stack: event.filename };
      crashReporter.captureError(err, { source: "window.onerror" });
    });

    window.addEventListener("unhandledrejection", (event) => {
      const reason: any = event.reason;
      const err =
        reason instanceof Error
          ? reason
          : { message: typeof reason === "string" ? reason : JSON.stringify(reason) };
      crashReporter.captureError(err, { source: "unhandledrejection" });
    });
  },

  async captureError(
    err: { message?: string; stack?: string; name?: string },
    context: Record<string, unknown> = {},
  ) {
    try {
      const fp = fingerprint(err);
      const now = Date.now();
      const last = seen.get(fp) || 0;
      if (now - last < DEDUP_WINDOW_MS) return;
      seen.set(fp, now);

      const event: CrashEvent = {
        message: err.message || "Unknown error",
        errorName: err.name || "Error",
        stack: safeStack(err.stack),
        componentStack: safeStack(context.componentStack as string | undefined),
        url: typeof window !== "undefined" ? window.location.href : undefined,
        route: typeof window !== "undefined" ? window.location.pathname : undefined,
        userAgent: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
        appVersion: appVersion(),
        context: { ...context, source: context.source || "manual" },
        timestamp: new Date().toISOString(),
      };

      ring.push(event);
      if (ring.length > RING_SIZE) ring.shift();

      // Fire-and-forget — never throw from here.
      supabase.functions
        .invoke("log-crash", { body: event })
        .catch((e) => console.warn("[crashReporter] log-crash failed:", e?.message));
    } catch (e) {
      // Never let the crash reporter itself crash anything.
      console.warn("[crashReporter] captureError failed:", e);
    }
  },

  getRecentCrashes(): CrashEvent[] {
    return [...ring];
  },

  clearRecentCrashes() {
    ring.length = 0;
  },
};
