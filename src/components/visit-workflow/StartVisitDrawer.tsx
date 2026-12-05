import React, { Suspense, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { CheckCircle2, Circle, ChevronRight, AlertTriangle, Stethoscope, CalendarPlus, XCircle, MinusCircle, RotateCcw } from 'lucide-react';
import { useVisitWorkflow, type ResolvedStep } from '@/hooks/useVisitWorkflow';
import { cn } from '@/lib/utils';
import { targetRoute, type WorkflowStepKey } from '@/lib/visitWorkflow';
import { getStepModalLoader, type StepModalComponent } from '@/lib/visitWorkflowStepRegistry';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import BeforeAfterPanel from './BeforeAfterPanel';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScanLocationChooser } from '@/components/scan/ScanLocationChooser';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  appointmentId?: string | null;
  appointmentDate?: string | null;
  appointmentType?: string | null;
  clinicId?: string | null;
  patientName?: string;
  /** Display name of the booked service (e.g. "Botox Treatment"); helps resolve a per-procedure workflow. */
  procedureName?: string | null;
}

const StartVisitDrawer: React.FC<Props> = ({
  open, onOpenChange, patientId, appointmentId, appointmentDate, appointmentType, clinicId, patientName, procedureName,
}) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const hasAppointment = !!appointmentId;
  const { steps, missingMandatory, isLoading, toggleSkip, isMutating, source, bucket } = useVisitWorkflow({
    appointmentId, patientId, appointmentDate, appointmentType, clinicId, procedureName,
  });

  const total = steps.length;
  const done = steps.filter(s => s.status === 'done').length;
  const skipped = steps.filter(s => s.status === 'skipped').length;
  const pct = total ? Math.round(((done + skipped) / total) * 100) : 0;

  // Fetch visit_type for this appointment to decide whether to show Before/After.
  const [visitType, setVisitType] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (!appointmentId) { setVisitType(null); return; }
    (async () => {
      const { data } = await supabase
        .from('appointments')
        .select('visit_type')
        .eq('id', appointmentId)
        .maybeSingle();
      if (!cancelled) setVisitType((data as any)?.visit_type || null);
    })();
    return () => { cancelled = true; };
  }, [appointmentId]);

  

  // Package visits: extra paid services added on top of the package need their own bill.
  const [extraDue, setExtraDue] = useState(0);
  const [isPackageVisit, setIsPackageVisit] = useState(false);
  const refreshExtraDue = async () => {
    if (!appointmentId) return;
    const { data: appt } = await supabase.from('appointments').select('payment_status').eq('id', appointmentId).maybeSingle();
    const pkg = (appt as any)?.payment_status === 'package_covered';
    setIsPackageVisit(pkg);
    if (!pkg) { setExtraDue(0); return; }
    const { data } = await (supabase as any).rpc('package_visit_extra_due', { p_appointment_id: appointmentId });
    setExtraDue(Number(data) || 0);
  };
  useEffect(() => { if (open) void refreshExtraDue(); }, [open, appointmentId]);

  // Popup: auto-open once per drawer session when extras are unbilled.
  const [extraPopupOpen, setExtraPopupOpen] = useState(false);
  // KAN-19: guarantee the page never stays frozen after the extras warning closes.
  useEffect(() => {
    if (extraPopupOpen) return;
    const t = window.setTimeout(() => {
      if (document.body.style.pointerEvents === 'none' && !document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) {
        document.body.style.pointerEvents = '';
      }
    }, 300);
    return () => window.clearTimeout(t);
  }, [extraPopupOpen]);
  const [extraPopupShown, setExtraPopupShown] = useState(false);
  const [creatingInvoice, setCreatingInvoice] = useState(false);
  const [autoInvoiceId, setAutoInvoiceId] = useState<string | null>(null);
  useEffect(() => { if (!open) { setExtraPopupShown(false); setAutoInvoiceId(null); } }, [open]);

  /** Creates an unpaid invoice for the paid extras and links it to this appointment. */
  const autoCreateExtrasInvoice = async (): Promise<string | null> => {
    if (!appointmentId) return null;
    setCreatingInvoice(true);
    try {
      const { data: appt, error: aErr } = await supabase
        .from('appointments')
        .select('clinic_id, branch_id, doctor_id, patient_id')
        .eq('id', appointmentId)
        .maybeSingle();
      if (aErr || !appt) throw new Error(aErr?.message || 'Appointment not found');

      // Skip services already billed on an existing invoice for this appointment.
      const { data: existing } = await (supabase as any)
        .from('invoices')
        .select('id, invoice_items(item_name)')
        .eq('token_id', appointmentId)
        .neq('status', 'cancelled');
      const billed = new Map<string, number>();
      (existing || []).forEach((inv: any) => (inv.invoice_items || []).forEach((it: any) => {
        billed.set(it.item_name, (billed.get(it.item_name) || 0) + 1);
      }));

      const { data: svcs, error: sErr } = await supabase
        .from('appointment_services')
        .select('service_name, price, procedure_id')
        .eq('appointment_id', appointmentId)
        .gt('price', 0);
      if (sErr) throw sErr;
      const items = (svcs || []).filter((s: any) => {
        const n = billed.get(s.service_name) || 0;
        if (n > 0) { billed.set(s.service_name, n - 1); return false; }
        return true;
      }).map((s: any) => ({
        item_name: s.service_name,
        item_type: 'service',
        item_id: s.procedure_id || null,
        quantity: 1,
        unit_price: Number(s.price),
        total_amount: Number(s.price),
      }));
      if (items.length === 0) {
        toast.info('Extra services are already invoiced. Collect payment to continue.');
        const id = (existing?.[0] as any)?.id ?? null;
        setAutoInvoiceId(id);
        return id;
      }
      const total = items.reduce((a, i) => a + i.total_amount, 0);
      const { data: u } = await supabase.auth.getUser();
      const { data: inv, error: iErr } = await supabase.rpc('create_invoice_with_items', {
        _invoice: {
          clinic_id: (appt as any).clinic_id,
          branch_id: (appt as any).branch_id,
          doctor_id: (appt as any).doctor_id,
          patient_id: (appt as any).patient_id,
          token_id: appointmentId,
          invoice_type: 'service',
          subtotal: total,
          total_amount: total,
          paid_amount: 0,
          status: 'unpaid',
          payment_status: 'unpaid',
          notes: 'Extra services on package visit',
          created_by: u.user?.id ?? null,
          invoice_number: '',
        } as any,
        _items: items as any,
        _payments: [] as any,
      });
      if (iErr) throw iErr;
      const id = (inv as any)?.id ?? null;
      setAutoInvoiceId(id);
      toast.success(`Invoice created for ₹${total.toFixed(2)} and linked to this appointment.`);
      await queryClient.invalidateQueries();
      void refreshExtraDue();
      return id;
    } catch (e: any) {
      toast.error(`Could not create invoice: ${e?.message || 'Unknown error'}`);
      return null;
    } finally {
      setCreatingInvoice(false);
    }
  };

  const openStepModal = async (key: WorkflowStepKey) => {
    const loader = getStepModalLoader(key);
    if (!loader) return;
    const mod = await loader();
    setModalComponent(() => mod.default);
    setActiveModalKey(key);
  };

  // Inline step modal state — lazy-loaded so we only pay for modals the user opens.
  const [activeModalKey, setActiveModalKey] = useState<WorkflowStepKey | null>(null);
  const [ModalComponent, setModalComponent] = useState<StepModalComponent | null>(null);

  // Show the extras warning only once no step modal (e.g. Add Services) is open —
  // stacking two modals left the page locked.
  useEffect(() => {
    if (open && isPackageVisit && extraDue > 1 && !extraPopupShown && !activeModalKey) {
      const t = setTimeout(() => { setExtraPopupOpen(true); setExtraPopupShown(true); }, 250);
      return () => clearTimeout(t);
    }
  }, [open, isPackageVisit, extraDue, extraPopupShown, activeModalKey]);

  // Radix can leave the body locked after nested modals close — release it.
  useEffect(() => {
    if (!extraPopupOpen && !activeModalKey) {
      const t = setTimeout(() => {
        if (document.body.style.pointerEvents === 'none' && open) document.body.style.pointerEvents = '';
      }, 300);
      return () => clearTimeout(t);
    }
  }, [extraPopupOpen, activeModalKey, open]);

  const [skipTarget, setSkipTarget] = useState<ResolvedStep | null>(null);
  const [scanChoice, setScanChoice] = useState<ResolvedStep | null>(null);

  const closeStepModal = () => {
    setActiveModalKey(null);
    setModalComponent(null);
  };

  const onStepCompleted = async () => {
    await queryClient.invalidateQueries({ queryKey: ['visit-completeness', patientId] });
    await queryClient.invalidateQueries({ queryKey: ['visit-skip-flags', appointmentId] });
    await queryClient.refetchQueries({ queryKey: ['visit-completeness', patientId] });
    void refreshExtraDue();
  };

  useEffect(() => {
    if (!open) return;
    const handler = (event: MessageEvent) => {
      if (event.data?.type !== 'visit-step-completed') return;
      if (event.data?.patientId && event.data.patientId !== patientId) return;
      if (event.data?.appointmentId && appointmentId && event.data.appointmentId !== appointmentId) return;
      void onStepCompleted();
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [open, patientId, appointmentId]);

  const goTo = async (s: ResolvedStep) => {
    // Long clinical pages open in a new tab, keeping the visit drawer context intact.
    if (s.key === 'scan' && !(s as any).__here) {
      setScanChoice(s);
      return;
    }
    if (s.key === 'scan' || s.key === 'casesheet') {
      const url = targetRoute(s.target, { patientId, appointmentId });
      window.open(url, '_blank', 'noopener');
      return;
    }
    const loader = getStepModalLoader(s.key);
    if (loader && appointmentId) {
      try {
        const mod = await loader();
        setModalComponent(() => mod.default);
        setActiveModalKey(s.key);
        return;
      } catch (e) {
        console.error('Failed to load inline step modal, falling back to navigation', e);
      }
    }
    onOpenChange(false);
    navigate(targetRoute(s.target, { patientId, appointmentId }));
  };

  const continueToDermaSheet = () => {
    const url = targetRoute('patient_casesheet', { patientId, appointmentId });
    window.open(url, '_blank', 'noopener');
  };

  const goBookAppointment = () => {
    onOpenChange(false);
    navigate(`/doctor/calendar?patientId=${patientId}&open=book`);
  };

  const prettyDate = appointmentDate
    ? (() => { try { return format(parseISO(appointmentDate), 'PPP'); } catch { return appointmentDate; } })()
    : null;

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange} modal={!extraPopupOpen}>
        <SheetContent
          side="right"
          overlayClassName="z-sheet"
          className="z-sheet w-full sm:max-w-md overflow-y-auto"
          onInteractOutside={(e) => { if (extraPopupOpen) e.preventDefault(); }}
          onEscapeKeyDown={(e) => { if (extraPopupOpen) e.preventDefault(); }}
        >
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Stethoscope className="h-4 w-4" /> Start Visit
            </SheetTitle>
            <SheetDescription>
              {patientName ? <span className="font-medium text-foreground">{patientName}</span> : null}
              {appointmentType ? <span className="ml-2 capitalize">· {appointmentType.replace(/_/g, ' ')}</span> : null}
            </SheetDescription>
            {hasAppointment && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className={cn(
                  "text-[10px] capitalize",
                  source === 'procedure' && "border-scoring-excellent/40 text-scoring-excellent bg-scoring-excellent/5",
                  source === 'clinic_default' && "border-primary/40 text-primary bg-primary/5",
                  source === 'built_in' && "border-muted text-muted-foreground",
                )}>
                  {source === 'procedure' ? `Procedure workflow${procedureName ? ` · ${procedureName}` : ''}`
                    : source === 'clinic_default' ? `Clinic default · ${bucket.replace(/_/g, ' ')}`
                    : `Built-in · ${bucket.replace(/_/g, ' ')}`}
                </Badge>
                {source === 'built_in' && (
                  <span className="text-[10px] text-muted-foreground">
                    No clinic workflow configured — using built-in defaults.
                  </span>
                )}
              </div>
            )}
          </SheetHeader>

          {!hasAppointment ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-lg border border-dashed p-6 text-center">
                <Stethoscope className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                <div className="text-sm font-medium">No active appointment</div>
                <p className="text-xs text-muted-foreground mt-1">
                  This patient has no upcoming or in-progress visit. Book an appointment to start a new visit, or open this drawer from a specific appointment in the calendar.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button onClick={goBookAppointment} className="flex-1 gap-1.5">
                  <CalendarPlus className="h-4 w-4" /> Book Appointment
                </Button>
                <Button variant="outline" onClick={continueToDermaSheet}>Open DermaSheet</Button>
              </div>
              <Button variant="ghost" className="w-full" onClick={() => onOpenChange(false)}>Close</Button>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {prettyDate && (
                <div className="rounded-md border bg-muted/30 px-3 py-2 text-xs flex items-center justify-between">
                  <span className="text-muted-foreground">Visit on</span>
                  <span className="font-medium text-foreground">{prettyDate}</span>
                </div>
              )}

              <div className="flex items-center gap-3">
                <Progress value={pct} className="h-2 flex-1" />
                <span className="text-xs text-muted-foreground tabular-nums">
                  {done}/{total}{skipped > 0 ? ` · ${skipped} skipped` : ''}
                </span>
              </div>
              {steps.some(s => s.status === 'pending') && (
                <p className="text-xs text-muted-foreground">
                  Use Skip to mark a step as not needed for this visit.
                </p>
              )}

              {missingMandatory.length > 0 && (
                <div className="flex items-start gap-2 rounded-md border border-scoring-poor/30 bg-scoring-poor/5 p-2 text-xs">
                  <AlertTriangle className="h-3.5 w-3.5 text-scoring-poor mt-0.5" />
                  <span><span className="font-medium text-scoring-poor">{missingMandatory.length} mandatory step{missingMandatory.length === 1 ? '' : 's'} pending</span> before this visit can be completed.</span>
                </div>
              )}

              {isPackageVisit && extraDue > 1 && (
                <div className="rounded-md border border-scoring-average/40 bg-scoring-average/5 p-3 text-xs space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 text-scoring-average mt-0.5 shrink-0" />
                    <span>
                      <span className="font-medium text-foreground">Extra services not covered by the package — ₹{extraDue.toFixed(2)} due.</span>{' '}
                      Create a separate invoice and collect payment before completing this visit.
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" className="h-8 flex-1" disabled={creatingInvoice || !!autoInvoiceId} onClick={() => void autoCreateExtrasInvoice()}>{creatingInvoice ? 'Creating…' : autoInvoiceId ? 'Invoice created' : 'Create invoice'}</Button>
                    <Button size="sm" variant="outline" className="h-8 flex-1" onClick={() => openStepModal('payment' as WorkflowStepKey)}>Collect payment</Button>
                  </div>
                </div>
              )}

              {visitType === 'follow_up' && (
                <BeforeAfterPanel patientId={patientId} />
              )}



              <ul className="space-y-1.5">
                {isLoading && <li className="text-sm text-muted-foreground">Loading workflow…</li>}
                {steps.map(s => {
                  const stepDone = s.status === 'done';
                  const stepSkipped = s.status === 'skipped';
                  const canSkip = !stepDone;
                  const handleSkipClick = () => {
                    if (!stepSkipped && s.mandatory) {
                      setSkipTarget(s);
                      return;
                    }
                    toggleSkip(s.key, !stepSkipped);
                  };
                  return (
                    <li key={s.key + s.order} className={cn(
                      "flex items-center gap-2 rounded-md border p-2 transition-colors",
                      stepDone && "bg-scoring-excellent/5 border-scoring-excellent/30",
                      stepSkipped && "bg-muted/40 border-muted opacity-75",
                      !stepDone && !stepSkipped && "hover:bg-muted/30",
                    )}>
                      {stepDone && <CheckCircle2 className="h-4 w-4 text-scoring-excellent shrink-0" />}
                      {stepSkipped && <XCircle className="h-4 w-4 text-muted-foreground shrink-0" />}
                      {!stepDone && !stepSkipped && <Circle className="h-4 w-4 text-muted-foreground shrink-0" />}
                      <div className="flex-1 min-w-0">
                        <div className={cn("text-sm font-medium truncate", stepSkipped && "line-through text-muted-foreground")}>{s.label}</div>
                        {s.hint && <div className="text-xs text-muted-foreground truncate">{s.hint}</div>}
                      </div>
                      <Badge variant="outline" className={cn(
                        "text-[10px] capitalize",
                        stepDone ? 'border-scoring-excellent/40 text-scoring-excellent' :
                        stepSkipped ? 'border-muted text-muted-foreground' :
                        s.mandatory ? 'border-scoring-poor/40 text-scoring-poor' : 'border-muted text-muted-foreground'
                      )}>
                        {stepDone ? 'done' : stepSkipped ? 'skipped' : s.mandatory ? 'required' : 'optional'}
                      </Badge>
                      {canSkip && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                          title={stepSkipped ? 'Restore step' : 'Mark as not needed'}
                          disabled={isMutating}
                          onClick={handleSkipClick}
                        >
                          {stepSkipped ? <RotateCcw className="h-3.5 w-3.5" /> : <MinusCircle className="h-3.5 w-3.5" />}
                          {stepSkipped ? 'Restore' : 'Skip'}
                        </Button>
                      )}
                      <Button size="sm" variant={stepDone ? 'ghost' : 'outline'} className="h-7 px-2" onClick={() => goTo(s)}>
                        {stepDone ? 'View' : stepSkipped ? 'Do anyway' : 'Do'} <ChevronRight className="h-3.5 w-3.5 ml-0.5" />
                      </Button>
                    </li>
                  );
                })}
              </ul>

              <div className="pt-2 border-t flex items-center gap-2">
                <Button onClick={continueToDermaSheet} className="flex-1 gap-1.5">
                  <Stethoscope className="h-4 w-4" /> Open DermaSheet
                </Button>
                <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
      <Dialog open={!!scanChoice} onOpenChange={(o) => !o && setScanChoice(null)}>
        <DialogContent className="max-w-lg z-[200]">
          <DialogHeader><DialogTitle>Where should the scan happen?</DialogTitle></DialogHeader>
          {scanChoice && patientId && (
            <ScanLocationChooser
              request={{ clinicId, patientId, patientName, appointmentId, source: 'consultation', scanType: 'facial' }}
              onScanHere={() => { const st = scanChoice; setScanChoice(null); void goTo({ ...(st as any), __here: true }); }}
              onRemoteDone={() => { setScanChoice(null); void onStepCompleted(); }}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* This warning deliberately avoids a second Radix modal on top of the
          Add Services dialog and visit Sheet. Nested focus locks could leave
          document.body non-interactive after the inner dialog unmounted. */}
      {extraPopupOpen && createPortal(
        <div className="pointer-events-auto fixed inset-0 z-[220] flex items-center justify-center bg-foreground/70 p-4" role="presentation">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="extra-services-title"
            aria-describedby="extra-services-description"
            className="w-full max-w-lg rounded-lg border border-border bg-background p-6 shadow-xl"
          >
            <div className="space-y-2">
              <h2 id="extra-services-title" className="flex items-center gap-2 text-lg font-semibold text-foreground">
                <AlertTriangle className="h-5 w-5 text-scoring-average" /> Extra services not covered
              </h2>
              <p id="extra-services-description" className="text-sm leading-relaxed text-muted-foreground">
                This package visit has extra paid services worth ₹{extraDue.toFixed(2)}. A separate invoice will be
                created in {patientName || 'the patient'}'s name and linked to this appointment. Payment must be
                collected before the visit can be completed.
              </p>
            </div>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" disabled={creatingInvoice} onClick={() => setExtraPopupOpen(false)}>
                Later
              </Button>
              <Button
                disabled={creatingInvoice}
                onClick={async () => {
                  const id = await autoCreateExtrasInvoice();
                  setExtraPopupOpen(false);
                  if (id) void openStepModal('payment' as WorkflowStepKey);
                }}
              >
                {creatingInvoice ? 'Creating…' : 'Create invoice & collect payment'}
              </Button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {ModalComponent && activeModalKey && appointmentId && (
        <Suspense fallback={null}>
          <ModalComponent
            open
            onClose={closeStepModal}
            patientId={patientId}
            appointmentId={appointmentId}
            clinicId={clinicId}
            onCompleted={onStepCompleted}
            onSkip={(() => {
              const st = steps.find(s => s.key === activeModalKey);
              if (st?.status === 'done') return undefined;
              return () => { if (st) toggleSkip(st.key, true); };
            })()}
          />
        </Suspense>
      )}

      <AlertDialog open={!!skipTarget} onOpenChange={(o) => { if (!o) setSkipTarget(null); }}>
        <AlertDialogContent elevated>
          <AlertDialogHeader>
            <AlertDialogTitle>Skip "{skipTarget?.label}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This is a required step. Mark it as not needed for this visit?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (skipTarget) toggleSkip(skipTarget.key, true);
                setSkipTarget(null);
              }}
            >
              Skip step
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default StartVisitDrawer;
