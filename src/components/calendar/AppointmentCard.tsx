import React from 'react';
import { useAppointmentStatuses } from '@/hooks/useAppointmentStatuses';
import { useNavigate, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { 
  SchedulerAppointment, 
  AppointmentStatus,
  ViewMode,
  getGridPosition, 
  getGridSpan 
} from './types';
import { Clock, Link2, IndianRupee, StickyNote, User, MapPin, ClipboardList, CheckCircle2, History, Phone, Receipt, UserCheck, Play, CreditCard, UserPlus, Star, Crown, Package, AlertCircle, ScanLine, Layers, Syringe, AlertTriangle } from 'lucide-react';
import { format } from 'date-fns';
import { HoverCard, HoverCardTrigger, HoverCardContent } from '@/components/ui/hover-card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useIsMobile } from '@/hooks/use-mobile';
import { AIScanBadge, AIScanStatus } from './AIScanBadge';
import { SessionIndicator, TreatmentPlanBadge } from './TreatmentPlanBadge';
import { NoShowRiskBadge } from '@/components/ai-insights/NoShowRiskBadge';
import { IntakeStatusBadge } from './IntakeStatusBadge';
import { VitalsStatusBadge } from './VitalsStatusBadge';
import { isFullyPaid, isPartiallyPaid, normalizePaymentStatus, paymentStatusLabel } from './utils/paymentStatus';
import { isScanReallyComplete } from './types';
import { QuickCollectSheet } from '@/components/billing/QuickCollectSheet';

interface AppointmentCardProps {
  appointment: SchedulerAppointment;
  startHour: number;
  slotInterval: number;
  slotHeight?: number;
  /** Precomputed pixel top/bottom (used when break rows are collapsed). */
  topPx?: number;
  endPx?: number;
  viewMode?: ViewMode;
  onClick?: (appointment: SchedulerAppointment, event: React.MouseEvent) => void;
  onContextMenu?: (event: React.MouseEvent, appointment: SchedulerAppointment) => void;
  onDragStart?: (appointment: SchedulerAppointment, event: React.DragEvent) => void;
  onDragEnd?: () => void;
  onResize?: (appointment: SchedulerAppointment, newDurationMinutes: number) => void;
  isGhost?: boolean;
  isDragging?: boolean;
  onAIScanClick?: (appointment: SchedulerAppointment) => void;
  laneIndex?: number;
  laneCount?: number;
  minCardHeight?: number;
  allergies?: string[];
  clinicId?: string;
  onCollected?: () => void;
}

// Format phone for display
const formatPhone = (phone?: string): string => {
  if (!phone) return '';
  // Format as +91 XXXXX XXXXX
  const cleaned = phone.replace(/\D/g, '');
  const local = cleaned.length === 12 && cleaned.startsWith('91') ? cleaned.slice(2)
    : cleaned.length === 11 && cleaned.startsWith('0') ? cleaned.slice(1)
    : cleaned;
  if (local.length === 10) {
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  return phone;
};

export const AppointmentCard: React.FC<AppointmentCardProps> = ({
  appointment,
  startHour,
  slotInterval,
  slotHeight: customSlotHeight,
  topPx,
  endPx,
  viewMode = 'by_provider',
  onClick,
  onContextMenu,
  onDragStart,
  onDragEnd,
  onResize,
  isGhost = false,
  isDragging = false,
  onAIScanClick,
  laneIndex = 0,
  laneCount = 1,
  minCardHeight = 46,
  allergies,
  clinicId,
  onCollected,
}) => {
  const [collectOpen, setCollectOpen] = React.useState(false);
  const gridRow = getGridPosition(appointment.startTime, startHour, slotInterval);
  const gridSpan = getGridSpan(appointment.durationMinutes, slotInterval);
  const slotHeight = customSlotHeight || 48;
  const cardHeight = topPx != null && endPx != null
    ? Math.max(endPx - topPx, minCardHeight)
    : Math.max(gridSpan * slotHeight, minCardHeight);
  const hasLanes = laneCount > 1;
  const lanePct = 100 / laneCount;

  const { getStatusColors, getStatusLabel } = useAppointmentStatuses(clinicId);
  const colors = getStatusColors(appointment.status);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onClick?.(appointment, e);
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onContextMenu?.(e, appointment);
  };

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('appointmentId', appointment.id);
    e.dataTransfer.setData('originalTime', appointment.startTime.toISOString());
    e.dataTransfer.effectAllowed = 'move';
    onDragStart?.(appointment, e);
  };

  const handleDragEnd = () => {
    onDragEnd?.();
  };

  // Progressive disclosure based on card height; patient name & ID are always shown.
  const isCompact = cardHeight < 52;
  const showPatientId = true;
  const showService = !isCompact;
  const showPhone = !isCompact && cardHeight >= 58;
  const showProviderAndRoom = cardHeight > 66;
  const showTimeRange = cardHeight > 80;
  const showNotes = cardHeight > 94;
  const showStatus = cardHeight > 108;
  const showCreatedBy = cardHeight > 122;

  // Can drag if not cancelled/completed
  const canDrag = !['completed', 'cancelled', 'no_show'].includes(appointment.status);
  const canResize = canDrag && !!onResize;

  // Bottom-edge resize: track pointer, snap to slotInterval, commit on mouseup
  const handleResizeMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startY = e.clientY;
    const startDuration = appointment.durationMinutes;
    const minutesPerPixel = slotInterval / slotHeight;

    const onMove = (ev: MouseEvent) => {
      const deltaPx = ev.clientY - startY;
      const deltaMin = Math.round((deltaPx * minutesPerPixel) / slotInterval) * slotInterval;
      const next = Math.max(slotInterval, startDuration + deltaMin);
      const cardEl = (e.target as HTMLElement)?.closest('[data-apt-card]') as HTMLElement | null;
      if (cardEl) cardEl.style.height = `${(next / slotInterval) * slotHeight - 2}px`;
    };
    const onUp = (ev: MouseEvent) => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      const deltaPx = ev.clientY - startY;
      const deltaMin = Math.round((deltaPx * minutesPerPixel) / slotInterval) * slotInterval;
      const next = Math.max(slotInterval, startDuration + deltaMin);
      if (next !== startDuration) onResize?.(appointment, next);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const cardContent = (
    <div
      data-apt-card
      draggable={canDrag}
      onDragStart={canDrag ? handleDragStart : undefined}
      onDragEnd={canDrag ? handleDragEnd : undefined}
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      className={cn(
        'absolute rounded-lg px-2 text-xs cursor-pointer pointer-events-auto',
        isCompact ? 'py-0.5' : 'py-1',
        'hover:shadow-lg hover:z-30 hover:scale-[1.02] transition-all duration-150 border-l-4 flex flex-col group overflow-hidden',
        !hasLanes && 'inset-x-1',
        colors.bg,
        colors.border,
        colors.text,
        isGhost && 'opacity-50',
        isDragging && 'opacity-40 ring-2 ring-primary shadow-xl',
        canDrag && 'cursor-grab active:cursor-grabbing'
      )}
      style={{
        top: `${topPx ?? (gridRow - 1) * slotHeight}px`,
        height: `${cardHeight - 2}px`,
        ...(hasLanes
          ? {
              left: `calc(${laneIndex * lanePct}% + 2px)`,
              width: `calc(${lanePct}% - 4px)`,
            }
          : {}),
      }}
    >
      {canResize && (
        <div
          onMouseDown={handleResizeMouseDown}
          className="absolute bottom-0 left-0 right-0 h-1.5 cursor-ns-resize z-30 opacity-0 group-hover:opacity-100 hover:bg-primary/60 transition-opacity"
          title="Drag to change duration"
        />
      )}
      {/* Row 1: Status Icons + Type Badge + Apt Number (always single-line so Row 2 Patient Name + ID never clips) */}
      <div className="flex items-center gap-1 mb-0.5 flex-shrink-0 min-w-0 h-4 overflow-hidden whitespace-nowrap">
        {/* Category badge — quick visual distinction between Procedure and Consultation */}
        {(() => {
          const isProcedure =
            appointment.appointmentCategory === 'procedure' ||
            !!appointment.procedureInfo ||
            appointment.serviceType?.toLowerCase() === 'procedure';
          return (
            <Badge
              variant="outline"
              className={cn(
                'text-[8px] leading-none px-1.5 py-0.5 h-3.5 whitespace-nowrap shrink-0 inline-flex items-center justify-center font-bold tracking-wider border',
                isProcedure
                  ? 'bg-category-medicine-light text-category-medicine border-category-medicine/40'
                  : 'bg-category-cosmetic-light text-category-cosmetic border-category-cosmetic/40'
              )}
            >
              {isProcedure ? 'PROC' : 'CONSULT'}
            </Badge>
          );
        })()}
        {/* VIP Star - color based on tier */}
        {appointment.loyaltyTier && ['gold', 'platinum', 'diamond'].includes(appointment.loyaltyTier) && (
          <Star 
            size={10} 
            className={cn(
              'fill-current',
              appointment.loyaltyTier === 'diamond' ? 'text-blue-400' :
              appointment.loyaltyTier === 'platinum' ? 'text-purple-400' :
              'text-amber-400'
            )} 
          />
        )}
        
        {/* Active Membership */}
        {appointment.hasActiveMembership && (
          <Crown size={10} className="text-purple-500" />
        )}
        
        {/* Purchased / Active Package */}
        {(appointment.hasPurchasedPackage || appointment.activePackage) && (
          <span
            title={
              appointment.activePackage
                ? `Package: ${appointment.activePackage.name} (${appointment.activePackage.completedSessions}/${appointment.activePackage.totalSessions})`
                : 'Package Purchased'
            }
            className="inline-flex shrink-0"
          >
            <Package size={10} className="text-purple-600" />
          </span>
        )}
        
        {/* Treatment Plan / Procedure Session Indicator */}
        {appointment.planInfo && (
          <SessionIndicator
            sessionNumber={appointment.planInfo.sessionNumber}
            totalSessions={appointment.planInfo.totalSessions}
            type="plan"
          />
        )}
        {appointment.procedureInfo && !appointment.planInfo && (
          <SessionIndicator
            sessionNumber={appointment.procedureInfo.sessionNumber}
            totalSessions={appointment.procedureInfo.totalSessions}
            type="procedure"
          />
        )}
        
        {appointment.mergedIds && appointment.mergedIds.length > 1 && (
          <Badge variant="outline" className="text-[8px] leading-none px-1.5 py-0.5 h-3.5 whitespace-nowrap shrink-0 inline-flex items-center justify-center bg-white/50">
            {appointment.mergedIds.length} slots
          </Badge>
        )}
        {appointment.resourceId && (
          <Link2 size={10} className="opacity-70" />
        )}
        {/* Payment Status Icons */}
        {isFullyPaid(appointment.paymentStatus) && (
          <IndianRupee size={10} className="text-green-600" />
        )}
        {isPartiallyPaid(appointment.paymentStatus) && (
          <IndianRupee size={10} className="text-amber-500" />
        )}
        {normalizePaymentStatus(appointment.paymentStatus) === 'pending' && appointment.status !== 'booked' && (
          <AlertCircle size={10} className="text-pink-500" />
        )}
        {appointment.hasSpecialNotes && (
          <StickyNote size={10} className="text-blue-600" />
        )}
        {allergies && allergies.length > 0 && (
          <span title={`Allergy: ${allergies.join(', ')}`} className="inline-flex shrink-0"><AlertTriangle size={10} className="text-destructive" /></span>
        )}
        {!appointment.checkedInAt && appointment.linkedAnalysisId && (
          <span title="AI scan linked" className="inline-flex shrink-0"><ScanLine size={10} className="text-primary" /></span>
        )}
        {/* AI Scan Status Badge - show for checked-in patients; hidden once the visit is finished
            so a never-closed scan doesn't keep spinning on a completed, paid card (KAN-115). */}
        {appointment.checkedInAt && !appointment.serviceCompletedAt &&
          !['completed', 'checked_out', 'paid', 'cancelled', 'no_show'].includes(String(appointment.status)) && (
          <AIScanBadge 
            status={(appointment.aiScanStatus === 'completed' && !isScanReallyComplete(appointment.aiScanStatus, appointment.linkedAnalysisId)
              ? null
              : appointment.aiScanStatus) as AIScanStatus} 
            compact={true}
            showLabel={false}
            onStartScan={onAIScanClick ? () => onAIScanClick(appointment) : undefined}
            onRetryScan={onAIScanClick ? () => onAIScanClick(appointment) : undefined}
          />
        )}
        {!['cancelled', 'no_show'].includes(String(appointment.status)) && <IntakeStatusBadge appointmentId={appointment.id} />}
        <VitalsStatusBadge appointmentId={appointment.id} />
        {/* No-Show Risk Badge - only show for medium/high/critical */}
        {appointment.noShowRisk && ['medium', 'high', 'critical'].includes(appointment.noShowRisk.riskLevel) && (
          <NoShowRiskBadge 
            riskLevel={appointment.noShowRisk.riskLevel}
            riskScore={appointment.noShowRisk.riskScore}
            size="sm"
          />
        )}
        <Badge 
          variant="outline" 
          className={cn(
            "text-[8px] leading-none px-1.5 py-0.5 h-3.5 whitespace-nowrap shrink-0 inline-flex items-center justify-center ml-auto",
            appointment.consultationType === 'new' 
              ? "bg-green-100 text-green-700 border-green-300" 
              : "bg-blue-100 text-blue-700 border-blue-300"
          )}
        >
          {appointment.consultationType === 'new' 
            ? 'NEW' 
            : `F/U${appointment.previousVisits ? ` ${appointment.previousVisits}` : ''}`
          }
        </Badge>
        {appointment.appointmentNumber && !isCompact && !hasLanes && (
          <span className="text-[8px] font-medium opacity-60 whitespace-nowrap shrink-0">
            {appointment.appointmentNumber}
          </span>
        )}
      </div>

      {/* Row 2: Patient Name + Short Patient ID */}
      <div className="flex items-baseline gap-1.5 min-w-0 flex-shrink-0">
        <span className="font-bold truncate leading-tight text-xs flex-1 tracking-tight">
          {appointment.patientName}
        </span>
        {showPatientId && appointment.patientCode && (
          <span className="text-[10px] font-mono font-semibold opacity-80 flex-shrink-0">
            #{appointment.patientCode}
          </span>
        )}
      </div>
      
      {/* Row 3: All Services */}
      {showService && (
        <div className="truncate text-[10px] opacity-90 leading-tight">
          {appointment.mergedServiceNames && appointment.mergedServiceNames.length > 1
            ? [...new Set(appointment.mergedServiceNames)].join(' + ')
            : appointment.serviceName}
        </div>
      )}

      {/* Row 4: Phone */}
      {showPhone && appointment.patientPhone && (
        <div className="flex items-center gap-1 text-[9px] opacity-75 truncate">
          <Phone size={8} className="flex-shrink-0" />
          {formatPhone(appointment.patientPhone)}
        </div>
      )}

      {/* Row 5: Provider AND Room */}
      {showProviderAndRoom && (
        <div className="flex items-center gap-2 text-[9px] opacity-75 mt-0.5">
          {viewMode === 'by_room' ? (
            // In room view: show provider name
            <>
              <User size={8} className="flex-shrink-0" />
              <span className="truncate">{appointment.providerName}</span>
            </>
          ) : (
            // In provider view: show room name
            appointment.resourceName && (
              <>
                <MapPin size={8} className="flex-shrink-0" />
                <span className="truncate">{appointment.resourceName}</span>
              </>
            )
          )}
        </div>
      )}

      {/* Row 6: Time Range */}
      {showTimeRange && (
        <div className="flex items-center gap-1 text-[9px] font-medium opacity-80 mt-0.5">
          <Clock size={8} className="flex-shrink-0" />
          <span>
            {format(appointment.startTime, 'h:mm a')} - {format(appointment.endTime, 'h:mm a')}
          </span>
          <span className="opacity-60">({appointment.durationMinutes}m)</span>
        </div>
      )}

      {/* Row 7: Notes (truncated) */}
      {(showNotes || appointment.notes?.startsWith('Rebooked from appointment on ')) && appointment.notes && (
        <div className="flex items-center gap-1 text-[8px] opacity-70 italic truncate mt-0.5">
          <StickyNote size={8} className="flex-shrink-0" />
          <span className="truncate">{appointment.notes}</span>
        </div>
      )}

      {/* Row 8: Status */}
      {showStatus && (
        <div className="flex items-center gap-1 text-[9px] font-medium mt-auto opacity-80">
          <CheckCircle2 size={8} className="flex-shrink-0" />
          <span>{appointment.status === 'scan_done' && (appointment.aiScanStatus as string) === 'skipped' ? 'Scan Skipped' : getStatusLabel(appointment.status)}</span>
        </div>
      )}

      {/* Row 9: Created By */}
      {showCreatedBy && appointment.createdByName && (
        <div className="flex items-center gap-1 text-[8px] opacity-60 truncate">
          <UserPlus size={8} className="flex-shrink-0" />
          <span>by {appointment.createdByName}</span>
        </div>
      )}
    </div>
  );

  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const location = useLocation();
  const goTo = (suffix: string) => {
    const p = location.pathname;
    const base = p.startsWith('/clinic-admin') ? '/clinic-admin' : p.startsWith('/staff') ? '/staff' : '/doctor';
    navigate(base === '/doctor' ? `/doctor${suffix.replace('/patient-profile/', '/patient/')}` : `${base}${suffix}`);
  };

  // On mobile, don't wrap with HoverCard (hover doesn't work on touch devices)
  if (isMobile) {
    return cardContent;
  }

  return (
    <>
    <HoverCard openDelay={250} closeDelay={800}>
      <HoverCardTrigger asChild>
        {cardContent}
      </HoverCardTrigger>
      <HoverCardContent 
        side="right" 
        align="start" 
        className="w-80 max-w-[calc(100vw-32px)] p-0" 
        sideOffset={6}
        collisionPadding={16}
        avoidCollisions={true}
      >
        <div className="p-3 space-y-2">
          {/* Header - Patient Info */}
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-sm">{appointment.patientName}</span>
              
              {/* VIP Badge */}
              {appointment.loyaltyTier && ['gold', 'platinum', 'diamond'].includes(appointment.loyaltyTier) && (
                <Badge className={cn(
                  'text-[10px] px-1.5 py-0',
                  appointment.loyaltyTier === 'diamond' ? 'bg-blue-100 text-blue-700' :
                  appointment.loyaltyTier === 'platinum' ? 'bg-purple-100 text-purple-700' :
                  'bg-amber-100 text-amber-700'
                )}>
                  <Star size={10} className="mr-0.5 fill-current" />
                  {appointment.loyaltyTier.charAt(0).toUpperCase() + appointment.loyaltyTier.slice(1)}
                </Badge>
              )}
              
              {/* Membership Badge */}
              {appointment.hasActiveMembership && (
                <Badge className="text-[10px] px-1.5 py-0 bg-purple-100 text-purple-700">
                  <Crown size={10} className="mr-0.5" />
                  Member
                </Badge>
              )}

              {/* Purchased / Active Package Badge */}
              {(appointment.hasPurchasedPackage || appointment.activePackage) && (
                <Badge className="text-[10px] px-1.5 py-0 bg-purple-100 text-purple-700">
                  <Package size={10} className="mr-0.5" />
                  Package
                </Badge>
              )}
              
              <Badge 
                variant="outline" 
                className={cn(
                  "text-[10px] px-1.5 py-0",
                  appointment.consultationType === 'new' 
                    ? "bg-green-100 text-green-700 border-green-300" 
                    : "bg-blue-100 text-blue-700 border-blue-300"
                )}
              >
                {appointment.consultationType === 'new' ? 'NEW PATIENT' : 'FOLLOW-UP'}
              </Badge>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
              <span className="font-mono">UHID: {appointment.patientCode || 'Not assigned'}</span>
            </div>
            {appointment.patientPhone && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                <Phone size={12} />
                {formatPhone(appointment.patientPhone)}
              </div>
            )}
            {appointment.consultationType === 'follow_up' && appointment.previousVisits && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                <History size={12} />
                <span>{appointment.previousVisits} previous visit{appointment.previousVisits > 1 ? 's' : ''}</span>
              </div>
            )}
            {/* Package Session Info */}
            {appointment.activePackage && (
              <div className="flex items-center gap-1.5 text-xs text-purple-600 mt-1">
                <Package size={12} />
                <span>
                  {appointment.activePackage.name}: Session {appointment.activePackage.completedSessions + 1} of {appointment.activePackage.totalSessions}
                </span>
              </div>
            )}
          </div>
          
          <Separator />
          
          {/* Services */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Services</div>
            <div className="flex items-start gap-2 text-sm">
              <ClipboardList size={14} className="text-muted-foreground flex-shrink-0 mt-0.5" />
              <div>
                {appointment.mergedServiceNames && appointment.mergedServiceNames.length > 1 ? (
                  <ul className="space-y-0.5">
                    {[...new Set(appointment.mergedServiceNames)].map((service, idx) => (
                      <li key={idx} className="font-medium">• {service}</li>
                    ))}
                  </ul>
                ) : (
                  <span className="font-medium">{appointment.serviceName}</span>
                )}
              </div>
            </div>
          </div>
          
          <Separator />
          
          {/* Time & Resources */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm">
              <Clock size={14} className="text-muted-foreground flex-shrink-0" />
              <span className="font-medium">
                {format(appointment.startTime, 'h:mm a')} - {format(appointment.endTime, 'h:mm a')}
              </span>
              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                {appointment.durationMinutes} min
              </Badge>
            </div>
            
            <div className="flex items-center gap-2 text-sm">
              <User size={14} className="text-muted-foreground flex-shrink-0" />
              <span>{appointment.providerName}</span>
            </div>
            
            {appointment.resourceName && (
              <div className="flex items-center gap-2 text-sm">
                <MapPin size={14} className="text-muted-foreground flex-shrink-0" />
                <span>{appointment.resourceName}</span>
              </div>
            )}
            
            {appointment.createdByName && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <UserPlus size={14} className="flex-shrink-0" />
                <span>Booked by {appointment.createdByName}</span>
              </div>
            )}
          </div>
          
          <Separator />
          
          {/* Status & Timestamps */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Status</div>
            <div className="flex flex-col gap-1.5">
              {/* Service Status */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-muted-foreground w-14">Service:</span>
                <Badge 
                  variant={appointment.status === 'completed' ? 'default' : 'secondary'}
                  className={cn(
                    "text-[10px]",
                    colors.bg, colors.text
                  )}
                >
                  {appointment.status === 'scan_done' && (appointment.aiScanStatus as string) === 'skipped' ? 'Scan Skipped' : getStatusLabel(appointment.status)}
                </Badge>
              </div>
              {/* Payment Status */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-muted-foreground w-14">Payment:</span>
                <Badge 
                  variant={isFullyPaid(appointment.paymentStatus) ? 'default' : 'outline'}
                  className={cn(
                    "text-[10px]",
                    isFullyPaid(appointment.paymentStatus) && "bg-green-100 text-green-800",
                    isPartiallyPaid(appointment.paymentStatus) && "bg-amber-100 text-amber-800",
                    normalizePaymentStatus(appointment.paymentStatus) === 'pending' && "bg-pink-50 text-pink-700"
                  )}
                >
                  <IndianRupee size={10} className="mr-0.5" />
                  {paymentStatusLabel(appointment.paymentStatus, appointment.packageBalanceDue) === 'Package (Installment Due)'
                    ? `₹${Math.round(appointment.packageBalanceDue || 0).toLocaleString('en-IN')} Installment Due`
                    : appointment.packageBalanceDue ? 'Partially paid' : paymentStatusLabel(appointment.paymentStatus)}
                </Badge>
                {appointment.packageDueInvoiceId && (
                  <button
                    type="button"
                    className="ml-auto text-[10px] font-medium px-2 py-0.5 rounded-md bg-primary text-primary-foreground hover:opacity-90"
                    onClick={(e) => { e.stopPropagation(); setCollectOpen(true); }}
                  >
                    Collect ₹{Math.round(appointment.packageBalanceDue || 0).toLocaleString('en-IN')}
                  </button>
                )}
              </div>
            </div>
            
            {/* Workflow Timestamps */}
            <div className="space-y-1 text-xs">
              {appointment.checkedInAt && (
                <div className="flex items-center gap-2 text-green-600">
                  <UserCheck size={12} />
                  <span>Checked in at {format(appointment.checkedInAt, 'h:mm a')}</span>
                </div>
              )}
              {appointment.aiScanCompletedAt && (
                <div className="flex items-center gap-2 text-cyan-600">
                  <CheckCircle2 size={12} />
                  <span>AI Scan completed at {format(appointment.aiScanCompletedAt, 'h:mm a')}</span>
                </div>
              )}
              {appointment.serviceStartedAt && (
                <div className="flex items-center gap-2 text-orange-600">
                  <Play size={12} />
                  <span>Service started at {format(appointment.serviceStartedAt, 'h:mm a')}</span>
                </div>
              )}
              {appointment.serviceCompletedAt && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <CheckCircle2 size={12} />
                  <span>Completed at {format(appointment.serviceCompletedAt, 'h:mm a')}</span>
                </div>
              )}
            </div>
          </div>
          
          {/* Treatment Plan / Procedure Session Context */}
          {(appointment.planInfo || appointment.procedureInfo) && (
            <>
              <Separator />
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Session Context</div>
                {appointment.planInfo && (
                  <TreatmentPlanBadge
                    planInfo={{
                      planName: appointment.planInfo.planName,
                      sessionNumber: appointment.planInfo.sessionNumber,
                      totalSessions: appointment.planInfo.totalSessions,
                      planStatus: appointment.planInfo.planStatus,
                      planId: appointment.planInfo.planId
                    }}
                    compact={false}
                  />
                )}
                {appointment.procedureInfo && (
                  <TreatmentPlanBadge
                    procedureInfo={{
                      procedureName: appointment.procedureInfo.procedureName,
                      sessionNumber: appointment.procedureInfo.sessionNumber,
                      totalSessions: appointment.procedureInfo.totalSessions,
                      bookingStatus: 'scheduled'
                    }}
                    compact={false}
                  />
                )}
              </div>
            </>
          )}
          
          {/* Receipt Number */}
          {appointment.receiptNumber && (
            <>
              <Separator />
              <div className="space-y-1">
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Billing</div>
                <div className="flex items-center gap-2 text-sm">
                  <Receipt size={14} className="text-muted-foreground flex-shrink-0" />
                  <span className="font-mono">{appointment.receiptNumber}</span>
                </div>
              </div>
            </>
          )}
          
          {/* Notes */}
          {appointment.notes && (
            <>
              <Separator />
              <div className="space-y-1">
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Notes</div>
                <div className="flex items-start gap-2 text-sm">
                  <StickyNote size={14} className="text-amber-600 flex-shrink-0 mt-0.5" />
                  <span className="text-muted-foreground whitespace-pre-wrap">{appointment.notes}</span>
                </div>
              </div>
            </>
          )}

          {/* Quick actions */}
          {appointment.patientId && (
            <>
              <Separator />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); goTo(`/patient-profile/${appointment.patientId}?appointmentId=${appointment.id}`); }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90"
                >
                  <User size={13} /> Profile
                </button>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); goTo(`/patient-profile/${appointment.patientId}?tab=scans&appointmentId=${appointment.id}`); }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded-md border border-border bg-background text-foreground text-xs font-medium hover:bg-muted"
                >
                  <ScanLine size={13} /> Scans
                </button>
              </div>
            </>
          )}
        </div>
      </HoverCardContent>
    </HoverCard>
    {appointment.packageDueInvoiceId && collectOpen && (
      <QuickCollectSheet
        open={collectOpen}
        clinicId={clinicId}
        patientId={appointment.patientId}
        onOpenChange={setCollectOpen}
        invoiceId={appointment.packageDueInvoiceId}
        onCollected={() => { setCollectOpen(false); onCollected?.(); }}
      />
    )}
    </>
  );
};

// Lunch/Break Block Component
interface BlockedTimeCardProps {
  label: string;
  startTime: Date;
  endTime: Date;
  startHour: number;
  slotInterval: number;
  slotHeight?: number;
}

export const BlockedTimeCard: React.FC<BlockedTimeCardProps> = ({
  label,
  startTime,
  endTime,
  startHour,
  slotInterval,
  slotHeight: customSlotHeight
}) => {
  const gridRow = getGridPosition(startTime, startHour, slotInterval);
  const durationMinutes = (endTime.getTime() - startTime.getTime()) / 60000;
  const gridSpan = getGridSpan(durationMinutes, slotInterval);
  const slotHeight = customSlotHeight || 48;
  const cardHeight = gridSpan * slotHeight;

  return (
    <div
      className="absolute left-1 right-1 bg-muted border border-border rounded-md"
      style={{
        top: `${(gridRow - 1) * slotHeight}px`,
        height: `${cardHeight - 2}px`,
      }}
    >
      <div className="h-full p-2 flex flex-col justify-center">
        <span className="font-medium text-sm text-muted-foreground uppercase tracking-wide">
          {label}
        </span>
        <span className="text-[10px] text-muted-foreground">
          {format(startTime, 'h:mm a')} to {format(endTime, 'h:mm a')}
        </span>
      </div>
    </div>
  );
};

// Compact version for smaller slots
export const CompactAppointmentCard: React.FC<AppointmentCardProps> = ({
  appointment,
  startHour,
  slotInterval,
  slotHeight: customSlotHeight,
  viewMode,
  onClick,
  onContextMenu,
  isGhost = false,
  clinicId
}) => {
  const gridRow = getGridPosition(appointment.startTime, startHour, slotInterval);
  const gridSpan = getGridSpan(appointment.durationMinutes, slotInterval);
  const slotHeight = customSlotHeight || 48;
  const cardHeight = gridSpan * slotHeight;
  
  const { getStatusColors } = useAppointmentStatuses(clinicId);
  const colors = getStatusColors(appointment.status);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onClick?.(appointment, e);
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onContextMenu?.(e, appointment);
  };

  return (
    <div
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      className={cn(
        'absolute left-0.5 right-0.5 rounded px-1 py-0.5 cursor-pointer pointer-events-auto transition-all overflow-hidden',
        'hover:shadow-md hover:z-10 border-l-2',
        colors.bg,
        colors.border,
        colors.text,
        isGhost && 'opacity-40'
      )}
      style={{
        top: `${(gridRow - 1) * slotHeight}px`,
        height: `${cardHeight - 2}px`,
      }}
    >
      <div className="text-[10px] font-medium truncate flex items-center gap-1">
        <span className="truncate">{appointment.patientName}</span>
        {appointment.patientCode && <span className="text-[9px] font-mono opacity-75 shrink-0">
          #{appointment.patientCode}
        </span>}
        <Badge 
          variant="outline" 
          className={cn(
            "text-[7px] leading-none px-1 py-0.5 h-3 whitespace-nowrap shrink-0 inline-flex items-center justify-center",
            appointment.consultationType === 'new' 
              ? "bg-green-100 text-green-700" 
              : "bg-blue-100 text-blue-700"
          )}
        >
          {appointment.consultationType === 'new' ? 'N' : 'F'}
        </Badge>
        {appointment.paymentStatus === 'paid' && (
          <IndianRupee size={8} className="ml-auto opacity-70" />
        )}
      </div>
    </div>
  );
};