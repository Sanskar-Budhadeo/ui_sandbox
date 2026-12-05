import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { HeartPulse, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConsumerSheet } from "@/consumer/components/ConsumerSheet";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { lsKey, dayStr } from "./lsKeys";

const db = supabase as any;

type Vital = {
  id: string; measured_at: string; systolic: number | null; diastolic: number | null;
  heart_rate: number | null; spo2: number | null; glucose_mgdl: number | null; source: string | null;
};

/** AHA/ACC adult categories. */
export function bpCategory(sys: number, dia: number) {
  if (sys > 180 || dia > 120) return { label: "Very high — seek care", tone: "text-scoring-critical bg-scoring-critical/10" };
  if (sys >= 140 || dia >= 90) return { label: "Stage 2 high", tone: "text-scoring-poor bg-scoring-poor/10" };
  if (sys >= 130 || dia >= 80) return { label: "Stage 1 high", tone: "text-scoring-average bg-scoring-average/10" };
  if (sys >= 120) return { label: "Elevated", tone: "text-scoring-good bg-scoring-good/10" };
  return { label: "Normal", tone: "text-scoring-excellent bg-scoring-excellent/10" };
}
const spo2Tone = (v: number) => (v >= 95 ? "text-scoring-excellent" : v >= 90 ? "text-scoring-average" : "text-scoring-critical");

const empty = { sys: "", dia: "", hr: "", spo2: "", glu: "", at: "" };

/** mode "day": entry + readings for one day (inside the daily log). mode "trends": latest values + BP chart. */
export function VitalsCard({ uid, day, mode }: { uid?: string; day?: string; mode?: "day" | "trends" }) {
  const isDay = mode === "day", isTrends = mode === "trends";
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(empty);

  const { data: rows = [] } = useQuery({
    queryKey: ["ls-vitals", uid],
    enabled: !!uid,
    queryFn: async () => {
      const since = new Date(); since.setDate(since.getDate() - 30);
      const { data, error } = await db.from("lifestyle_vitals_logs").select("*")
        .eq("user_id", uid).gte("measured_at", since.toISOString()).order("measured_at", { ascending: false }).limit(500);
      if (error) throw error;
      return data as Vital[];
    },
  });

  const latest = useMemo(() => ({
    bp: rows.find((r) => r.systolic && r.diastolic),
    hr: rows.find((r) => r.heart_rate),
    spo2: rows.find((r) => r.spo2),
    glu: rows.find((r) => r.glucose_mgdl),
  }), [rows]);

  const bpChart = useMemo(() => rows.filter((r) => r.systolic && r.diastolic).slice(0, 14).reverse()
    .map((r) => ({ d: new Date(r.measured_at).toLocaleDateString(undefined, { day: "numeric", month: "short" }), sys: r.systolic, dia: r.diastolic })), [rows]);

  const recent = isDay && day ? rows.filter((r) => dayStr(new Date(r.measured_at)) === day) : rows.filter((r) => r.systolic || r.spo2 || r.glucose_mgdl || r.source === "Manual").slice(0, 6);

  const save = useMutation({
    mutationFn: async () => {
      const n = (v: string) => (v.trim() ? Number(v) : null);
      const sys = n(f.sys), dia = n(f.dia);
      if ((sys === null) !== (dia === null)) throw new Error("Enter both top and bottom BP numbers.");
      if (sys !== null && dia !== null && sys <= dia) throw new Error("Top number should be higher than the bottom one.");
      const row = { user_id: uid, systolic: sys, diastolic: dia, heart_rate: n(f.hr), spo2: n(f.spo2), glucose_mgdl: n(f.glu),
        measured_at: f.at ? new Date(f.at).toISOString() : (day && day !== dayStr(new Date()) ? new Date(`${day}T12:00:00`) : new Date()).toISOString(), source: "Manual" };
      if (row.systolic === null && row.heart_rate === null && row.spo2 === null && row.glucose_mgdl === null) throw new Error("Enter at least one reading.");
      const { error } = await db.from("lifestyle_vitals_logs").insert(row);
      if (error) throw new Error(error.message.includes("check") ? "One of the readings looks out of range." : error.message);
    },
    onSuccess: () => { qc.invalidateQueries({ predicate: lsKey }); setOpen(false); setF(empty); toast({ title: "Vitals saved" }); },
    onError: (e: any) => toast({ title: "Couldn't save", description: e.message, variant: "destructive" }),
  });

  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await db.from("lifestyle_vitals_logs").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ predicate: lsKey }),
  });

  const cat = latest.bp ? bpCategory(latest.bp.systolic!, latest.bp.diastolic!) : null;
  const when = (iso?: string) => iso ? new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";

  return (
    <section className={isDay ? "rounded-xl border border-border p-3" : isTrends ? "rounded-xl border border-border p-3 min-w-0 md:col-span-2" : "rounded-2xl border border-border bg-card p-4 shadow-sm"}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="w-9 h-9 rounded-xl bg-accent text-accent-foreground flex items-center justify-center"><HeartPulse className="h-5 w-5" /></span>
          <h2 className="font-semibold text-foreground">{isTrends ? "Vitals" : isDay ? "Vitals for this day" : "Vitals"}</h2>
        </div>
        {!isTrends && <Button size="sm" className="h-10" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" /> Log vitals</Button>}
      </div>

      {!isDay && <>
      <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
        <div className="rounded-xl bg-muted p-3 col-span-2 md:col-span-1">
          <p className="text-[11px] text-muted-foreground">Blood pressure</p>
          <p className="text-xl font-bold text-foreground">{latest.bp ? `${latest.bp.systolic}/${latest.bp.diastolic}` : "—"} <span className="text-xs font-normal text-muted-foreground">mmHg</span></p>
          {cat && <span className={cn("mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold", cat.tone)}>{cat.label}</span>}
        </div>
        <div className="rounded-xl bg-muted p-3">
          <p className="text-[11px] text-muted-foreground">Heart rate</p>
          <p className="text-xl font-bold text-foreground">{latest.hr?.heart_rate ?? "—"} <span className="text-xs font-normal text-muted-foreground">bpm</span></p>
          {latest.hr?.source && <p className="text-[10px] text-muted-foreground truncate">{latest.hr.source}</p>}
        </div>
        <div className="rounded-xl bg-muted p-3">
          <p className="text-[11px] text-muted-foreground">Blood oxygen</p>
          <p className={cn("text-xl font-bold", latest.spo2?.spo2 ? spo2Tone(latest.spo2.spo2) : "text-foreground")}>{latest.spo2?.spo2 ?? "—"} <span className="text-xs font-normal text-muted-foreground">%</span></p>
        </div>
        <div className="rounded-xl bg-muted p-3">
          <p className="text-[11px] text-muted-foreground">Blood sugar</p>
          <p className="text-xl font-bold text-foreground">{latest.glu?.glucose_mgdl ?? "—"} <span className="text-xs font-normal text-muted-foreground">mg/dL</span></p>
        </div>
      </div>

      {bpChart.length > 1 && (
        <div className="mt-4 h-44">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={bpChart} margin={{ top: 5, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="d" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
              <YAxis domain={[50, "auto"]} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
              <Tooltip />
              <Line type="monotone" dataKey="sys" name="Top (systolic)" stroke="hsl(var(--scoring-poor))" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="dia" name="Bottom (diastolic)" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      </>}

      {isDay && recent.length === 0 && <p className="mt-2 text-xs text-muted-foreground">No readings for this day.</p>}
      {!isTrends && recent.length > 0 && (
        <ul className="mt-3 divide-y divide-border">
          {recent.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <div className="min-w-0">
                <p className="text-foreground truncate">
                  {[r.systolic && `${r.systolic}/${r.diastolic} mmHg`, r.heart_rate && `${r.heart_rate} bpm`, r.spo2 && `SpO₂ ${r.spo2}%`, r.glucose_mgdl && `${r.glucose_mgdl} mg/dL`].filter(Boolean).join(" · ")}
                </p>
                <p className="text-[11px] text-muted-foreground">{when(r.measured_at)}{r.source ? ` · ${r.source}` : ""}</p>
              </div>
              <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" aria-label="Delete reading" onClick={() => del.mutate(r.id)}><Trash2 className="h-4 w-4" /></Button>
            </li>
          ))}
        </ul>
      )}

      {!isDay && <p className="mt-2 text-[11px] text-muted-foreground">Heart rate syncs from your watch. Enter BP, oxygen and sugar from your cuff, oximeter or glucometer. Not a diagnosis — talk to your doctor about high readings.</p>}

      <ConsumerSheet open={open} onOpenChange={setOpen} title="Log vitals" icon={<HeartPulse className="h-5 w-5 text-primary" />}
        footer={<>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending}>Save</Button>
        </>}>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><Label>BP top (systolic)</Label><Input className="h-10" inputMode="numeric" placeholder="120" value={f.sys} onChange={(e) => setF({ ...f, sys: e.target.value })} /></div>
            <div><Label>BP bottom (diastolic)</Label><Input className="h-10" inputMode="numeric" placeholder="80" value={f.dia} onChange={(e) => setF({ ...f, dia: e.target.value })} /></div>
            <div><Label>Heart rate (bpm)</Label><Input className="h-10" inputMode="numeric" placeholder="72" value={f.hr} onChange={(e) => setF({ ...f, hr: e.target.value })} /></div>
            <div><Label>Blood oxygen (%)</Label><Input className="h-10" inputMode="numeric" placeholder="98" value={f.spo2} onChange={(e) => setF({ ...f, spo2: e.target.value })} /></div>
            <div><Label>Blood sugar (mg/dL)</Label><Input className="h-10" inputMode="numeric" placeholder="100" value={f.glu} onChange={(e) => setF({ ...f, glu: e.target.value })} /></div>
            <div><Label>When</Label><Input className="h-10" type="datetime-local" value={f.at} onChange={(e) => setF({ ...f, at: e.target.value })} /></div>
          </div>
          <p className="text-[11px] text-muted-foreground">Fill only what you measured. Leave “When” empty to use {day && day !== dayStr(new Date()) ? "the selected day" : "now"}.</p>
        </div>
      </ConsumerSheet>
    </section>
  );
}
