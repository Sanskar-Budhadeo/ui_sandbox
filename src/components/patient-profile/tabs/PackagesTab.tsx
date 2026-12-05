import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Ticket, History, Plus, CheckCircle2, FileText, Zap, Calendar, Loader2, FileSignature, Clock } from 'lucide-react';
import { PackageConsentViewerDialog } from '@/components/packages/PackageConsentViewerDialog';
import { cn } from '@/lib/utils';
import { printHtmlDocument } from '@/utils/printHtmlDocument';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { loadClinicDoctors } from '@/lib/clinicDoctors';
import { computeProcedureUsageCounts, resolveFastRedeemProcedure } from '@/lib/packages/packageUsage';
import EntityDetailSheet from '../EntityDetailSheet';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { SellPackageDialog } from '@/doctor/components/packages/SellPackageDialog';
import { ZenotiStyleBookingForm } from '@/components/appointments/ZenotiStyleBookingForm';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface Props { patientId: string; appointmentId?: string | null; }

// ============ Shared hook: included items for a package ============
// Reads from treatment_packages.included_procedures JSONB (source of truth from package editor).
const usePackageItems = (packageId?: string | null, enabled = true) =>
  useQuery({
    queryKey: ['package-items', packageId],
    enabled: !!packageId && enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('treatment_packages')
        .select('included_procedures')
        .eq('id', packageId!)
        .maybeSingle();
      if (error) throw error;
      const arr = Array.isArray((data as any)?.included_procedures) ? (data as any).included_procedures : [];
      return arr.map((p: any, idx: number) => ({
        id: p.procedure_id || `idx-${idx}`,
        procedure_id: p.procedure_id,
        sessions: Number(p.sessions) || 1,
        clinic_procedures: {
          id: p.procedure_id,
          name: p.procedure_name || 'Procedure',
        },
      }));
    },
  });

// Compact preview line shown on each package card
const IncludedPreview: React.FC<{ packageId?: string | null }> = ({ packageId }) => {
  const { data: items = [], isLoading } = usePackageItems(packageId);
  if (isLoading || items.length === 0) return null;
  const names = items.map((i: any) => i.clinic_procedures?.name).filter(Boolean);
  if (names.length === 0) return null;
  const shown = names.slice(0, 2).join(', ');
  const more = names.length > 2 ? ` +${names.length - 2} more` : '';
  return (
    <p className="text-xs text-muted-foreground mt-1 truncate">
      <span className="font-medium text-foreground/70">Includes:</span> {shown}{more}
    </p>
  );
};

// Full "Included services" section rendered inside the detail dialog
const IncludedServicesSection: React.FC<{ packageId?: string | null }> = ({ packageId }) => {
  const { data: items = [], isLoading } = usePackageItems(packageId);
  return (
    <div className="mt-4 pt-4 border-t border-border">
      <h4 className="text-sm font-semibold mb-2">Included services</h4>
      {isLoading && <p className="text-xs text-muted-foreground">Loading…</p>}
      {!isLoading && items.length === 0 && (
        <p className="text-xs text-muted-foreground">
          No specific services defined for this package — sessions can be redeemed against any procedure.
        </p>
      )}
      {!isLoading && items.length > 0 && (
        <ul className="space-y-1.5">
          {items.map((it: any) => (
            <li key={it.id} className="flex items-center justify-between gap-2 text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="h-3.5 w-3.5 text-scoring-excellent shrink-0" />
                <span className="truncate">{it.clinic_procedures?.name || 'Procedure'}</span>
              </div>
              {it.sessions > 1 && (
                <span className="text-[11px] text-muted-foreground">× {it.sessions}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};


// ============ Inline Redeem Session Dialog (with booking) ============
export const RedeemSessionDialog: React.FC<{
  pkg: any;
  patientId: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onDone: () => void;
}> = ({ pkg, patientId, open, onOpenChange, onDone }) => {
  const qc = useQueryClient();
  const { clinicId } = useClinicAdminAuth();
  const { data: items = [] } = usePackageItems(pkg?.package_id_ref, open);

  const { data: usage = [] } = useQuery({
    queryKey: ['pkg-usage-by-proc', pkg?.id],
    enabled: open && !!pkg?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('package_session_usage')
        .select('procedure_id, procedure_name')
        .eq('patient_package_id', pkg.id);
      if (error) throw error;
      return data || [];
    },
  });

  const { data: patient } = useQuery({
    queryKey: ['patient-mini-for-redeem', patientId],
    enabled: open && !!patientId,
    queryFn: async () => {
      const { data } = await supabase
        .from('profiles')
        .select('id, full_name, phone, email, gender')
        .eq('id', patientId)
        .maybeSingle();
      return data;
    },
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['redeem-branches', clinicId],
    enabled: open && !!clinicId,
    queryFn: async () => {
      const { data } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .eq('clinic_id', clinicId!)
        .order('branch_name');
      return data || [];
    },
  });

  const [selectedBranch, setSelectedBranch] = React.useState<string>('');
  React.useEffect(() => {
    if (!selectedBranch && branches.length > 0) setSelectedBranch((branches[0] as any).id);
  }, [branches, selectedBranch]);

  const { data: practitioners = [], isLoading: loadingPractitioners } = useQuery({
    queryKey: ['redeem-practitioners', clinicId],
    enabled: open && !!clinicId,
    queryFn: async () => {
      const docs = await loadClinicDoctors(clinicId);
      return docs.map((d) => ({
        id: d.user_id,
        name: d.full_name,
      }));
    },
  });

  const { data: rooms = [] } = useQuery({
    queryKey: ['redeem-rooms', clinicId, selectedBranch],
    enabled: open && !!clinicId,
    queryFn: async () => {
      let q = supabase
        .from('clinic_resources')
        .select('id, resource_name, resource_type')
        .eq('clinic_id', clinicId!)
        .eq('resource_type', 'room')
        .eq('is_available', true);
      if (selectedBranch) q = q.or(`branch_id.eq.${selectedBranch},branch_id.is.null`);
      const { data } = await q;
      return data || [];
    },
  });

  const [redeemMode, setRedeemMode] = React.useState<'fast' | 'schedule'>('fast');
  const [selectedProcId, setSelectedProcId] = React.useState<string>('');
  const [selectedPractitioner, setSelectedPractitioner] = React.useState<string>('');
  const [selectedRoom, setSelectedRoom] = React.useState<string>('');
  const [fastNotes, setFastNotes] = React.useState<string>('');
  const [submittingFast, setSubmittingFast] = React.useState(false);

  const usedByProc = React.useMemo(
    () => computeProcedureUsageCounts(items, usage),
    [items, usage],
  );

  const allExhausted =
    items.length > 0 && items.every((it: any) => (usedByProc.get(it.procedure_id) || 0) >= (it.sessions || 1));
  const noSessionsLeft = (pkg?.sessions_remaining ?? 0) <= 0;

  const allowedProcedureIds = React.useMemo(
    () =>
      items
        .filter((it: any) => (usedByProc.get(it.procedure_id) || 0) < (it.sessions || 1))
        .map((it: any) => it.procedure_id)
        .filter(Boolean),
    [items, usedByProc],
  );

  React.useEffect(() => {
    if (allowedProcedureIds.length > 0 && !selectedProcId) {
      setSelectedProcId(allowedProcedureIds[0]);
    }
  }, [allowedProcedureIds, selectedProcId]);

  React.useEffect(() => {
    if (practitioners.length > 0 && !selectedPractitioner) {
      setSelectedPractitioner(practitioners[0].id);
    }
  }, [practitioners, selectedPractitioner]);

  React.useEffect(() => {
    if (rooms.length > 0 && !selectedRoom) {
      const procRoom = rooms.find((r: any) => /procedure|treatment/i.test(r.resource_name)) || rooms[0];
      setSelectedRoom(procRoom.id);
    }
  }, [rooms, selectedRoom]);

  const handleFastTrackRedeem = async () => {
    if (!clinicId || !patientId || !pkg?.id) return;
    if (!selectedPractitioner) {
      toast.error('Please select a treating practitioner before redeeming.');
      return;
    }
    if (items.length > 0 && !selectedProcId) {
      toast.error('Please select a procedure to redeem.');
      return;
    }
    setSubmittingFast(true);
    try {
      const chosenItem = items.find((it: any) => it.procedure_id === selectedProcId);
      const chosenProcName = chosenItem?.clinic_procedures?.name || pkg?.package_name || 'Package Procedure';
      const now = new Date().toISOString();

      // 1. Create walk-in appointment marked as checked_in
      const apptRow: any = {
          clinic_id: clinicId,
          patient_id: patientId,
          branch_id: selectedBranch || null,
          doctor_id: selectedPractitioner,
          resource_id: selectedRoom || null,
          appointment_date: now,
          appointment_type: 'procedure',
          visit_type: 'procedure',
          status: 'checked_in',
          payment_status: 'package_covered',
          notes: fastNotes || `Walk-in fast-track redemption for ${pkg.package_name}`,
        };
      let { data: appt, error: apptErr } = await supabase.from('appointments').insert(apptRow).select('id').single();
      if (apptErr && /Room already (booked|reserved)/i.test(apptErr.message || '') &&
          window.confirm('This room is already booked at this time. Book anyway with overlap?')) {
        ({ data: appt, error: apptErr } = await supabase.from('appointments').insert({ ...apptRow, room_overlap_confirmed: true }).select('id').single());
      }

      if (apptErr) throw apptErr;

      // 2. Insert service line
      await supabase.from('appointment_services').insert({
        appointment_id: appt.id,
        procedure_id: selectedProcId || null,
        service_name: chosenProcName,
        duration_minutes: 30,
        price: 0,
      });

      // 3. Atomically record package session
      const { error: rpcErr } = await supabase.rpc('record_package_session', {
        p_patient_package_id: pkg.id,
        p_procedure_id: selectedProcId || null,
        p_procedure_name: chosenProcName,
        p_performed_by: selectedPractitioner || null,
        p_session_notes: fastNotes || `Fast-track walk-in redemption`,
        p_appointment_id: appt.id,
      });
      if (rpcErr) throw rpcErr;

      qc.invalidateQueries({ queryKey: ['patient-packages-tab', patientId, clinicId] });
      qc.invalidateQueries({ queryKey: ['package-session-usage'] });
      qc.invalidateQueries({ queryKey: ['pkg-usage-by-proc', pkg?.id] });
      toast.success('Session redeemed and patient checked in successfully!');
      onDone();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message || 'Fast-track redemption failed');
    } finally {
      setSubmittingFast(false);
    }
  };


  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Redeem session — {pkg?.package_name}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            {pkg?.sessions_remaining ?? '—'} of {pkg?.total_sessions ?? '—'} sessions remaining
          </p>

          {/* Per-procedure usage breakdown */}
          <div className="rounded-lg border bg-muted/30 p-3">
            <p className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground mb-2">
              Included services & usage
            </p>
            {items.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No specific procedures defined — sessions can be redeemed against any procedure.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {items.map((it: any) => {
                  const cap = it.sessions || 1;
                  const used = usedByProc.get(it.procedure_id) || 0;
                  const exhausted = used >= cap;
                  return (
                    <li key={it.id} className="flex items-center justify-between text-sm">
                      <span className={exhausted ? 'text-muted-foreground line-through' : ''}>
                        {it.clinic_procedures?.name || 'Procedure'}
                      </span>
                      <span className={`text-xs ${exhausted ? 'text-scoring-critical' : 'text-muted-foreground'}`}>
                        {used}/{cap}{exhausted ? ' · fully redeemed' : ''}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            {(allExhausted || noSessionsLeft) && (
              <p className="mt-2 text-xs text-scoring-critical font-medium">
                No sessions available — {noSessionsLeft ? 'this package is fully used.' : 'all included procedures have been fully redeemed.'}
              </p>
            )}
          </div>

          {/* Mode Switcher Tabs */}
          {!allExhausted && !noSessionsLeft && (
            <div className="flex border-b border-border">
              <button
                type="button"
                onClick={() => setRedeemMode('fast')}
                className={cn(
                  'flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 transition-colors',
                  redeemMode === 'fast'
                    ? 'border-primary text-primary bg-primary/5'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                <Zap className="h-4 w-4 text-amber-500" /> Fast-Track Walk-in Redeem
              </button>
              <button
                type="button"
                onClick={() => setRedeemMode('schedule')}
                className={cn(
                  'flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 transition-colors',
                  redeemMode === 'schedule'
                    ? 'border-primary text-primary bg-primary/5'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                <Calendar className="h-4 w-4" /> Schedule for Future Date
              </button>
            </div>
          )}

          {/* Fast-Track Mode */}
          {!allExhausted && !noSessionsLeft && redeemMode === 'fast' && (
            <div className="space-y-4 rounded-lg border p-4 bg-card">
              {/* Procedure chips */}
              {items.length > 0 && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Select Procedure to Redeem</Label>
                  <div className="flex flex-wrap gap-2">
                    {items.map((it: any) => {
                      const cap = it.sessions || 1;
                      const used = usedByProc.get(it.procedure_id) || 0;
                      const exhausted = used >= cap;
                      const isSelected = selectedProcId === it.procedure_id;
                      return (
                        <button
                          key={it.id}
                          type="button"
                          disabled={exhausted}
                          onClick={() => setSelectedProcId(it.procedure_id)}
                          className={cn(
                            'px-3 py-1.5 rounded-full text-xs font-medium border transition-all flex items-center gap-1.5',
                            exhausted
                              ? 'opacity-40 cursor-not-allowed bg-muted text-muted-foreground'
                              : isSelected
                              ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                              : 'bg-background hover:bg-muted text-foreground'
                          )}
                        >
                          {it.clinic_procedures?.name || 'Procedure'}
                          <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full', isSelected ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                            {used}/{cap}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Branch, Practitioner, Room grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {branches.length > 1 && (
                  <div>
                    <Label className="text-xs">Branch</Label>
                    <Select value={selectedBranch} onValueChange={setSelectedBranch}>
                      <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue placeholder="Branch" /></SelectTrigger>
                      <SelectContent>
                        {branches.map((b: any) => (
                          <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div>
                  <Label className="text-xs">
                    Treating Practitioner <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={selectedPractitioner}
                    onValueChange={setSelectedPractitioner}
                    disabled={loadingPractitioners || practitioners.length === 0}
                  >
                    <SelectTrigger className="mt-1 h-8 text-xs">
                      <SelectValue
                        placeholder={
                          loadingPractitioners
                            ? 'Loading practitioners...'
                            : practitioners.length === 0
                            ? 'No practitioners available'
                            : 'Select Doctor'
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {practitioners.map((p: any) => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {!loadingPractitioners && practitioners.length === 0 && (
                    <p className="mt-1 text-[11px] text-destructive">
                      No treating practitioners found for this clinic. Add a doctor in Users / Staff first.
                    </p>
                  )}
                </div>

                <div>
                  <Label className="text-xs">Treatment Room</Label>
                  <Select value={selectedRoom} onValueChange={setSelectedRoom}>
                    <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue placeholder="Select Room" /></SelectTrigger>
                    <SelectContent>
                      {rooms.map((r: any) => (
                        <SelectItem key={r.id} value={r.id}>{r.resource_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label className="text-xs">Session Notes (optional)</Label>
                <Input
                  className="mt-1 h-8 text-xs"
                  placeholder="e.g. Session executed, skin tolerated treatment well"
                  value={fastNotes}
                  onChange={(e) => setFastNotes(e.target.value)}
                />
              </div>

              <Button
                type="button"
                className="w-full gap-2 bg-primary hover:bg-primary/90 mt-2"
                disabled={submittingFast}
                onClick={handleFastTrackRedeem}
              >
                {submittingFast ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Zap className="h-4 w-4 text-amber-300" />
                )}
                Fast-Track Redeem & Start Walk-In Visit
              </Button>
            </div>
          )}

          {/* Scheduled Booking Mode */}
          {!allExhausted && !noSessionsLeft && patient && redeemMode === 'schedule' && (
            <div>
              <p className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground mb-2">
                Book appointment & redeem
              </p>
              <div className="rounded-lg border p-3 space-y-3">
                {branches.length > 1 && (
                  <div>
                    <Label className="text-xs">Branch <span className="text-destructive">*</span></Label>
                    <Select value={selectedBranch} onValueChange={setSelectedBranch}>
                      <SelectTrigger className="mt-1">
                        <SelectValue placeholder="Select branch" />
                      </SelectTrigger>
                      <SelectContent>
                        {branches.map((b: any) => (
                          <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <ZenotiStyleBookingForm
                  key={selectedBranch || 'no-branch'}
                  mode="quick"
                  selectedDate={new Date()}
                  preselectedPatient={patient as any}
                  branchId={selectedBranch || undefined}
                  clinicId={clinicId || undefined}
                  allowedProcedureIds={allowedProcedureIds}
                  onSuccess={() => {
                    qc.invalidateQueries({ queryKey: ['patient-packages-tab', patientId, clinicId] });
                    qc.invalidateQueries({ queryKey: ['package-session-usage'] });
                    qc.invalidateQueries({ queryKey: ['pkg-usage-by-proc', pkg?.id] });
                    onDone();
                    onOpenChange(false);
                  }}
                  onCancel={() => onOpenChange(false)}
                />

                <p className="mt-2 text-[11px] text-muted-foreground">
                  Tip: select this package in the "Active packages" section above the form to auto-redeem the session when booking.
                </p>
              </div>
            </div>
          )}

          {(allExhausted || noSessionsLeft) && (
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
            </DialogFooter>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};


const PackagesTab: React.FC<Props> = ({ patientId }) => {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { clinicId } = useClinicAdminAuth();
  const [detail, setDetail] = useState<any | null>(null);
  const [historyPkg, setHistoryPkg] = useState<any | null>(null);
  const [redeemPkg, setRedeemPkg] = useState<any | null>(null);
  const [showSellDialog, setShowSellDialog] = useState(false);
  const [consentDialogOpen, setConsentDialogOpen] = useState(false);
  const [selectedConsentPkgId, setSelectedConsentPkgId] = useState<string | null>(null);

  const { data: consents = [] } = useQuery({
    queryKey: ['patient-package-consents-tab', patientId, clinicId],
    enabled: !!patientId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('patient_package_consents' as any)
        .select('id, patient_package_id, status, signed_at, whatsapp_sent_at')
        .eq('patient_id', patientId);
      if (error) return [];
      return (data as any[]) || [];
    },
  });

  const consentMap = React.useMemo(() => {
    const map = new Map<string, any>();
    (consents || []).forEach((c: any) => {
      if (c.patient_package_id) map.set(c.patient_package_id, c);
    });
    return map;
  }, [consents]);

  const { data: redemptions = [], isLoading: loadingHistory, isError: historyError } = useQuery({
    queryKey: ['package-session-usage', historyPkg?.id],
    enabled: !!historyPkg?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('package_session_usage')
        .select('id, session_number, session_date, procedure_name, status, session_notes, appointment_id, appointments(appointment_date)')
        .eq('patient_package_id', historyPkg.id)
        .order('session_date', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const { data, isLoading } = useQuery({
    queryKey: ['patient-packages-tab', patientId, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from('patient_packages')
        .select('id, package_id, total_sessions, sessions_used, sessions_remaining, status, notes, purchase_price, valid_from, valid_until, invoice_id, treatment_packages(package_name), invoices(invoice_number, payment_status, paid_amount, balance_amount, total_amount)')
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      return data || [];
    },
  });

  // KAN-41: close a package early when no further sessions are needed.
  const completeMut = useMutation({
    mutationFn: async ({ pkg, reason }: { pkg: any; reason: string }) => {
      if (!clinicId) throw new Error("Clinic context missing");
      const note = `[${new Date().toLocaleDateString('en-IN')}] Marked complete early${reason ? `: ${reason}` : ''} (${pkg.sessions_used || 0}/${pkg.total_sessions} sessions used)`;
      const { error } = await supabase
        .from('patient_packages')
        .update({ status: 'completed', notes: [pkg.notes, note].filter(Boolean).join('\n') } as any)
        .eq('id', pkg.id).eq('clinic_id', clinicId).eq('patient_id', patientId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patient-packages-tab', patientId, clinicId] });
      toast.success('Package marked complete');
    },
    onError: (e: any) => toast.error(e.message),
  });

  // KAN-41: consolidated final invoice listing every installment receipt.
  const printFinalStatement = async (pkg: any, packageName: string) => {
    if (!clinicId) return;
    const [{ data: inv }, { data: pays }] = await Promise.all([
      supabase.from('invoices').select('invoice_number, invoice_date, subtotal, taxable_amount, tax_amount, total_amount, paid_amount').eq('id', pkg.invoice_id).eq('clinic_id', clinicId).maybeSingle(),
      supabase.from('payments').select('amount, payment_method, created_at, is_refund, status').eq('invoice_id', pkg.invoice_id).eq('clinic_id', clinicId).order('created_at'),
    ]);
    const { data: prof } = await supabase.from('profiles').select('full_name, phone').eq('id', patientId).maybeSingle();
    const fmt = (n: any) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
    const rows = (pays || []).filter((p: any) => !p.is_refund && p.status === 'completed').map((p: any, i: number) =>
      `<tr><td>${i + 1}</td><td>${format(new Date(p.created_at), 'dd MMM yyyy')}</td><td>${p.payment_method || ''}</td><td style="text-align:right">${fmt(p.amount)}</td></tr>`).join('');
    const tax = Number(inv?.tax_amount || 0);
    const html = `<div style="font-family:Inter,sans-serif;max-width:720px;margin:auto;padding:24px">
      <h2 style="margin:0">${tax > 0 ? 'Final Tax Invoice' : 'Final Receipt'} — ${packageName}</h2>
      <p>Invoice #${inv?.invoice_number || ''} · ${prof?.full_name || ''} ${prof?.phone ? '· ' + prof.phone : ''}</p>
      <p>Sessions used: ${pkg.sessions_used || 0} of ${pkg.total_sessions} · Status: ${pkg.status}</p>
      <table style="width:100%;border-collapse:collapse" border="1" cellpadding="6">
        <thead><tr><th>#</th><th>Date</th><th>Method</th><th style="text-align:right">Amount</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="4">No payments recorded</td></tr>'}</tbody>
      </table>
      <p style="text-align:right">Taxable value: ${fmt(inv?.taxable_amount ?? inv?.subtotal)}<br/>GST: ${fmt(tax)}<br/><b>Total: ${fmt(inv?.total_amount)}</b><br/>Paid: ${fmt(inv?.paid_amount)}</p>
    </div>`;
    printHtmlDocument(html, `Final invoice ${inv?.invoice_number || ''}`);
  };

  const convertMut = useMutation({
    mutationFn: async (pkg: any) => {
      if (!clinicId) throw new Error('Clinic context missing');
      const total = Number(pkg.total_sessions || 0);
      const used = Math.min(Number(pkg.sessions_used || 0), Number(pkg.total_sessions || pkg.sessions_used || 0));
      const remaining = Math.max(0, total - used);
      const price = Number(pkg.purchase_price || 0);
      if (remaining <= 0 || price <= 0) throw new Error('Nothing left to convert');
      const voucherAmount = Math.round((remaining / total) * price * 100) / 100;
      const code = `PKG-${pkg.id.slice(0, 6).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
      const { error: vErr } = await supabase.from('vouchers').insert({
        patient_id: patientId,
        clinic_id: clinicId,
        code,
        amount: voucherAmount,
        source_package_id: pkg.id,
        notes: `Converted from package: ${pkg.treatment_packages?.package_name || 'Package'} (${remaining}/${total} sessions remaining)`,
        created_by: user?.id || null,
      } as any);
      if (vErr) throw vErr;
      const { error: pErr } = await supabase
        .from('patient_packages')
        .update({ status: 'cancelled' } as any)
        .eq('id', pkg.id).eq('clinic_id', clinicId).eq('patient_id', patientId);
      if (pErr) throw pErr;
      return { code, voucherAmount };
    },
    onSuccess: ({ code, voucherAmount }) => {
      qc.invalidateQueries({ queryKey: ['patient-packages-tab', patientId, clinicId] });
      qc.invalidateQueries({ queryKey: ['patient-vouchers', patientId] });
      qc.invalidateQueries({ queryKey: ['active-vouchers', patientId] });
      toast.success(`Voucher ${code} for ₹${voucherAmount.toFixed(0)} issued`);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const fastRedeemMut = useMutation({
    mutationFn: async ({
      pkg,
      notes,
      procedureId,
      procedureName,
    }: {
      pkg: any;
      notes?: string;
      procedureId?: string | null;
      procedureName?: string;
    }) => {
      const { data, error } = await supabase.rpc('record_package_session', {
        p_patient_package_id: pkg.id,
        p_procedure_id: procedureId ?? null,
        p_procedure_name: procedureName || pkg.treatment_packages?.package_name || 'Package Session',
        p_performed_by: user?.id || null,
        p_session_notes: notes || 'Fast-track walk-in redemption',
        p_appointment_id: null,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patient-packages-tab', patientId, clinicId] });
      qc.invalidateQueries({ queryKey: ['package-session-usage'] });
      qc.invalidateQueries({ queryKey: ['pkg-usage-by-proc'] });
      toast.success('Session redeemed successfully!');
    },
    onError: (e: any) => {
      toast.error(e.message || 'Failed to redeem session');
    },
  });

  const handleCardFastRedeem = async (pkg: any, packageName: string, remaining: number) => {
    try {
      const [{ data: tp }, { data: usageRows }] = await Promise.all([
        pkg.package_id
          ? supabase.from('treatment_packages').select('included_procedures').eq('id', pkg.package_id).maybeSingle()
          : Promise.resolve({ data: null }),
        supabase.from('package_session_usage').select('procedure_id, procedure_name').eq('patient_package_id', pkg.id),
      ]);

      const included = Array.isArray((tp as any)?.included_procedures) ? (tp as any).included_procedures : [];
      const resolution = resolveFastRedeemProcedure(included, usageRows || []);

      if (resolution.kind === 'exhausted') {
        toast.error('All included procedures in this package have been fully redeemed.');
        return;
      }
      if (resolution.kind === 'choose') {
        toast.info('Please choose which included procedure to redeem.');
        setRedeemPkg({
          ...pkg,
          package_name: packageName,
          package_id_ref: pkg.package_id,
          sessions_remaining: remaining,
        });
        return;
      }

      const confirmLabel =
        resolution.kind === 'single' ? `${packageName} (${resolution.procedureName})` : packageName;
      if (!confirm(`Redeem 1 session of "${confirmLabel}" now?`)) return;

      fastRedeemMut.mutate({
        pkg,
        procedureId: resolution.kind === 'single' ? resolution.procedureId : null,
        procedureName: resolution.kind === 'single' ? resolution.procedureName : packageName,
      });
    } catch (e: any) {
      toast.error(e?.message || 'Could not start fast redeem');
    }
  };

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading packages...</div>;

  const liveHistoryPkg = historyPkg
    ? (data || []).find((p: any) => p.id === historyPkg.id) || historyPkg
    : null;
  const legacyGap = liveHistoryPkg
    ? Math.max(0, Number(liveHistoryPkg.sessions_used || 0) - redemptions.length)
    : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-foreground">Packages ({data?.length || 0})</h3>
        {clinicId && (
          <Button size="sm" onClick={() => setShowSellDialog(true)} className="gap-1.5">
            <Plus className="h-3.5 w-3.5" /> Sell Package
          </Button>
        )}
      </div>
      {data?.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="py-6 text-center text-sm text-muted-foreground">
            No packages yet.{' '}
            {clinicId && (
              <button className="text-primary underline" onClick={() => setShowSellDialog(true)}>
                Sell one now
              </button>
            )}
          </CardContent>
        </Card>
      )}
      {data?.map((pkg: any) => {
        const total = pkg.total_sessions || 0;
        const used = Math.min(pkg.sessions_used || 0, pkg.total_sessions || (pkg.sessions_used || 0));
        const remaining = pkg.sessions_remaining ?? (total - used);
        const progress = total ? (used / total) * 100 : 0;
        const packageName = pkg.treatment_packages?.package_name || 'Package';
        const canRedeem = pkg.status === 'active' && remaining > 0;
        const canConvert = pkg.status === 'active' && remaining > 0 && Number(pkg.purchase_price || 0) > 0;
        const projectedVoucher = canConvert
          ? Math.round((remaining / total) * Number(pkg.purchase_price) * 100) / 100
          : 0;
        return (
          <Card
            key={pkg.id}
            className="cursor-pointer hover:bg-muted/40 transition-colors"
            onClick={() => setDetail({ ...pkg, package_name: packageName })}
          >
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium">{packageName}</span>
                <div className="flex items-center gap-1.5">
                  {(() => {
                    const inv = pkg.invoices;
                    const price = Number(pkg.purchase_price || 0);
                    const paid = Number(inv?.paid_amount || 0);
                    const bal = inv ? Number(inv.balance_amount ?? Math.max(Number(inv.total_amount || 0) - paid, 0)) : price;
                    if (price <= 0 && !inv) return null;
                    const label = !inv || paid <= 0 ? `Payment pending ₹${bal.toLocaleString('en-IN')}` : bal > 0 ? `Part paid · ₹${bal.toLocaleString('en-IN')} due` : 'Paid';
                    const cls = label === 'Paid' ? 'border-scoring-excellent/30 bg-scoring-excellent/10 text-scoring-excellent' : 'border-scoring-poor/30 bg-scoring-poor/10 text-scoring-poor';
                    return <Badge variant="outline" className={`text-[10px] ${cls}`} title={inv?.invoice_number ? `Invoice ${inv.invoice_number}` : 'No invoice yet'}>{label}</Badge>;
                  })()}
                  <Badge variant={pkg.status === 'active' ? 'default' : 'secondary'} className="text-xs capitalize">{pkg.status}</Badge>
                  {(() => {
                    const consent = consentMap.get(pkg.id);
                    if (!consent) return null;
                    return (
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[10px] gap-1",
                          consent.status === 'signed'
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            : "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                        )}
                      >
                        {consent.status === 'signed' ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" /> Signed
                          </>
                        ) : (
                          <>
                            <Clock className="h-3 w-3" /> Consent Pending
                          </>
                        )}
                      </Badge>
                    );
                  })()}
                </div>
              </div>
              <Progress value={progress} className="h-2 mb-2" />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{used}/{total} sessions used</span>
                <span>{remaining} remaining</span>
              </div>
              {pkg.purchase_price && (
                <p className="text-xs text-muted-foreground mt-1">₹{Number(pkg.purchase_price).toLocaleString()}</p>
              )}
              <IncludedPreview packageId={pkg.package_id} />
              <div className="mt-2 flex items-center justify-end gap-1">
                {canRedeem && (
                  <>
                    <Button
                      size="sm"
                      variant="default"
                      className="h-7 text-xs gap-1.5"
                      disabled={fastRedeemMut.isPending}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleCardFastRedeem(pkg, packageName, remaining);
                      }}
                      title="Instantly redeem 1 session now without opening the booking form"
                    >
                      <Zap className="h-3.5 w-3.5" /> Fast Redeem
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs gap-1.5"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRedeemPkg({
                          ...pkg,
                          package_name: packageName,
                          package_id_ref: pkg.package_id,
                          sessions_remaining: remaining,
                        });
                      }}
                      title="Book a calendar appointment and redeem"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Book & Redeem
                    </Button>
                  </>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1.5"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedConsentPkgId(pkg.id);
                    setConsentDialogOpen(true);
                  }}
                  title="View or send package booking consent declaration form"
                >
                  <FileSignature className="h-3.5 w-3.5" /> Consent Form
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs gap-1.5 text-muted-foreground"
                  onClick={(e) => { e.stopPropagation(); setHistoryPkg({ ...pkg, package_name: packageName }); }}
                >
                  <History className="h-3.5 w-3.5" /> Redemption history
                </Button>
                {pkg.status === 'active' && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs gap-1.5"
                    disabled={completeMut.isPending}
                    onClick={(e) => {
                      e.stopPropagation();
                      const reason = prompt(`Mark "${packageName}" complete? ${remaining} unused session(s) will be closed.\nReason (optional):`);
                      if (reason !== null) completeMut.mutate({ pkg, reason });
                    }}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Mark complete
                  </Button>
                )}
                {pkg.invoice_id && (pkg.status === 'completed' || Number(pkg.invoices?.balance_amount ?? 1) <= 0.5) && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs gap-1.5"
                    onClick={(e) => { e.stopPropagation(); printFinalStatement(pkg, packageName); }}
                  >
                    <FileText className="h-3.5 w-3.5" /> Final invoice
                  </Button>
                )}
              </div>
              {canConvert && (
                <div className="mt-3 pt-3 border-t border-border flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    Convert remaining → voucher worth <span className="font-semibold text-foreground">₹{projectedVoucher.toFixed(0)}</span>
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5 h-7"
                    disabled={convertMut.isPending}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`Cancel this package and issue a voucher for ₹${projectedVoucher.toFixed(0)}?`)) {
                        convertMut.mutate(pkg);
                      }
                    }}
                  >
                    <Ticket className="h-3.5 w-3.5" /> Convert
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      <EntityDetailSheet
        open={!!detail}
        onOpenChange={(o) => !o && setDetail(null)}
        title={detail?.package_name || 'Package'}
        entity={detail}
        type="package"
        hiddenKeys={['treatment_packages', 'package_id']}
      >
        <IncludedServicesSection packageId={detail?.package_id} />
      </EntityDetailSheet>

      <Dialog open={!!historyPkg} onOpenChange={(o) => !o && setHistoryPkg(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Redemption history — {historyPkg?.package_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 max-h-[60vh] overflow-y-auto">
            {loadingHistory && <p className="text-sm text-muted-foreground">Loading…</p>}
            {!loadingHistory && historyError && (
              <div className="text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded p-2.5">
                Could not load detailed redemption history. Please refresh and try again.
              </div>
            )}
            {!loadingHistory && !historyError && legacyGap > 0 && (
              <div className="text-xs text-muted-foreground bg-muted/40 border rounded p-2.5">
                {legacyGap} earlier session{legacyGap === 1 ? '' : 's'} {legacyGap === 1 ? 'was' : 'were'} counted before detailed tracking was enabled — only newer redemptions appear below.
              </div>
            )}
            {!loadingHistory && !historyError && redemptions.length === 0 && legacyGap === 0 && (
              <p className="text-sm text-muted-foreground">No sessions consumed yet.</p>
            )}
            {redemptions.map((r: any) => (
              <div key={r.id} className="flex items-start justify-between gap-3 p-2.5 rounded border bg-muted/20">
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    Session #{r.session_number} — {r.procedure_name || 'Procedure'}
                  </p>
                  {r.appointments?.appointment_date && (
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Booking: {format(new Date(r.appointments.appointment_date), 'dd MMM yyyy · h:mm a')}
                    </p>
                  )}
                  {r.session_notes && (
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{r.session_notes}</p>
                  )}
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-xs text-muted-foreground">{r.session_date ? format(new Date(r.session_date), 'dd MMM yyyy') : '—'}</p>
                  <Badge variant="outline" className="text-[10px] capitalize mt-1">{r.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {redeemPkg && (
        <RedeemSessionDialog
          pkg={redeemPkg}
          patientId={patientId}
          open={!!redeemPkg}
          onOpenChange={(o) => !o && setRedeemPkg(null)}
          onDone={() => {
            qc.invalidateQueries({ queryKey: ['patient-packages-tab', patientId, clinicId] });
            qc.invalidateQueries({ queryKey: ['package-session-usage'] });
          }}
        />
      )}

      {clinicId && (
        <SellPackageDialog
          open={showSellDialog}
          onOpenChange={setShowSellDialog}
          clinicId={clinicId}
          doctorId={user?.id || ''}
          preselectedPatientId={patientId}
          onSuccess={() => qc.invalidateQueries({ queryKey: ['patient-packages-tab', patientId, clinicId] })}
        />
      )}

      <PackageConsentViewerDialog
        open={consentDialogOpen}
        onOpenChange={setConsentDialogOpen}
        patientId={patientId}
        clinicId={clinicId}
        patientPackageId={selectedConsentPkgId}
      />
    </div>
  );
};

export default PackagesTab;
