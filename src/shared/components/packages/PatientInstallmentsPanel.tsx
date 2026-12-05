import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
// Tables below are not all in generated types; use an untyped client for these reads.
const db = supabase as any;
import { Badge } from "@/components/ui/badge";
import { CalendarClock } from "lucide-react";
import { format, parseISO } from "date-fns";

export interface PatientInstallmentsPanelProps {
  patientId?: string;
  appointmentId?: string;
  patientPackageId?: string;
  invoiceId?: string;
}

/**
 * Installment schedule for the patient's current package, shown on the calendar appointment card.
 * Only displays the active/current package for this appointment, never the full history of completed packages.
 */
export function PatientInstallmentsPanel({
  patientId,
  appointmentId,
  patientPackageId,
  invoiceId,
}: PatientInstallmentsPanelProps) {
  const [rows, setRows] = useState<any[]>([]);
  const [plans, setPlans] = useState<Record<string, string>>({});
  const [pkg, setPkg] = useState<{ id: string; name: string; date: string } | null>(null);

  useEffect(() => {
    if (!patientId) return;
    let cancelled = false;

    (async () => {
      // 1. Resolve which patient_package is the current one for this appointment / patient
      let targetPkgId = patientPackageId;

      // Check appointment link via package_session_usage
      if (!targetPkgId && appointmentId) {
        try {
          const { data: usage } = await db
            .from("package_session_usage" as any)
            .select("patient_package_id")
            .eq("appointment_id", appointmentId)
            .neq("status", "cancelled")
            .limit(1)
            .maybeSingle();
          if (usage?.patient_package_id) {
            targetPkgId = usage.patient_package_id;
          }
        } catch (e) {
          console.warn("Failed resolving package session usage:", e);
        }
      }

      // Check invoice link if provided
      if (!targetPkgId && invoiceId) {
        try {
          const { data: pkgByInv } = await db
            .from("patient_packages" as any)
            .select("id, status")
            .eq("invoice_id", invoiceId)
            .eq("patient_id", patientId)
            .limit(1)
            .maybeSingle();
          if (pkgByInv?.id && pkgByInv.status !== "completed" && pkgByInv.status !== "cancelled") {
            targetPkgId = pkgByInv.id;
          }
        } catch (e) {
          console.warn("Failed resolving package by invoice:", e);
        }
      }

      // If still not identified, pick the current active package for this patient (most recent active, never completed)
      if (!targetPkgId) {
        try {
          const { data: activePkgs } = await db
            .from("patient_packages" as any)
            .select("id, status, created_at")
            .eq("patient_id", patientId)
            .in("status", ["active", "in_progress", "pending"])
            .order("created_at", { ascending: false })
            .limit(1);
          if (activePkgs && activePkgs.length > 0) {
            targetPkgId = activePkgs[0].id;
          }
        } catch (e) {
          console.warn("Failed resolving active patient package:", e);
        }
      }

      if (!targetPkgId) {
        if (!cancelled) setRows([]);
        return;
      }

      // 2. Fetch package info & ensure it's not completed / cancelled / expired
      const { data: pp } = await db
        .from("patient_packages" as any)
        .select("id, created_at, status, treatment_packages(name)")
        .eq("id", targetPkgId)
        .maybeSingle();

      if (!pp || pp.status === "completed" || pp.status === "cancelled" || pp.status === "expired") {
        if (!cancelled) setRows([]);
        return;
      }

      if (cancelled) return;
      setPkg({
        id: pp.id,
        name: pp.treatment_packages?.name || "",
        date: pp.created_at,
      });

      // 3. Fetch ONLY the installments for this current package
      const { data: instData } = await db
        .from("patient_package_installments" as any)
        .select("id, patient_package_id, plan_id, installment_no, due_date, amount, paid_amount, status")
        .eq("patient_package_id", targetPkgId)
        .order("installment_no");

      if (cancelled) return;
      const list = (instData as any[]) || [];
      setRows(list);

      // 4. Fetch plan name if exists
      const planIds = [...new Set(list.map((r) => r.plan_id).filter(Boolean))];
      if (planIds.length) {
        const { data: p } = await db
          .from("package_installment_plans" as any)
          .select("id, name")
          .in("id", planIds);
        if (!cancelled && p) {
          const m: Record<string, string> = {};
          p.forEach((x: any) => (m[x.id] = x.name));
          setPlans(m);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [patientId, appointmentId, patientPackageId, invoiceId]);

  if (!rows.length || !pkg) return null;
  const today = new Date().toISOString().slice(0, 10);
  const due = rows.reduce((t, r) => t + Math.max(0, Number(r.amount) - Number(r.paid_amount)), 0);

  return (
    <div className="rounded-xl border bg-muted/30 p-3 space-y-3">
      <p className="flex items-center gap-2 text-xs font-semibold">
        <CalendarClock className="h-4 w-4 text-primary" /> Installment plan
      </p>
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <span className="font-medium">
            {pkg.name ? `${pkg.name} · ` : ""}
            {(rows[0]?.plan_id && plans[rows[0].plan_id]) || "Custom EMI"}
            {pkg.date && (
              <span className="ml-1 font-normal text-muted-foreground">
                (sold {format(parseISO(pkg.date), "d MMM, h:mm a")})
              </span>
            )}
          </span>
          <span className={due > 0 ? "text-destructive font-semibold" : "text-muted-foreground"}>
            {due > 0 ? `₹${due.toLocaleString("en-IN")} remaining` : "Fully paid"}
          </span>
        </div>
        {rows.map((r) => {
          const paid = Number(r.paid_amount) >= Number(r.amount);
          const overdue = !paid && r.due_date < today;
          return (
            <div key={r.id} className="flex items-center justify-between text-[11px]">
              <span>
                {r.installment_no === 1 ? "Down payment" : `Installment ${r.installment_no - 1}`} ·{" "}
                {format(parseISO(r.due_date), "d MMM")}
              </span>
              <span className="flex items-center gap-2">
                ₹{Number(r.amount).toLocaleString("en-IN")}
                <Badge
                  variant={paid ? "secondary" : overdue ? "destructive" : "outline"}
                  className="h-4 px-1.5 text-[10px]"
                >
                  {paid ? "Paid" : overdue ? "Overdue" : "Due"}
                </Badge>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
