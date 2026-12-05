import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Pill, Sparkles, Check, Sun, CloudSun, Moon, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { RegimenReminders } from "./RegimenReminders";
import { lsKey, dayStr } from "./lsKeys";

const db = supabase as any;
const SLOTS = [
  { key: "morning", label: "Morning", Icon: Sun },
  { key: "afternoon", label: "Afternoon", Icon: CloudSun },
  { key: "night", label: "Night", Icon: Moon },
] as const;

type Med = { name?: string; medication_name?: string; generic_name?: string; brand_name?: string; frequency?: string; frequency_label?: string; dosage?: string; dose?: string; duration?: string; timing?: string; instructions?: string };

/** Which slots a medicine is taken in, from "1-0-1" or a label like "Morning & Night". */
function slotsFor(m: Med): string[] {
  const f = (m.frequency || "").trim();
  if (/^\d-\d-\d$/.test(f)) return f.split("-").map((n, i) => (n !== "0" ? SLOTS[i].key : "")).filter(Boolean);
  const l = `${m.frequency_label || ""} ${f}`.toLowerCase();
  const out = SLOTS.filter((s) => l.includes(s.key) || (s.key === "night" && /bed|evening/.test(l))).map((s) => s.key);
  return out.length ? out : ["morning"];
}
const medName = (m: Med) => (m.brand_name || m.name || m.medication_name || m.generic_name || "Medicine").trim();

export function LifestyleConnections({ uid }: { uid: string }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const today = dayStr(new Date());
  const [adding, setAdding] = useState(false);
  const [nf, setNf] = useState<{ name: string; dosage: string; slots: string[] }>({ name: "", dosage: "", slots: ["morning"] });
  const refresh = () => qc.invalidateQueries({ predicate: lsKey });

  // Recent active prescriptions (last 3) so all current medicines are listed
  const rx = useQuery({
    queryKey: ["ls-rx", uid],
    queryFn: async () => {
      const { data } = await db.from("prescriptions").select("id,medications,created_at")
        .eq("patient_id", uid).eq("is_active", true).order("created_at", { ascending: false }).limit(3);
      return (data || []) as { id: string; medications: Med[] | null; created_at: string }[];
    },
  });
  const own = useQuery({
    queryKey: ["ls-own-regimen", uid],
    queryFn: async () => {
      const { data } = await db.from("lifestyle_user_regimen").select("id,name,dosage,slots").eq("user_id", uid).eq("is_active", true).order("created_at");
      return (data || []) as { id: string; name: string; dosage: string | null; slots: string[] }[];
    },
  });
  const addOwn = useMutation({
    mutationFn: async () => {
      const name = nf.name.trim();
      if (!name) throw new Error("Enter a name");
      if (!nf.slots.length) throw new Error("Pick at least one time");
      const { error } = await db.from("lifestyle_user_regimen").insert({ user_id: uid, name, dosage: nf.dosage.trim() || null, slots: nf.slots });
      if (error) throw error;
    },
    onSuccess: () => { refresh(); setAdding(false); setNf({ name: "", dosage: "", slots: ["morning"] }); toast({ title: "Added to your regimen" }); },
    onError: (e: any) => toast({ title: "Couldn't add", description: e?.message, variant: "destructive" }),
  });
  const removeOwn = useMutation({
    mutationFn: async (id: string) => { const { error } = await db.from("lifestyle_user_regimen").update({ is_active: false }).eq("id", id); if (error) throw error; },
    onSuccess: refresh,
  });
  const checks = useQuery({
    queryKey: ["ls-regimen", uid, today],
    queryFn: async () => {
      const { data } = await db.from("lifestyle_regimen_checks").select("item_key,slot").eq("user_id", uid).eq("day", today);
      return new Set<string>((data || []).map((c: any) => `${c.item_key}|${c.slot}`));
    },
  });
  const toggle = useMutation({
    mutationFn: async ({ key, slot, done }: { key: string; slot: string; done: boolean }) => {
      const q = done
        ? db.from("lifestyle_regimen_checks").delete().eq("user_id", uid).eq("day", today).eq("item_key", key).eq("slot", slot)
        : db.from("lifestyle_regimen_checks").insert({ user_id: uid, day: today, item_key: key.slice(0, 200), slot });
      const { error } = await q; if (error) throw error;
    },
    onSuccess: refresh,
  });

  // Last 30 days of signals for the "connections" insights
  const signals = useQuery({
    queryKey: ["ls-signals", uid],
    queryFn: async () => {
      const since = new Date(Date.now() - 30 * 86400000);
      const iso = since.toISOString();
      const [skin, hair, meals, water, daily] = await Promise.all([
        db.from("analysis_results").select("overall_health_score,created_at,analysis_type").eq("user_id", uid).in("analysis_type", ["skin", "facial", "skin_facial"]).not("overall_health_score", "is", null).order("created_at", { ascending: false }).limit(10),
        db.from("analysis_results").select("overall_health_score,created_at").eq("user_id", uid).eq("analysis_type", "hair").not("overall_health_score", "is", null).order("created_at", { ascending: false }).limit(5),
        db.from("diet_meals").select("consumed_at,total_sugar_g,total_protein_g").eq("user_id", uid).gte("consumed_at", iso),
        db.from("lifestyle_water_logs").select("amount_ml,logged_at").eq("user_id", uid).gte("logged_at", iso),
        db.from("lifestyle_daily").select("day,sleep_hours,mood,steps").eq("user_id", uid).gte("day", dayStr(since)),
      ]);
      return { skin: skin.data || [], hair: hair.data || [], meals: meals.data || [], water: water.data || [], daily: daily.data || [] };
    },
  });

  const insights = useMemo(() => {
    const s = signals.data; if (!s) return [];
    const out: { title: string; body: string; tone: "good" | "watch" | "info" }[] = [];
    const days = (arr: any[], f: string) => new Set(arr.map((r) => String(r[f]).slice(0, 10))).size || 1;

    const waterAvg = s.water.reduce((a: number, r: any) => a + r.amount_ml, 0) / days(s.water, "logged_at");
    if (s.water.length) out.push(waterAvg >= 2000
      ? { title: "Good hydration", body: `You average ${(waterAvg / 1000).toFixed(1)} L of water a day. This helps keep skin moist and less dull.`, tone: "good" }
      : { title: "Drink a little more water", body: `You average ${(waterAvg / 1000).toFixed(1)} L a day. Aim for 2–2.5 L to support skin hydration.`, tone: "watch" });

    const sugarAvg = s.meals.reduce((a: number, r: any) => a + Number(r.total_sugar_g || 0), 0) / days(s.meals, "consumed_at");
    if (s.meals.length) out.push(sugarAvg > 40
      ? { title: "High sugar days", body: `About ${Math.round(sugarAvg)} g of sugar a day. High sugar is linked with acne flare-ups.`, tone: "watch" }
      : { title: "Sugar under control", body: `About ${Math.round(sugarAvg)} g of sugar a day — good for clearer skin.`, tone: "good" });

    const proteinAvg = s.meals.reduce((a: number, r: any) => a + Number(r.total_protein_g || 0), 0) / days(s.meals, "consumed_at");
    if (s.meals.length && s.hair.length) out.push(proteinAvg < 50
      ? { title: "Protein for your hair", body: `Your hair score is ${Math.round(s.hair[0].overall_health_score)}. You eat about ${Math.round(proteinAvg)} g of protein a day; more protein helps reduce hair fall.`, tone: "watch" }
      : { title: "Protein supports your hair", body: `About ${Math.round(proteinAvg)} g of protein a day helps hair strength.`, tone: "good" });

    const sleeps = s.daily.filter((d: any) => d.sleep_hours).map((d: any) => Number(d.sleep_hours));
    if (sleeps.length) {
      const avg = sleeps.reduce((a: number, b: number) => a + b, 0) / sleeps.length;
      out.push(avg < 7
        ? { title: "Short sleep", body: `You sleep about ${avg.toFixed(1)} h. Less than 7 h can cause dark circles and slower skin repair.`, tone: "watch" }
        : { title: "Restful sleep", body: `About ${avg.toFixed(1)} h a night — great for skin repair.`, tone: "good" });
    }

    if (s.skin.length >= 2) {
      const diff = Math.round(s.skin[0].overall_health_score - s.skin[s.skin.length - 1].overall_health_score);
      out.unshift({ title: diff >= 0 ? "Skin score improving" : "Skin score dropped", body: `Your skin score changed by ${diff >= 0 ? "+" : ""}${diff} points over your recent scans.`, tone: diff >= 0 ? "good" : "watch" });
    } else if (!s.skin.length) {
      out.push({ title: "Do a skin scan", body: "Scan your skin to see how your habits affect it over time.", tone: "info" });
    }
    const moods = s.daily.filter((d: any) => d.mood);
    if (moods.length >= 3) {
      const m = moods.reduce((a: number, d: any) => a + d.mood, 0) / moods.length;
      out.push(m < 3
        ? { title: "Low mood days", body: `Your mood averages ${m.toFixed(1)}/5. Stress can trigger acne and hair fall; try short walks and good sleep.`, tone: "watch" }
        : { title: "Positive mood", body: `Your mood averages ${m.toFixed(1)}/5. Lower stress helps skin and hair stay calm.`, tone: "good" });
    }
    const stp = s.daily.filter((d: any) => d.steps).map((d: any) => d.steps);
    if (stp.length) {
      const a = stp.reduce((x: number, y: number) => x + y, 0) / stp.length;
      out.push(a < 6000
        ? { title: "Move a bit more", body: `About ${Math.round(a).toLocaleString()} steps a day. Activity improves blood flow to skin and scalp.`, tone: "watch" }
        : { title: "Active days", body: `About ${Math.round(a).toLocaleString()} steps a day — good for circulation and a healthy glow.`, tone: "good" });
    }
    return out.slice(0, 7);
  }, [signals.data]);

  type Item = { key: string; sub: string; slots: string[]; ownId?: string };
  const items: Item[] = useMemo(() => {
    const seen = new Set<string>();
    const doc: Item[] = [];
    (rx.data || []).forEach((p) => (Array.isArray(p.medications) ? p.medications : []).forEach((m) => {
      const key = medName(m); if (seen.has(key.toLowerCase())) return; seen.add(key.toLowerCase());
      doc.push({ key, sub: [m.dosage || m.dose, m.timing, m.duration].filter(Boolean).join(" · "), slots: slotsFor(m) });
    }));
    const mine: Item[] = (own.data || []).map((o) => ({ key: o.name, sub: [o.dosage, "Added by you"].filter(Boolean).join(" · "), slots: o.slots?.length ? o.slots : ["morning"], ownId: o.id }));
    return [...doc.slice(0, 15), ...mine];
  }, [rx.data, own.data]);
  const total = items.reduce((a, m) => a + m.slots.length, 0);
  const done = items.reduce((a, m) => a + m.slots.filter((sl) => checks.data?.has(`${m.key}|${sl}`)).length, 0);
  const remindSlots = items.reduce((acc, m) => { m.slots.forEach((sl) => (acc[sl] ||= []).push(m.key)); return acc; }, {} as Record<string, string[]>);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm min-w-0">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span className="w-9 h-9 rounded-xl bg-accent text-accent-foreground flex items-center justify-center"><Pill className="h-5 w-5" /></span>
            <h2 className="font-semibold text-foreground">My regimen today</h2>
          </div>
          {total > 0 && <span className="text-xs font-medium text-muted-foreground">{done}/{total} done</span>}
        </div>
        {total > 0 && <div className="mb-3 h-2 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary transition-all" style={{ width: `${(done / total) * 100}%` }} /></div>}
        {rx.isLoading || own.isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">No medicines yet. Your doctor's prescription will show here after a visit, or add your own below.</p>
        ) : (
          <ul className="space-y-3">
            {items.map((m) => (
              <li key={m.ownId || m.key} className="rounded-xl bg-muted/50 p-3">
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-foreground break-words">{m.key}</p>
                    {m.sub && <p className="text-xs text-muted-foreground break-words">{m.sub}</p>}
                  </div>
                  {m.ownId && (
                    <button aria-label="Remove" className="h-8 w-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted" onClick={() => removeOwn.mutate(m.ownId!)}><Trash2 className="h-4 w-4" /></button>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {m.slots.map((sl) => {
                    const s = SLOTS.find((x) => x.key === sl) || SLOTS[0];
                    const isDone = !!checks.data?.has(`${m.key}|${sl}`);
                    return (
                      <button key={sl} onClick={() => toggle.mutate({ key: m.key, slot: sl, done: isDone })}
                        className={cn("h-9 px-3 rounded-full border text-xs font-medium flex items-center gap-1.5",
                          isDone ? "bg-primary text-primary-foreground border-primary" : "border-border text-foreground bg-card")}>
                        {isDone ? <Check className="h-3.5 w-3.5" /> : <s.Icon className="h-3.5 w-3.5" />}{s.label}
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        )}

        {adding ? (
          <div className="mt-3 rounded-xl border border-border p-3 space-y-2">
            <Input className="h-11" placeholder="Medicine, supplement or skincare (e.g. Vitamin D)" value={nf.name} maxLength={120} onChange={(e) => setNf({ ...nf, name: e.target.value })} />
            <Input className="h-11" placeholder="Dose (optional, e.g. 1 tablet / pea-size)" value={nf.dosage} maxLength={120} onChange={(e) => setNf({ ...nf, dosage: e.target.value })} />
            <div className="flex flex-wrap gap-2">
              {SLOTS.map((s) => {
                const on = nf.slots.includes(s.key);
                return (
                  <button key={s.key} onClick={() => setNf({ ...nf, slots: on ? nf.slots.filter((x) => x !== s.key) : [...nf.slots, s.key] })}
                    className={cn("h-9 px-3 rounded-full border text-xs font-medium flex items-center gap-1.5", on ? "bg-accent border-primary text-accent-foreground" : "border-border text-muted-foreground")}>
                    <s.Icon className="h-3.5 w-3.5" />{s.label}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="h-10 flex-1" onClick={() => setAdding(false)}>Cancel</Button>
              <Button className="h-10 flex-1" disabled={addOwn.isPending} onClick={() => addOwn.mutate()}>Add</Button>
            </div>
          </div>
        ) : (
          <Button variant="outline" className="mt-3 w-full h-10" onClick={() => setAdding(true)}><Plus className="h-4 w-4 mr-1" />Add my own medicine or routine</Button>
        )}
        {items.length > 0 && <RegimenReminders slots={remindSlots} />}
      </section>

      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm min-w-0">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-9 h-9 rounded-xl bg-accent text-accent-foreground flex items-center justify-center"><Sparkles className="h-5 w-5" /></span>
          <h2 className="font-semibold text-foreground">How your habits affect skin & hair</h2>
        </div>
        {signals.isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : insights.length === 0 ? (
          <p className="text-sm text-muted-foreground">Log water, meals and sleep for a few days to see links with your skin and hair.</p>
        ) : (
          <ul className="space-y-2.5">
            {insights.map((x, i) => (
              <li key={i} className="flex gap-3">
                <span className={cn("mt-1.5 h-2.5 w-2.5 rounded-full shrink-0",
                  x.tone === "good" ? "bg-scoring-excellent" : x.tone === "watch" ? "bg-scoring-average" : "bg-muted-foreground")} />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">{x.title}</p>
                  <p className="text-xs text-muted-foreground">{x.body}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-[11px] text-muted-foreground">General guidance, not a diagnosis. Follow your doctor's advice.</p>
      </section>
    </div>
  );
}
