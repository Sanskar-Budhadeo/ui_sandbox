import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { invalidateClinicState } from "@/lib/clinicStateInvalidation";
import {
  CHECKIN_STEP_LABELS, DEFAULT_CHECKIN_CONFIG, loadCheckInConfig, saveCheckInConfig,
  type CheckInStepKey, type ProcedureCheckInConfig,
} from "@/lib/procedureCheckInConfig";

export default function ProcedureCheckInSettingsCard({ clinicId }: { clinicId: string | null }) {
  const queryClient = useQueryClient();
  const [cfg, setCfg] = useState<ProcedureCheckInConfig>(DEFAULT_CHECKIN_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!clinicId) return;
    setLoading(true);
    loadCheckInConfig(clinicId).then(setCfg).finally(() => setLoading(false));
  }, [clinicId]);

  const toggle = (k: CheckInStepKey, v: boolean) => setCfg((c) => ({ ...c, steps: { ...c.steps, [k]: v } }));

  const save = async () => {
    if (!clinicId) return;
    setSaving(true);
    try {
      await saveCheckInConfig(clinicId, cfg);
      await invalidateClinicState(queryClient, clinicId);
      toast.success("Check-in steps saved");
    }
    catch (e: any) { toast.error("Could not save", { description: e?.message }); }
    finally { setSaving(false); }
  };

  return (
    <Card className="rounded-xl border-stone-200 shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
      <CardHeader>
        <CardTitle className="text-base">Procedure / package check-in steps</CardTitle>
        <CardDescription>Tick the steps staff must go through when checking in a procedure or package session. The final Check-in step is always shown.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <div className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>
        ) : (
          <>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {(Object.keys(CHECKIN_STEP_LABELS) as CheckInStepKey[]).map((k) => (
                <label key={k} className="flex items-start gap-3 rounded-xl border border-stone-200 bg-[#FCFCFB] p-3 cursor-pointer hover:border-stone-400 transition-colors">
                  <Checkbox checked={cfg.steps[k]} onCheckedChange={(v) => toggle(k, !!v)} className="mt-0.5 shrink-0" />
                  <span>
                    <span className="block text-sm font-medium text-slate-900">{CHECKIN_STEP_LABELS[k].label}</span>
                    <span className="block text-xs text-stone-600">{CHECKIN_STEP_LABELS[k].hint}</span>
                  </span>
                </label>
              ))}
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#FCFCFB] p-3.5">
              <div>
                <p className="text-sm font-medium text-slate-900">Vitals step is optional</p>
                <p className="text-xs text-stone-600">When on, staff see a "Skip vitals" button during check-in instead of being forced to record BP and pulse. Default: off.</p>
              </div>
              <Switch
                checked={!!cfg.vitals_optional}
                disabled={!cfg.steps.vitals}
                onCheckedChange={(v) => setCfg((c) => ({ ...c, vitals_optional: v }))}
                className="shrink-0"
              />
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#FCFCFB] p-3.5">
              <div>
                <p className="text-sm font-medium text-slate-900">Block procedure without signed consent</p>
                <p className="text-xs text-stone-600">When on, staff can't continue if the procedure has no consent form or the patient hasn't signed. Default: off.</p>
              </div>
              <Switch
                checked={cfg.block_without_consent}
                disabled={!cfg.steps.consent}
                onCheckedChange={(v) => setCfg((c) => ({ ...c, block_without_consent: v }))}
                className="shrink-0"
              />
            </div>
          </>
        )}
      </CardContent>
      {!loading && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-[#FEFEFD] px-6 py-3.5">
          <p className="text-xs text-stone-600">Applies check-in requirements across clinic check-in screens.</p>
          <Button onClick={save} disabled={saving || !clinicId} className="bg-slate-900 hover:bg-slate-800 text-white">
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}Save Changes
          </Button>
        </div>
      )}
    </Card>
  );
}
