import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { SchedulerAppointment, AppointmentStatus } from './types';
import {
  Play, CheckCircle, XCircle, IndianRupee, Package, Undo, UserX,
  Clock, FileText, User, AlertTriangle, ChevronRight, CheckCircle2, Circle,
} from 'lucide-react';
import { format } from 'date-fns';
import { useVisitWorkflow, type ResolvedStep } from '@/hooks/useVisitWorkflow';
import { targetRoute, type WorkflowStepKey } from '@/lib/visitWorkflow';
import { getStepModalLoader, type StepModalComponent } from '@/lib/visitWorkflowStepRegistry';
import ForceCompleteDialog from '@/components/visit-workflow/ForceCompleteDialog';

interface QuickActionsPopoverProps {
  appointment: SchedulerAppointment;
  anchorPosition: { x: number; y: number };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAction: (action: 'check_in' | 'start_service' | 'complete_service' | 'mark_paid' | 'cancel' | 'no_show' | 'undo_check_in' | 'add_consumption' | 'view_details' | 'view_patient_profile') => void;
}

export const QuickActionsPopover: React.FC<QuickActionsPopoverProps> = ({
  appointment, anchorPosition, open, onOpenChange, onAction,
}) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [forceOpen, setForceOpen] = useState(false);

  // Inline step modals — same registry the Start Visit drawer uses, so steps like
  // "Add Services" open a modal here instead of navigating away to billing.
  const [activeModalKey, setActiveModalKey] = useState<WorkflowStepKey | null>(null);
  const [ModalComponent, setModalComponent] = useState<StepModalComponent | null>(null);

  const { steps, missingMandatory, canComplete, isLoading } = useVisitWorkflow({
    appointmentId: appointment.id,
    patientId: appointment.patientId,
    appointmentDate: appointment.startTime?.toISOString(),
    appointmentType: appointment.serviceType,
    clinicId: null,
  });

  const closeStepModal = () => {
    setActiveModalKey(null);
    setModalComponent(null);
  };

  const onStepCompleted = async () => {
    await queryClient.invalidateQueries({ queryKey: ['visit-completeness', appointment.patientId] });
    await queryClient.invalidateQueries({ queryKey: ['visit-skip-flags', appointment.id] });
    await queryClient.refetchQueries({ queryKey: ['visit-completeness', appointment.patientId] });
  };

  const goTo = async (s: ResolvedStep) => {
    // The case sheet is a full page; everything else has an inline modal.
    if (s.key === 'casesheet') {
      const url = targetRoute(s.target, { patientId: appointment.patientId, appointmentId: appointment.id });
      window.open(url, '_blank', 'noopener');
      return;
    }
    const loader = getStepModalLoader(s.key);
    if (loader && appointment.id) {
      try {
        const mod = await loader();
        setModalComponent(() => mod.default);
        setActiveModalKey(s.key);
        onOpenChange(false);
        return;
      } catch (e) {
        console.error('Failed to load inline step modal, falling back to navigation', e);
      }
    }
    onOpenChange(false);
    navigate(targetRoute(s.target, { patientId: appointment.patientId, appointmentId: appointment.id }));
  };

  const tryComplete = () => {
    if (canComplete) {
      onAction('complete_service');
      onOpenChange(false);
    } else {
      setForceOpen(true);
    }
  };

  const getAvailableActions = (status: AppointmentStatus) => {
    const actions: Array<{ id: string; label: string; icon: React.ReactNode; variant?: any; disabled?: boolean }> = [
      { id: 'view_details', label: 'View Details', icon: <FileText className="w-4 h-4" />, variant: 'ghost' },
      { id: 'view_patient_profile', label: 'Patient Profile', icon: <User className="w-4 h-4" />, variant: 'ghost' },
    ];
    switch (status) {
      case 'booked':
        actions.push(
          { id: 'check_in', label: 'Check In', icon: <CheckCircle className="w-4 h-4" />, variant: 'default' },
          { id: 'cancel', label: 'Cancel', icon: <XCircle className="w-4 h-4" />, variant: 'destructive' },
          { id: 'no_show', label: 'No Show', icon: <UserX className="w-4 h-4" />, variant: 'outline' },
        );
        break;
      case 'checked_in':
        actions.push(
          { id: 'start_service', label: 'Start Service', icon: <Play className="w-4 h-4" />, variant: 'default' },
          { id: 'undo_check_in', label: 'Undo Check In', icon: <Undo className="w-4 h-4" />, variant: 'outline' },
          { id: 'cancel', label: 'Cancel', icon: <XCircle className="w-4 h-4" />, variant: 'destructive' },
        );
        break;
      case 'in_progress':
        actions.push(
          { id: 'add_consumption', label: 'Add Consumption', icon: <Package className="w-4 h-4" />, variant: 'outline' },
        );
        break;
      case 'pay_pending':
        actions.push({ id: 'mark_paid', label: 'Take Payment', icon: <IndianRupee className="w-4 h-4" />, variant: 'default' });
        break;
    }
    return actions;
  };

  const actions = getAvailableActions(appointment.status);
  const showWorkflow = ['booked', 'checked_in', 'in_progress', 'pay_pending'].includes(appointment.status);

  return (
    <>
      <div
        className="fixed z-popup"
        style={{ left: anchorPosition.x, top: anchorPosition.y, display: open ? 'block' : 'none' }}
      >
        <div className="bg-popover border rounded-lg shadow-lg p-3 min-w-[280px] max-w-[320px] max-h-[80vh] overflow-y-auto">
          {/* Header */}
          <div className="mb-3">
            <div className="flex items-center gap-2 mb-1">
              <User className="w-4 h-4 text-muted-foreground" />
              <span className="font-semibold text-sm">{appointment.patientName}</span>
            </div>
            <div className="text-xs text-muted-foreground space-y-0.5">
              <div className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {format(appointment.startTime, 'h:mm a')} - {format(appointment.endTime, 'h:mm a')}
              </div>
              <div>{appointment.serviceName}</div>
              {appointment.patientPhone && <div>{appointment.patientPhone}</div>}
            </div>
          </div>

          {/* Workflow checklist */}
          {showWorkflow && (
            <>
              <Separator className="my-2" />
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Visit Workflow</span>
                  <span className="text-[10px] text-muted-foreground tabular-nums">
                    {steps.filter(s => s.status === 'done').length}/{steps.length}
                  </span>
                </div>
                {!canComplete && missingMandatory.length > 0 && (
                  <div className="flex items-start gap-1.5 rounded-md border border-scoring-poor/30 bg-scoring-poor/5 p-1.5 text-[11px]">
                    <AlertTriangle className="h-3 w-3 text-scoring-poor mt-0.5 shrink-0" />
                    <span><span className="font-medium text-scoring-poor">{missingMandatory.length} required</span> step{missingMandatory.length === 1 ? '' : 's'} pending</span>
                  </div>
                )}
                <ul className="space-y-1 max-h-48 overflow-y-auto">
                  {isLoading && <li className="text-xs text-muted-foreground">Loading…</li>}
                  {steps.map(s => {
                    const done = s.status === 'done';
                    return (
                      <li key={s.key + s.order} className="flex items-center gap-1.5 text-xs">
                        {done
                          ? <CheckCircle2 className="h-3.5 w-3.5 text-scoring-excellent shrink-0" />
                          : <Circle className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
                        <span className="flex-1 truncate">{s.label}</span>
                        {s.mandatory && !done && (
                          <Badge variant="outline" className="text-[9px] border-scoring-poor/40 text-scoring-poor h-4 px-1">req</Badge>
                        )}
                        <Button size="sm" variant="ghost" className="h-6 px-1.5 text-[11px]" onClick={() => goTo(s)}>
                          {done ? 'View' : 'Do'} <ChevronRight className="h-3 w-3" />
                        </Button>
                      </li>
                    );
                  })}
                </ul>

                {/* Complete service action gated by mandatory steps */}
                {(appointment.status === 'in_progress' || appointment.status === 'pay_pending') && (
                  <Button
                    size="sm"
                    className="w-full justify-start gap-2 mt-1"
                    variant={canComplete ? 'default' : 'outline'}
                    onClick={tryComplete}
                  >
                    <CheckCircle className="w-4 h-4" />
                    {canComplete ? 'Complete Service' : 'Force Complete (with reason)'}
                  </Button>
                )}
              </div>
            </>
          )}

          <Separator className="my-2" />

          {/* Other actions */}
          <div className="space-y-1">
            {actions.map((action) => (
              <Button
                key={action.id}
                variant={action.variant}
                size="sm"
                className="w-full justify-start gap-2"
                disabled={action.disabled}
                onClick={() => { onAction(action.id as any); onOpenChange(false); }}
              >
                {action.icon}
                {action.label}
              </Button>
            ))}
          </div>

          <div className="mt-2 pt-2 border-t">
            <Button variant="ghost" size="sm" className="w-full" onClick={() => onOpenChange(false)}>Close</Button>
          </div>
        </div>
      </div>

      {ModalComponent && activeModalKey && (
        <ModalComponent
          open
          onClose={closeStepModal}
          patientId={appointment.patientId}
          appointmentId={appointment.id}
          onCompleted={onStepCompleted}
        />
      )}

      <ForceCompleteDialog
        open={forceOpen}
        onOpenChange={setForceOpen}
        appointmentId={appointment.id}
        missing={missingMandatory}
        onConfirmed={() => {
          onAction('complete_service');
          onOpenChange(false);
        }}
      />
    </>
  );
};
