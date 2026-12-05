import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { SellPackageDialog } from '@/shared/components/packages/SellPackageDialog';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Package } from 'lucide-react';

export interface PackageAttribution {
  doctorId?: string | null;
  therapistId?: string | null;
}

interface Props {
  patientId: string | null | undefined;
  selectedPackageId: string | null;
  onSelectedPackageChange: (id: string | null) => void;
  clinicId?: string | null;
  doctorId?: string | null;
  onPackageAttribution?: (attribution: PackageAttribution) => void;
}

export const ActivePackageRedeemSection: React.FC<Props> = ({
  patientId,
  selectedPackageId,
  onSelectedPackageChange,
  clinicId,
  doctorId,
  onPackageAttribution,
}) => {
  const qc = useQueryClient();
  const [selling, setSelling] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const sellForm = (
    <div className="space-y-2 rounded-md border border-border bg-background p-2">
      <p className="text-xs text-muted-foreground">
        The package is added only after the payment method and amount are confirmed. Then you can book the session.
      </p>
      <div className="flex gap-2 justify-end">
        <Button type="button" size="sm" variant="ghost" onClick={() => setSelling(false)}>Cancel</Button>
        <Button type="button" size="sm" disabled={!clinicId} onClick={() => setDialogOpen(true)}>Choose package & take payment</Button>
      </div>
      {clinicId && patientId && (
        <SellPackageDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          clinicId={clinicId}
          doctorId={doctorId || ''}
          preselectedPatientId={patientId}
          onSuccess={async (result) => {
            setDialogOpen(false); setSelling(false);
            await qc.invalidateQueries({ queryKey: ['active-patient-packages-for-booking', patientId] });
            const { data } = await supabase.from('patient_packages').select('id, doctor_id, therapist_id')
              .eq('patient_id', patientId).eq('clinic_id', clinicId).eq('status', 'active')
              .order('created_at', { ascending: false }).limit(1).maybeSingle();
            const pkgId = result?.patientPackageId || data?.id;
            const docId = result?.doctorId || data?.doctor_id;
            const thId = result?.therapistId || data?.therapist_id;
            if (pkgId) onSelectedPackageChange(pkgId);
            if (docId || thId) {
              onPackageAttribution?.({ doctorId: docId, therapistId: thId });
            }
            toast.success('Package paid and added — you can now book the session');
          }}
        />
      )}
    </div>
  );
  const { data: packages = [] } = useQuery({
    queryKey: ['active-patient-packages-for-booking', patientId, clinicId],
    enabled: !!patientId && !!clinicId,
    queryFn: async () => {
      const today = new Date().toISOString().slice(0, 10);
      const { data, error } = await supabase
        .from('patient_packages')
        .select('id, doctor_id, therapist_id, total_sessions, sessions_used, sessions_remaining, valid_until, purchase_price, invoice_id, treatment_packages(package_name), invoices(payment_status, paid_amount, balance_amount, total_amount)')
        .eq('patient_id', patientId!)
        .eq('clinic_id', clinicId!)
        .eq('status', 'active')
        .gt('sessions_remaining', 0)
        .or(`valid_until.is.null,valid_until.gte.${today}`)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  // Clear selection when patient changes / no packages
  useEffect(() => {
    if (!packages.find((p) => p.id === selectedPackageId)) {
      onSelectedPackageChange(null);
    }
  }, [packages, selectedPackageId, onSelectedPackageChange]);

  // Never keep an unpaid package selected for redemption
  useEffect(() => {
    const sel: any = packages.find((p: any) => p.id === selectedPackageId);
    if (!sel) return;
    const price = Number(sel.purchase_price || 0);
    const paid = Number(sel.invoices?.paid_amount || 0);
    if (price > 0 && sel.invoice_id && !(sel.invoices && paid > 0)) onSelectedPackageChange(null);
  }, [packages, selectedPackageId, onSelectedPackageChange]);

  if (!patientId) return null;
  if (packages.length === 0) {
    return (
      <div className="rounded-lg border border-border p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-medium text-foreground"><Package className="h-4 w-4 text-primary" />Package</span>
          {!selling && <Button type="button" size="sm" variant="outline" onClick={() => setSelling(true)}>Sell a package</Button>}
        </div>
        {selling && sellForm}
      </div>
    );
  }

  const active: any = packages.find((p) => p.id === selectedPackageId) || packages[0];
  const checked = !!selectedPackageId;
  const inv: any = active?.invoices;
  const price = Number(active?.purchase_price || 0);
  const paid = Number(inv?.paid_amount || 0);
  const balance = !active?.invoice_id ? 0 : inv ? Number(inv.balance_amount ?? Math.max(Number(inv.total_amount || 0) - paid, 0)) : price;
  // Booking against a package is allowed only once its payment has been taken
  const legacyUnlinked = !active?.invoice_id; // sold before invoice linking existed — treat as paid
  const paymentConfirmed = price <= 0 || legacyUnlinked || (!!inv && paid > 0);

  return (
    <div className="rounded-lg border border-scoring-excellent/30 bg-scoring-excellent/10 p-3 space-y-2">
      <div className="flex items-center gap-2 text-sm font-medium text-foreground">
        <Package className="h-4 w-4 text-scoring-excellent" />
        Active package available
      </div>

      {packages.length > 1 ? (
        <Select
          value={selectedPackageId || active.id}
          onValueChange={(v) => {
            onSelectedPackageChange(v);
            const found: any = packages.find((p: any) => p.id === v);
            if (found && (found.doctor_id || found.therapist_id)) {
              onPackageAttribution?.({ doctorId: found.doctor_id, therapistId: found.therapist_id });
            }
          }}
        >
          <SelectTrigger className="h-9 bg-background">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {packages.map((p: any) => (
              <SelectItem key={p.id} value={p.id}>
                {p.treatment_packages?.package_name || 'Package'} — {p.sessions_remaining}/{p.total_sessions} left
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <p className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{active.treatment_packages?.package_name || 'Package'}</span>{' '}
          — {active.sessions_used} of {active.total_sessions} used, {active.sessions_remaining} remaining
        </p>
      )}

      <label className="flex items-center gap-2 text-sm cursor-pointer">
        <Checkbox
          checked={checked}
          disabled={!paymentConfirmed}
          onCheckedChange={(c) => {
            onSelectedPackageChange(c ? active.id : null);
            if (c && active && (active.doctor_id || active.therapist_id)) {
              onPackageAttribution?.({ doctorId: active.doctor_id, therapistId: active.therapist_id });
            }
          }}
        />
        <span>Redeem 1 session for this appointment</span>
      </label>
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        {paymentConfirmed ? (
          <span className="rounded-full border border-scoring-excellent/30 bg-scoring-excellent/10 px-2 py-0.5 text-scoring-excellent">
            {balance > 0 ? `Part paid · ₹${balance.toLocaleString('en-IN')} pending` : 'Paid'}
          </span>
        ) : (
          <span className="rounded-full border border-scoring-poor/30 bg-scoring-poor/10 px-2 py-0.5 text-scoring-poor">
            Payment not taken — collect payment for this package before booking
          </span>
        )}
      </div>

      {selling ? sellForm : (
        <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setSelling(true)}>+ Sell another package</Button>
      )}

      {checked && (
        <p className="text-[11px] text-muted-foreground pl-6">
          Billing covered by package — no separate invoice will be created. Service list is limited to procedures included in this package.
        </p>
      )}
    </div>
  );
};
