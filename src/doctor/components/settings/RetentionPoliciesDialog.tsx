import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

interface Policy { id: string; label: string | null; data_class: string; retention_days: number | null; notes: string | null }

const fmt = (d: number | null) => {
  if (!d) return "Kept indefinitely";
  if (d % 365 === 0) return `${d / 365} year${d === 365 ? "" : "s"}`;
  return `${d} days`;
};

/** AT-13: shows the platform data-retention rules (managed by Super Admin compliance). */
export function RetentionPoliciesDialog() {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Policy[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setRows(null);
    setError(null);
    supabase.from("data_retention_policies" as any)
      .select("id,label,data_class,retention_days,notes").eq("is_active", true).order("data_class")
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setError("Couldn't load retention rules. Please try again.");
        else setRows((data as any) || []);
      });
    return () => { cancelled = true; };
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline" size="sm">Manage Retention</Button></DialogTrigger>
      <DialogContent className="max-w-lg max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Data retention</DialogTitle>
          <DialogDescription>How long each kind of record is stored. Changes are made by the platform compliance team.</DialogDescription>
        </DialogHeader>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p>
          : rows === null ? <p className="text-sm text-muted-foreground">Loading…</p>
          : rows.length === 0 ? <p className="text-sm text-muted-foreground">No retention rules are set. Records are kept indefinitely.</p>
          : (
            <ul className="divide-y divide-border rounded-md border border-border">
              {rows.map((r) => (
                <li key={r.id} className="flex items-start justify-between gap-3 p-3 text-sm">
                  <div>
                    <p className="font-medium">{r.label || r.data_class.replace(/_/g, " ")}</p>
                    {r.notes && <p className="text-muted-foreground text-xs">{r.notes}</p>}
                  </div>
                  <span className="whitespace-nowrap text-muted-foreground">{fmt(r.retention_days)}</span>
                </li>
              ))}
            </ul>
          )}
      </DialogContent>
    </Dialog>
  );
}
