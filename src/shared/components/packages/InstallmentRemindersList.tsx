import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BellRing, Check } from "lucide-react";
import { format, parseISO } from "date-fns";

export function InstallmentRemindersList({ clinicId }: { clinicId?: string }) {
  const [rows, setRows] = useState<any[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});

  const load = async () => {
    if (!clinicId) return;
    const { data } = await supabase
      .from("installment_reminders" as any)
      .select("*")
      .eq("clinic_id", clinicId)
      .eq("is_read", false)
      .order("due_date");
    const list = (data as any[]) || [];
    setRows(list);
    const ids = [...new Set(list.map((r) => r.patient_id))];
    if (ids.length) {
      const { data: p } = await supabase.from("profiles").select("id, full_name").in("id", ids);
      const m: Record<string, string> = {};
      (p || []).forEach((x: any) => (m[x.id] = x.full_name));
      setNames(m);
    }
  };
  useEffect(() => { load(); }, [clinicId]);

  const markRead = async (id: string) => {
    await supabase.from("installment_reminders" as any).update({ is_read: true }).eq("id", id);
    load();
  };

  return (
    <div className="mt-6 space-y-2">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <BellRing className="h-4 w-4 text-primary" /> Installment reminders
        {rows.length > 0 && <Badge variant="destructive">{rows.length}</Badge>}
      </h3>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">No due or overdue installments. Checked every morning.</p>
      ) : rows.map((r) => (
        <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg border p-2 text-sm">
          <div className="min-w-0">
            <p className="font-medium truncate">{names[r.patient_id] || "Patient"}</p>
            <p className="text-xs text-muted-foreground">
              ₹{Number(r.amount).toLocaleString("en-IN")} · due {format(parseISO(r.due_date), "d MMM yyyy")}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={r.kind === "overdue" ? "destructive" : "secondary"}>{r.kind === "overdue" ? "Overdue" : "Due soon"}</Badge>
            <Button size="icon" variant="ghost" onClick={() => markRead(r.id)} aria-label="Mark as seen"><Check className="h-4 w-4" /></Button>
          </div>
        </div>
      ))}
    </div>
  );
}
