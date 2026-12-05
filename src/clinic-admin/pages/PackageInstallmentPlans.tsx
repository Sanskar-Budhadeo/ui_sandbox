import { useEffect, useState } from "react";
import { InstallmentRemindersList } from "@/shared/components/packages/InstallmentRemindersList";
import { supabase } from "@/integrations/supabase/client";
import { useClinic } from "@/hooks/useClinic";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CalendarClock, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

export interface InstallmentPlan {
  id: string;
  clinic_id: string;
  name: string;
  description: string | null;
  down_payment_type: "percent" | "amount";
  down_payment_value: number;
  num_installments: number;
  interval_days: number;
  processing_fee: number;
  min_package_amount: number;
  allow_staff_edit: boolean;
  package_ids: string[] | null;
  is_active: boolean;
}

const empty = (clinicId: string): Partial<InstallmentPlan> => ({
  clinic_id: clinicId, name: "", description: "", down_payment_type: "percent", down_payment_value: 25,
  num_installments: 3, interval_days: 30, processing_fee: 0, min_package_amount: 0,
  allow_staff_edit: true, package_ids: null, is_active: true,
});

export default function PackageInstallmentPlans() {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const [plans, setPlans] = useState<InstallmentPlan[]>([]);
  const [packages, setPackages] = useState<{ id: string; package_name: string }[]>([]);
  const [editing, setEditing] = useState<Partial<InstallmentPlan> | null>(null);
  const [saving, setSaving] = useState(false);
  const [isSuper, setIsSuper] = useState(false);
  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: ok } = await supabase.rpc("is_super_admin" as any, { _user_id: data.user.id });
      setIsSuper(!!ok);
    });
  }, []);

  const load = async () => {
    if (!clinicId) return;
    const [{ data: p }, { data: pk }] = await Promise.all([
      supabase.from("package_installment_plans" as any).select("*").or(`clinic_id.eq.${clinicId},is_global.eq.true`).order("created_at"),
      supabase.from("treatment_packages" as any).select("id, package_name").eq("clinic_id", clinicId).eq("is_active", true).order("package_name"),
    ]);
    setPlans((p as any) || []);
    setPackages((pk as any) || []);
  };
  useEffect(() => { load(); }, [clinicId]);

  const save = async () => {
    if (!editing || !clinicId) return;
    if (!editing.name?.trim()) { toast.error("Enter a plan name"); return; }
    if ((editing.num_installments || 0) < 1) { toast.error("At least 1 installment"); return; }
    setSaving(true);
    const { id, ...rest } = editing as any;
    const global = !!rest.is_global;
    const payload = { ...rest, is_global: global, clinic_id: global ? null : clinicId, package_ids: global ? null : rest.package_ids, updated_at: new Date().toISOString() };
    const { error } = id
      ? await supabase.from("package_installment_plans" as any).update(payload).eq("id", id)
      : await supabase.from("package_installment_plans" as any).insert(payload);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Installment plan saved");
    setEditing(null);
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this installment plan?")) return;
    const { error } = await supabase.from("package_installment_plans" as any).delete().eq("id", id);
    if (error) toast.error(error.message); else load();
  };

  const toggle = async (p: InstallmentPlan) => {
    await supabase.from("package_installment_plans" as any).update({ is_active: !p.is_active }).eq("id", p.id);
    load();
  };

  const set = (k: keyof InstallmentPlan, v: any) => setEditing((e) => ({ ...(e || {}), [k]: v }));
  const selectedPkgs = editing?.package_ids || [];

  return (
    <Card className="rounded-2xl">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2"><CalendarClock className="h-5 w-5 text-primary" /> Package Installment Plans</CardTitle>
        <Button onClick={() => clinicId && setEditing(empty(clinicId))}><Plus className="h-4 w-4 mr-1" /> New plan</Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {plans.length === 0 && <p className="text-sm text-muted-foreground">No installment plans yet. Create one so staff can offer EMI when selling packages.</p>}
        {plans.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-medium">{p.name}
                {(p as any).is_global && <Badge>Shared · all clinics</Badge>}
                {!p.is_active && <Badge variant="secondary">Inactive</Badge>}
                {p.allow_staff_edit && <Badge variant="outline">Editable at sale</Badge>}
              </div>
              <div className="text-xs text-muted-foreground">
                Down payment {p.down_payment_type === "percent" ? `${p.down_payment_value}%` : `₹${p.down_payment_value}`}
                {" · "}{p.num_installments} installment{p.num_installments > 1 ? "s" : ""} every {p.interval_days} days
                {p.processing_fee > 0 && ` · ₹${p.processing_fee} fee`}
                {p.min_package_amount > 0 && ` · min ₹${p.min_package_amount}`}
                {" · "}{p.package_ids?.length ? `${p.package_ids.length} package(s)` : "All packages"}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {(!(p as any).is_global || isSuper) ? (<>
              <Switch checked={p.is_active} onCheckedChange={() => toggle(p)} />
              <Button size="icon" variant="ghost" onClick={() => setEditing(p)}><Pencil className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" onClick={() => remove(p.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </>) : <span className="text-xs text-muted-foreground">Managed by Medikno admin</span>}
            </div>
          </div>
        ))}
        <InstallmentRemindersList clinicId={clinicId} />
      </CardContent>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing?.id ? "Edit" : "New"} installment plan</DialogTitle></DialogHeader>
          {editing && (
            <div className="space-y-3">
              <div className="space-y-1"><Label>Plan name *</Label><Input value={editing.name || ""} onChange={(e) => set("name", e.target.value)} placeholder="e.g. 3-month EMI" /></div>
              <div className="space-y-1"><Label>Description</Label><Textarea rows={2} value={editing.description || ""} onChange={(e) => set("description", e.target.value)} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1"><Label>Down payment type</Label>
                  <Select value={editing.down_payment_type} onValueChange={(v) => set("down_payment_type", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="percent">Percent of total</SelectItem><SelectItem value="amount">Fixed amount (₹)</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-1"><Label>Down payment</Label><Input type="number" min={0} value={editing.down_payment_value ?? 0} onChange={(e) => set("down_payment_value", Number(e.target.value) || 0)} /></div>
                <div className="space-y-1"><Label>Remaining installments</Label><Input type="number" min={1} max={36} value={editing.num_installments ?? 1} onChange={(e) => set("num_installments", Math.max(1, Number(e.target.value) || 1))} /></div>
                <div className="space-y-1"><Label>Gap between (days)</Label><Input type="number" min={1} value={editing.interval_days ?? 30} onChange={(e) => set("interval_days", Math.max(1, Number(e.target.value) || 1))} /></div>
                <div className="space-y-1"><Label>Processing fee (₹)</Label><Input type="number" min={0} value={editing.processing_fee ?? 0} onChange={(e) => set("processing_fee", Number(e.target.value) || 0)} /></div>
                <div className="space-y-1"><Label>Min package amount (₹)</Label><Input type="number" min={0} value={editing.min_package_amount ?? 0} onChange={(e) => set("min_package_amount", Number(e.target.value) || 0)} /></div>
              </div>
              {isSuper && (
                <div className="flex items-center justify-between rounded-md border p-2">
                  <div><Label>Share with all clinics</Label><p className="text-xs text-muted-foreground">One plan for every clinic's packages</p></div>
                  <Switch checked={!!(editing as any).is_global} onCheckedChange={(v) => set("is_global" as any, v)} />
                </div>
              )}
              <div className="flex items-center justify-between rounded-md border p-2">
                <Label className="text-sm">Staff can edit amounts & dates at sale</Label>
                <Switch checked={!!editing.allow_staff_edit} onCheckedChange={(v) => set("allow_staff_edit", v)} />
              </div>
              <div className="space-y-1">
                <Label>Applies to packages <span className="text-xs text-muted-foreground">(none selected = all)</span></Label>
                <div className="max-h-40 overflow-y-auto rounded-md border p-2 space-y-1">
                  {packages.map((pk) => (
                    <label key={pk.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={selectedPkgs.includes(pk.id)}
                        onChange={(e) => set("package_ids", e.target.checked ? [...selectedPkgs, pk.id] : selectedPkgs.filter((x) => x !== pk.id))} />
                      {pk.package_name}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>Save plan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
