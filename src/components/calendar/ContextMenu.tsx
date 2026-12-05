import React, { useEffect, useRef, useState, useLayoutEffect } from 'react';
import { SchedulerAppointment } from './types';
import { 
  CheckCircle, 
  User, 
  Package, 
  CreditCard, 
  Trash2,
  Play,
  X,
  Users,
  MoreHorizontal,
  ChevronRight,
  Lock,
  Unlock,
  RefreshCw,
  CalendarPlus,
  History,
  MessageSquare,
  Ban,
  Printer,
  FileText,
  Receipt,
  Clock,
  Pencil,
  FlaskConical,
  Bell,
  Hourglass,
  CheckCircle2,
  Undo2,
  CircleSlash,
  Plus,
  ScanLine,
  Pill,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  nextAllowedStatuses,
  transitionLabel,
  statusToAction,
  type AppointmentStatusCode,
} from '@/lib/appointmentStatus';

interface ContextMenuProps {
  x: number;
  y: number;
  appointment: SchedulerAppointment | null;
  onClose: () => void;
  onAction: (action: string, appointment: SchedulerAppointment) => void;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({ 
  x, 
  y, 
  appointment, 
  onClose, 
  onAction 
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [adjustedPosition, setAdjustedPosition] = useState({ x, y });
  const [isPositioned, setIsPositioned] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  // Calculate position after menu renders and we know its size
  useLayoutEffect(() => {
    if (menuRef.current && appointment) {
      const rect = menuRef.current.getBoundingClientRect();
      const menuWidth = rect.width;
      const menuHeight = rect.height;
      const padding = 16;
      
      let newX = x;
      let newY = y;
      
      // Prevent right overflow
      if (x + menuWidth > window.innerWidth - padding) {
        newX = window.innerWidth - menuWidth - padding;
      }
      // Prevent left overflow
      if (newX < padding) newX = padding;
      
      // Prevent bottom overflow
      if (y + menuHeight > window.innerHeight - padding) {
        newY = window.innerHeight - menuHeight - padding;
      }
      // Prevent top overflow
      if (newY < padding) newY = padding;
      
      setAdjustedPosition({ x: newX, y: newY });
      setIsPositioned(true);
    }
  }, [x, y, appointment]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  if (!appointment) return null;

  const isLocked = (appointment as any).isLocked;
  const isPaid = appointment.paymentStatus === 'paid';
  const isCompleted = appointment.status === 'completed';
  const isCancelled = appointment.status === 'cancelled';

  const MenuItem = ({ 
    icon: Icon, 
    label, 
    action, 
    variant = 'default',
    disabled = false,
    showChevron = false
  }: { 
    icon: React.ElementType; 
    label: string; 
    action: string;
    variant?: 'default' | 'success' | 'danger' | 'primary';
    disabled?: boolean;
    showChevron?: boolean;
  }) => {
    const variantClasses = {
      default: 'hover:bg-primary/10 text-foreground',
      success: 'hover:bg-primary/10 text-primary',
      danger: 'hover:bg-destructive/10 text-destructive',
      primary: 'hover:bg-primary/10 text-primary',
    };

    return (
      <Button variant="ghost"
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          if (!disabled) {
            onAction(action, appointment);
          }
        }}
        onMouseDown={(e) => e.stopPropagation()}
        disabled={disabled}
        className={cn(
          "w-full justify-start rounded-none font-normal h-auto text-left px-4 py-2 flex items-center gap-2 transition-colors text-sm cursor-pointer",
          variantClasses[variant],
          disabled && "opacity-50 cursor-not-allowed pointer-events-none"
        )}
        style={{ pointerEvents: disabled ? 'none' : 'auto' }}
      >
        <Icon size={14} />
        <span className="flex-1">{label}</span>
        {showChevron && <ChevronRight size={12} className="opacity-50" />}
      </Button>
    );
  };

  return (
    <div 
      ref={menuRef}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed z-popup bg-background rounded-lg shadow-xl border border-border w-52 max-h-[calc(100dvh-2rem)] overflow-y-auto py-1 text-sm animate-in fade-in zoom-in-95 duration-100"
      style={{ 
        top: adjustedPosition.y, 
        left: adjustedPosition.x,
        visibility: isPositioned ? 'visible' : 'hidden',
        pointerEvents: 'auto'
      }}
    >
      {/* Header with patient name */}
      <div className="px-3 py-2 border-b bg-muted/50 font-medium text-foreground truncate flex items-center gap-2">
        {isLocked && <Lock size={12} className="text-amber-500" />}
        {appointment.patientName}
      </div>
      
      {/* Status Actions Section — driven by state machine */}
      <div className="py-1">
        {(() => {
          const code = (appointment.status || 'scheduled') as AppointmentStatusCode;
          const targets = nextAllowedStatuses(code);

          // Map target -> { icon, variant }
          const display: Record<string, { icon: React.ElementType; variant: 'default' | 'success' | 'danger' | 'primary' }> = {
            tentative:   { icon: Hourglass,    variant: 'default' },
            confirmed:   { icon: CheckCircle2, variant: 'success' },
            checked_in:  { icon: CheckCircle,  variant: 'success' },
            in_progress: { icon: Play,         variant: 'primary' },
            completed:   { icon: CheckCircle,  variant: 'success' },
            dropped:     { icon: CircleSlash,  variant: 'danger'  },
            cancelled:   { icon: Trash2,       variant: 'danger'  },
            no_show:     { icon: Ban,          variant: 'danger'  },
          };

          // Forward / lateral status moves (exclude cancel/drop/no_show — those live in Danger Zone)
          const positive = targets.filter(t => !['cancelled', 'no_show', 'dropped'].includes(t));

          return (
            <>
              {positive.map(target => {
                const d = display[target] ?? { icon: CheckCircle, variant: 'default' as const };
                // Special label: completed → in_progress is "Undo Complete"
                const isUndoComplete = code === 'completed' && target === 'in_progress';
                return (
                  <MenuItem
                    key={target}
                    icon={isUndoComplete ? Undo2 : d.icon}
                    label={isUndoComplete ? 'Undo Complete' : transitionLabel(target)}
                    action={isUndoComplete ? 'undo_complete' : statusToAction(target)}
                    variant={d.variant}
                  />
                );
              })}
            </>
          );
        })()}

        {/* AI Scan launcher — opens scan tool in a new tab */}
        {(() => {
          const status = appointment.status;
          const rawAiStatus = appointment.aiScanStatus;
          const aiStatus = rawAiStatus === 'completed' && !appointment.linkedAnalysisId ? null : rawAiStatus;
          if (!['checked_in', 'ai_scan', 'scan_done'].includes(status)) return null;
          let label = 'Open AI Scan';
          if (status === 'scan_done') label = 'Re-scan';
          else if (aiStatus === 'failed') label = 'Retry AI Scan';
          else if (status === 'ai_scan') label = 'Resume AI Scan';
          return (
            <MenuItem
              icon={ScanLine}
              label={label}
              action="start_ai_scan_external"
              variant="primary"
            />
          );
        })()}
      </div>

      {/* Billing Section */}
      <div className="border-t py-1">
        {/* Payment action - available at any point after check-in, including completed */}
        {['checked_in', 'ai_scan', 'scan_done', 'in_progress', 'pay_pending', 'completed'].includes(appointment.status) && 
         !isPaid && (
          <MenuItem icon={CreditCard} label="Take Payment" action="payment" variant="primary" />
        )}

        {/* Group Bill option */}
        {['checked_in', 'ai_scan', 'scan_done', 'in_progress', 'pay_pending', 'completed'].includes(appointment.status) && 
         !isPaid && (
          <MenuItem icon={Users} label="Group Bill" action="group_bill" variant="primary" />
        )}

        {/* Separate Bill — split same-day same-patient appointments */}
        {['checked_in', 'ai_scan', 'scan_done', 'in_progress', 'pay_pending', 'completed'].includes(appointment.status) && 
         !isPaid && (
          <MenuItem icon={Receipt} label="Separate Bill" action="separate_bill" variant="primary" />
        )}

        {/* View Invoice - when already paid */}
        {isPaid && (
          <MenuItem icon={FileText} label="View Invoice" action="view_invoice" variant="success" />
        )}
      </div>

      {/* Quick Actions Section */}
      <div className="border-t py-1">
        {/* Open Patient Profile */}
        <MenuItem icon={User} label="Patient Profile" action="open_patient_profile" variant="primary" />

        {/* View Details */}
        <MenuItem icon={User} label="View Details" action="view_details" />

        {/* Edit Patient */}
        <MenuItem icon={Pencil} label="Edit Patient" action="edit_patient" />

        {/* Add Service line (with optional different stylist) */}
        {!isCancelled && !isCompleted && (
          <MenuItem icon={Plus} label="Add Service" action="add_service" variant="primary" />
        )}

        {/* Add Products/Consumables — gated to Ongoing or later per FRD §7.1 */}
        {['consultation_started', 'in_progress', 'pay_pending', 'amended', 'completed'].includes(appointment.status) && (
          <MenuItem icon={Package} label="Add Consumption" action="consumables" />
        )}

        {/* Order Lab Test */}
        <MenuItem icon={FlaskConical} label="Order Lab Test" action="lab_order" />
        {!isCancelled && <MenuItem icon={Pill} label="Add Medicine" action="add_medicine" variant="primary" />}

        {/* Send Alert (SMS / Email) */}
        {!isCancelled && !isCompleted && (
          <MenuItem icon={Bell} label="Send Alert" action="send_alert" variant="primary" />
        )}

        {/* WhatsApp Reminder — distinct from SMS/Email alert per FRD §4.2 */}
        {!isCancelled && !isCompleted && (
          <MenuItem icon={MessageSquare} label="WhatsApp Reminder" action="whatsapp_reminder" variant="primary" />
        )}

        {/* Copy Booking — clone services + patient into a new slot */}
        {!isLocked && ['scheduled','booked','tentative','confirmed','checked_in'].includes(appointment.status) && <>
          <MenuItem icon={RefreshCw} label="Shuffle / Same Day" action="shuffle" />
          <MenuItem icon={CalendarPlus} label="Reschedule / Move Date" action="move" />
        </>}
        {!isCancelled && (
          <MenuItem icon={CalendarPlus} label="Copy Booking" action="copy_booking" />
        )}

        {/* Feedback */}
        {(isCompleted || isPaid) && (
          <MenuItem icon={MessageSquare} label="Feedback" action="feedback" />
        )}
      </div>

      {/* More Actions Section */}
      <div className="border-t py-1">
        <div className="relative">
          <button
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              setShowMoreMenu(!showMoreMenu);
            }}
            onMouseDown={(e) => e.stopPropagation()}
            className="w-full text-left px-4 py-2 hover:bg-primary/10 text-foreground flex items-center gap-2 transition-colors text-sm cursor-pointer"
            style={{ pointerEvents: 'auto' }}
          >
            <MoreHorizontal size={14} />
            <span className="flex-1">More</span>
            <ChevronRight size={12} className={cn("opacity-50 transition-transform", showMoreMenu && "rotate-90")} />
          </button>

          {/* Submenu */}
          {showMoreMenu && (
            <div className="bg-muted/30 border-t border-b">
              {/* Rebook */}
              <MenuItem icon={CalendarPlus} label="Rebook Appointment" action="rebook" />
              
              {/* Redo */}
              {(isCompleted || isPaid) && (
                <MenuItem icon={RefreshCw} label="Redo" action="redo" />
              )}

              {/* Lock/Unlock */}
              {isLocked ? (
                <MenuItem icon={Unlock} label="Unlock" action="unlock" />
              ) : (
                <MenuItem icon={Lock} label="Lock" action="lock" />
              )}

              {/* Show Appointment Log */}
              <MenuItem icon={History} label="Show Appointment Log" action="view_log" />

              {/* Last 5 Visits */}
              <MenuItem icon={Clock} label="Last 5 Visits" action="last_visits" />

              {/* Print */}
              {/* Print Slip */}
              <MenuItem icon={Printer} label="Print Slip" action="print" />

              {/* Print All Slip — every appointment in this token / same patient same day */}
              <MenuItem icon={Printer} label="Print All Slip" action="print_all" />
            </div>
          )}
        </div>
      </div>

      {/* Danger Zone */}
      <div className="border-t py-1">
        {/* Void - only for paid/completed */}
        {isPaid && isCompleted && (
          <MenuItem icon={Ban} label="Void" action="void" variant="danger" />
        )}

        {/* Drop with reason */}
        {!isCancelled && !isCompleted && appointment.status !== 'dropped' && (
          <MenuItem icon={CircleSlash} label="Drop" action="drop" variant="danger" />
        )}

        {/* Cancel action */}
        {!isCancelled && !isCompleted && (
          <MenuItem icon={Trash2} label="Cancel Appt" action="cancel" variant="danger" />
        )}
      </div>
    </div>
  );
};
