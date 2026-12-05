import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string;
  /** Called with the new package id once saved. */
  onCreated: (packageId: string) => void;
}

/** KAN-63: create a simple package without leaving the Sell Package screen. */
export function QuickCreatePackageDialog({ open, onOpenChange, clinicId, onCreated }: Props) {
  const [procedures, setProcedures] = useState<{ id: string; procedure_name: string; base_price: number | null }[]>([]);
  const [name, setName] = useState("");
  const [procedureId, setProcedureId] = useState("");
  const [sessions, setSessions] = useState(6);
  const [price, setPrice] = useState<number>(0);
  const [mrp, setMrp] = useState<number>(0);
  const [validity, setValidity] = useState(180);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(""); setProcedureId(""); setSessions(6); setPrice(0); setMrp(0); setValidity(180);
    (supabase.from("clinic_procedures" as any)
      .select("id, procedure_name, base_price")
      .eq("clinic_id", clinicId)
      .eq("is_active", true)
      .order("procedure_name") as any)
      .then(({ data }: any) => setProcedures(data || []));
  }, [open, clinicId]);

  const proc = procedures.find((p) => p.id === procedureId);

  useEffect(() => {
    if (!proc) return;
    const full = Number(proc.base_price || 0) * sessions;
    setMrp(full);
    setPrice((p) => (p ? p : full));
    if (!name) setName(`${proc.procedure_name} × ${sessions}`);
  }, [procedureId, sessions]);

  const save = async () => {
    if (!name.trim() || !proc || sessions < 1 || price <= 0) {
      toast.error("Add a name, a service, sessions and a price");
      return;
    }
    setSaving(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const perSession = Math.round((price / sessions) * 100) / 100;
      const { data, error } = await supabase
        .from("treatment_packages" as any)
        .insert({
          clinic_id: clinicId,
          doctor_id: auth.user?.id,
          package_name: name.trim(),
          package_category: "General",
          total_sessions: sessions,
          mrp: mrp || price,
          selling_price: price,
          validity_days: validity,
          is_active: true,
          included_procedures: [{
            procedure_id: proc.id,
            procedure_name: proc.procedure_name,
            sessions,
            price_per_session: perSession,
            total: price,
          }],
          group_mode: "services",
          service_groups: [],
        } as any)
        .select("id")
        .single();
      if (error) throw error;
      toast.success("Package created");
      onCreated((data as any).id);
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e?.message || "Could not create the package");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New package</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label>Service *</Label>
            <Select value={procedureId} onValueChange={setProcedureId}>
              <SelectTrigger><SelectValue placeholder="Choose a service" /></SelectTrigger>
              <SelectContent>
                {procedures.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.procedure_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Package name *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Laser hair removal × 6" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Sessions *</Label>
              <Input type="number" min={1} value={sessions} onChange={(e) => setSessions(Math.max(1, Number(e.target.value) || 1))} />
            </div>
            <div className="space-y-1">
              <Label>Valid for (days)</Label>
              <Input type="number" min={1} value={validity} onChange={(e) => setValidity(Math.max(1, Number(e.target.value) || 1))} />
            </div>
            <div className="space-y-1">
              <Label>MRP (₹)</Label>
              <Input type="number" min={0} value={mrp} onChange={(e) => setMrp(Number(e.target.value) || 0)} />
            </div>
            <div className="space-y-1">
              <Label>Package price (₹) *</Label>
              <Input type="number" min={0} value={price} onChange={(e) => setPrice(Number(e.target.value) || 0)} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            For more services, tax settings or reminders, edit this package later in Packages.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Create package
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
