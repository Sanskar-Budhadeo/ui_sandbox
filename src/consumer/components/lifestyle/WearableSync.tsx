import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { useQueryClient } from "@tanstack/react-query";
import { Watch, RefreshCw, Download, BadgeCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { lsKey } from "./lsKeys";

const db = supabase as any;
const READ = ["steps", "weight", "heartRate"] as const;
const HC_PACKAGE = "com.google.android.apps.healthdata";
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Friendly names for the apps that write into Health Connect / Apple Health. */
const SOURCE_NAMES: Record<string, string> = {
  "com.sec.android.app.shealth": "Samsung Health",
  "com.fitbit.FitbitMobile": "Fitbit",
  "com.google.android.apps.fitness": "Google Fit",
  "com.garmin.android.apps.connectmobile": "Garmin Connect",
  "com.huami.watch.hmwatchmanager": "Zepp (Amazfit)",
  "com.xiaomi.wearable": "Mi Fitness",
  "com.mobvoi.companion.at": "Mobvoi",
  "com.noisefit": "NoiseFit",
  "com.boat.crest": "boAt Crest",
  "com.withings.wiscale2": "Withings",
  "com.omronhealthcare.omronconnect": "OMRON connect",
  "com.huawei.health": "Huawei Health",
  "com.ouraring.oura": "Oura",
};
export const friendlySource = (name?: string, id?: string) => {
  if (id && SOURCE_NAMES[id]) return SOURCE_NAMES[id];
  if (name && SOURCE_NAMES[name]) return SOURCE_NAMES[name];
  return name || id || undefined;
};

type Avail = "checking" | "ok" | "missing" | "unsupported";

export function openHealthConnectInstall() {
  try { window.location.href = `market://details?id=${HC_PACKAGE}`; }
  catch { window.open(`https://play.google.com/store/apps/details?id=${HC_PACKAGE}`, "_system"); }
}

/**
 * Pulls steps, weight and heart rate from Google Health Connect (Android) / Apple Health (iOS).
 * Any smartwatch or smart scale that syncs to the phone's health hub flows in here.
 */
export function WearableSync({ uid }: { uid?: string }) {
  const native = Capacitor.isNativePlatform();
  const platform = Capacitor.getPlatform();
  const hubName = platform === "ios" ? "Apple Health" : "Google Health Connect";
  const autoKey = `medikno.wearable.auto.${uid}`;
  const lastKey = `medikno.wearable.last.${uid}`;
  const srcKey = `medikno.wearable.source.${uid}`;
  const [auto, setAuto] = useState(() => localStorage.getItem(autoKey) === "1");
  const [last, setLast] = useState<string | null>(() => localStorage.getItem(lastKey));
  const [source, setSource] = useState<string | null>(() => localStorage.getItem(srcKey));
  const [avail, setAvail] = useState<Avail>(native ? "checking" : "unsupported");
  const [reason, setReason] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const ran = useRef(false);
  const qc = useQueryClient();
  const { toast } = useToast();

  const checkAvailability = async () => {
    if (!native) return "unsupported" as Avail;
    try {
      const { Health } = await import("@capgo/capacitor-health");
      const r = await Health.isAvailable();
      const next: Avail = r.available ? "ok" : platform === "android" ? "missing" : "unsupported";
      setAvail(next); setReason(r.reason || "");
      return next;
    } catch {
      setAvail("unsupported");
      return "unsupported" as Avail;
    }
  };

  // Re-check when the app comes back to the front (e.g. after installing from Play Store).
  useEffect(() => {
    if (!native) return;
    checkAvailability();
    const onVis = () => { if (document.visibilityState === "visible") checkAvailability(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [native]);

  const sync = async (silent = false) => {
    if (!uid || busy) return;
    setBusy(true);
    try {
      const state = await checkAvailability();
      if (state === "missing") throw new Error("Install “Health Connect by Android” from the Play Store first.");
      if (state !== "ok") throw new Error(reason || `${hubName} isn't available on this phone.`);
      const { Health } = await import("@capgo/capacitor-health");
      const auth = await Health.requestAuthorization({ read: [...READ] });
      if (!auth.readAuthorized.length) throw new Error(`Allow Medikno to read your health data in ${hubName}.`);

      const end = new Date();
      const start = new Date(); start.setDate(start.getDate() - 7); start.setHours(0, 0, 0, 0);
      const since = last ? new Date(last) : start;
      let stepDays = 0, weights = 0, pulses = 0;
      let latestSrc: { at: number; name?: string } = { at: 0 };
      const seen = (s: { startDate: string; sourceName?: string; sourceId?: string }) => {
        const t = new Date(s.startDate).getTime();
        const n = friendlySource(s.sourceName, s.sourceId);
        if (n && t > latestSrc.at) latestSrc = { at: t, name: n };
      };

      if (auth.readAuthorized.includes("steps")) {
        const { samples } = await Health.readSamples({ dataType: "steps", startDate: start.toISOString(), endDate: end.toISOString(), limit: 5000 });
        const byDay: Record<string, number> = {};
        samples.forEach((s) => { seen(s); const k = dayKey(new Date(s.startDate)); byDay[k] = (byDay[k] || 0) + s.value; });
        const rows = Object.entries(byDay).map(([day, v]) => ({ user_id: uid, day, steps: Math.round(v), updated_at: new Date().toISOString() }));
        if (rows.length) {
          const { error } = await db.from("lifestyle_daily").upsert(rows, { onConflict: "user_id,day" });
          if (error) throw error;
          stepDays = rows.length;
        }
      }

      if (auth.readAuthorized.includes("weight")) {
        const { samples } = await Health.readSamples({ dataType: "weight", startDate: since.toISOString(), endDate: end.toISOString(), limit: 50 });
        const rows = samples
          .filter((s) => s.value >= 20 && s.value <= 350 && new Date(s.startDate) > since)
          .map((s) => { seen(s); return { user_id: uid, weight_kg: Math.round(s.value * 10) / 10, logged_at: s.startDate, note: `Synced from ${friendlySource(s.sourceName, s.sourceId) || hubName}` }; });
        if (rows.length) {
          const { error } = await db.from("lifestyle_weight_logs").insert(rows);
          if (error) throw error;
          weights = rows.length;
        }
      }

      if (auth.readAuthorized.includes("heartRate")) {
        const { samples } = await Health.readSamples({ dataType: "heartRate", startDate: since.toISOString(), endDate: end.toISOString(), limit: 2000 });
        // Keep one reading per hour (the lowest = closest to resting) so the log stays readable.
        const byHour: Record<string, typeof samples[number]> = {};
        samples.filter((s) => s.value >= 30 && s.value <= 220 && new Date(s.startDate) > since).forEach((s) => {
          seen(s);
          const d = new Date(s.startDate); const k = `${dayKey(d)}-${d.getHours()}`;
          if (!byHour[k] || s.value < byHour[k].value) byHour[k] = s;
        });
        const rows = Object.values(byHour).map((s) => ({
          user_id: uid, measured_at: s.startDate, heart_rate: Math.round(s.value),
          source: friendlySource(s.sourceName, s.sourceId) || hubName,
        }));
        if (rows.length) {
          const { error } = await db.from("lifestyle_vitals_logs").insert(rows);
          if (error) throw error;
          pulses = rows.length;
        }
      }

      const now = end.toISOString();
      localStorage.setItem(lastKey, now); setLast(now);
      if (latestSrc.name) { localStorage.setItem(srcKey, latestSrc.name); setSource(latestSrc.name); }
      qc.invalidateQueries({ predicate: lsKey });
      if (!silent) toast({ title: "Synced", description: `${stepDays} day(s) of steps, ${weights} weigh-in(s), ${pulses} heart-rate reading(s).` });
    } catch (e: any) {
      if (!silent) toast({ title: "Couldn't sync", description: e?.message ?? "Please try again", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (native && auto && uid && avail === "ok" && !ran.current) { ran.current = true; sync(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [native, auto, uid, avail]);

  const ago = (iso: string) => {
    const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 1) return "just now"; if (m < 60) return `${m}m ago`;
    const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
    return new Date(iso).toLocaleDateString();
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-9 h-9 shrink-0 rounded-xl bg-accent text-accent-foreground flex items-center justify-center"><Watch className="h-5 w-5" /></span>
          <div className="min-w-0">
            <h2 className="font-semibold text-foreground">Wearables & auto-sync</h2>
            <p className="text-xs text-muted-foreground truncate">
              {!native ? "Open the Medikno phone app to sync your watch or smart scale"
                : last ? `Last synced ${ago(last)}` : `Steps, weight & heart rate from ${hubName}`}
            </p>
          </div>
        </div>
        {native && avail !== "missing" && (
          <Button size="sm" className="h-10 shrink-0" onClick={() => sync()} disabled={busy || avail === "checking"}>
            <RefreshCw className={`h-4 w-4 mr-1 ${busy ? "animate-spin" : ""}`} /> {last ? "Sync now" : "Connect"}
          </Button>
        )}
      </div>

      {native && avail === "missing" && (
        <div className="mt-3 rounded-xl border border-border bg-muted p-3">
          <p className="text-sm font-medium text-foreground">Health Connect is needed</p>
          <p className="mt-1 text-xs text-muted-foreground">On Android 9–13, install the free “Health Connect by Android” app so Medikno can read your watch and scale data.</p>
          <Button size="sm" className="mt-3 h-10 w-full" onClick={openHealthConnectInstall}>
            <Download className="h-4 w-4 mr-1" /> Install from Google Play
          </Button>
        </div>
      )}

      {native && source && last && (
        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-border bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
          <BadgeCheck className="h-3.5 w-3.5" /> Synced via {source} · {ago(last)}
        </div>
      )}

      {native && avail === "ok" && (
        <label className="mt-3 flex items-center justify-between gap-3 text-sm text-foreground">
          Sync automatically when I open the app
          <Switch checked={auto} onCheckedChange={(v) => { setAuto(v); localStorage.setItem(autoKey, v ? "1" : "0"); }} />
        </label>
      )}
      <p className="mt-2 text-[11px] text-muted-foreground">
        Works with any watch or scale that syncs to {native ? hubName : "Google Health Connect or Apple Health"} — Galaxy Watch, Pixel/Fitbit, Garmin, Amazfit, Noise and more.
      </p>
    </section>
  );
}
