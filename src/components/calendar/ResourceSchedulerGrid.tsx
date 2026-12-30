import { adjustedSlotHeights, AUTO_ADJUST_CARD_HEIGHT } from './autoAdjustGeometry';
import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { 
  Resource, 
  SchedulerAppointment, 
  ViewMode,
  SchedulerConfig,
  generateTimeSlots,
  AppointmentStatus,
} from './types';
import { AppointmentCard, BlockedTimeCard } from './AppointmentCard';
import { ContextMenu } from './ContextMenu';
import { NewBookingDrawer } from './NewBookingDrawer';
import { POSModal } from './POSModal';
import { ServiceDetailsDialog } from './ServiceDetailsDialog';
import { StatusLegendBar } from './StatusLegendBar';
import { CalendarClinicContext } from './CalendarClinicContext';
import { CalendarSummaryBar } from './CalendarSummaryBar';
import { CalendarFiltersPanel } from './CalendarFiltersPanel';
import { CalendarPatientSearch } from './CalendarPatientSearch';
import { MultiDateAppointmentSearch } from './MultiDateAppointmentSearch';
import { CalendarLegendsPanel } from './CalendarLegendsPanel';
import { RescheduleConfirmDialog } from './RescheduleConfirmDialog';
import { DeleteAppointmentDialog } from './DeleteAppointmentDialog';
import { DropAppointmentDialog } from './DropAppointmentDialog';
import { AppointmentLogSheet } from './AppointmentLogSheet';
import { PatientGlanceSheet } from './PatientGlanceSheet';
import { RedoServiceDialog } from './RedoServiceDialog';
import { RebookAppointmentSheet } from './RebookAppointmentSheet';
import { EditAppointmentDialog } from './EditAppointmentDialog';
import { calendarStatusVisible } from '@/lib/calendarMove';
import { calendarDayHours, isSlotOutsideClinicHours, isSlotInClinicBreak, type CalendarDayHoursResult } from '@/lib/calendarBusinessHours';
import { useCalendarAutoAdjust } from './useCalendarAutoAdjust';

const QUICK_STATUS_PILLS: { label: string; title?: string; dotClass: string; statuses: AppointmentStatus[] }[] = [
  { label: 'All', dotClass: 'bg-foreground/60', statuses: [] },
  { label: 'Confirmed', dotClass: 'bg-sky-500', statuses: ['booked', 'confirmed'] },
  { label: 'Arrived', dotClass: 'bg-emerald-500', statuses: ['checked_in', 'ai_scan', 'scan_done'] },
  { label: 'In-Room', dotClass: 'bg-violet-500', statuses: ['in_progress'] },
  { label: 'Completed', dotClass: 'bg-green-600', statuses: ['completed', 'pay_pending'] },
  { label: 'No-Show', dotClass: 'bg-amber-500', statuses: ['no_show'] },
  { label: 'Cancelled', title: 'Cancelled / Dropped', dotClass: 'bg-rose-500', statuses: ['cancelled', 'dropped', 'voided'] },
];
import { printAppointmentSlip, printAllSlipsForAppointment } from '@/lib/printSlip';
import { VoidAppointmentDialog } from './VoidAppointmentDialog';
import { FeedbackDialog } from './FeedbackDialog';
import { SendAlertDialog } from './SendAlertDialog';
import { LockAppointmentDialog } from './LockAppointmentDialog';
import { LastVisitsPanel } from './LastVisitsPanel';
import { GroupBillModal } from './GroupBillModal';
import { SeparateBillDialog } from '@/components/billing/SeparateBillDialog';
import { AddServiceToBookingDialog } from './AddServiceToBookingDialog';
import { AddConsumablesDialog } from './AddConsumablesDialog';
import { EditPatientDialog } from '@/components/doctor/EditPatientDialog';
import { LabTestBookingDialog } from '@/components/lab/LabTestBookingDialog';
import { useResourceScheduler } from './useResourceScheduler';
import { useTrainingWorkflowSettings } from '@/hooks/useTrainingWorkflowSettings';
import { useLayoutMode } from './views/useLayoutMode';
import { LayoutModeToggle } from './views/LayoutModeToggle';
import { NowLine } from './views/NowLine';

import { HorizontalDayView } from './views/HorizontalDayView';
import { ListView } from './views/ListView';
import { WeekView } from './views/WeekView';
import { useBranchContext } from '@/contexts/BranchContext';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useResizeColumns, useResizeRows } from '@/hooks/useResizeColumns';
import { useIsTablet } from '@/hooks/useIsTablet';
import { useIsMobile } from '@/hooks/use-mobile';
import { useColumnOrder } from './hooks/useColumnOrder';
import { RotateCcw } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { SelectScanCategoryModal } from './SelectScanCategoryModal';
import { assignLanes } from './utils/laneLayout';
import { inferScanCategory, type ScanCategory } from './utils/scanCategory';
import { format, addDays, subDays, isSameDay } from 'date-fns';
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar,
  Loader2,
  Plus,
  MapPin,
  Filter,
  Info,
  ChevronDown,
  GripVertical
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Calendar as CalendarPicker } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { toast } from 'sonner';
import { Doctor360Drawer } from '@/clinic-admin/components/doctor-360/Doctor360Drawer';
import { Room360Drawer } from '@/clinic-admin/components/room-360/Room360Drawer';
import { BarChart3 } from 'lucide-react';
import { ProcedureCheckInDialog } from '@/doctor/components/procedures/ProcedureCheckInDialog';
import { ensureSessionForAppointment } from '@/lib/procedureSession';
import { loadPackageVisitCoverage } from '@/lib/billing/packageVisitBilling';
import { sessionInstallmentDue } from './utils/installmentDue';
import { QuickCollectSheet } from '@/components/billing/QuickCollectSheet';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

interface Branch {
  id: string;
  branch_name: string;
}

interface ResourceSchedulerGridProps {
  initialDate?: Date;
  branchId?: string;
  doctorId?: string;
  config?: Partial<SchedulerConfig>;
  onDateChange?: (date: Date) => void;
  hideHeader?: boolean;
  viewMode?: ViewMode;
  onViewModeChange?: (mode: ViewMode) => void;
  onQuickBook?: () => void;
  clinicId?: string;
  filtersOpen?: boolean;
  onFiltersToggle?: () => void;
  legendsOpen?: boolean;
  onLegendsToggle?: () => void;
  refreshKey?: number;
  searchQuery?: string;
  layoutMode?: import('./views/types').LayoutMode;
  onLayoutModeChange?: (mode: import('./views/types').LayoutMode) => void;
  /** Tapping an appointment opens a patient quick-glance side panel first */
  patientGlance?: boolean;
}

const DEFAULT_CONFIG: SchedulerConfig = {
  startHour: 9,
  endHour: 20,
  slotInterval: 15,
  allowOverlap: false,
  showGhostBlocks: true
};

const normalizeBranchId = (branchId?: string | null) =>
  branchId && branchId !== 'all' && branchId !== 'undefined' && branchId !== 'null'
    ? branchId
    : undefined;

const shortResourceName = (name: string, type: string) => {
  if (!name) return '';
  if (type !== 'doctor') return name;
  const parts = name.replace(/^(dr\.?\s+)/i, '').trim().split(/\s+/);
  if (parts.length < 2) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
};

export const ResourceSchedulerGrid: React.FC<ResourceSchedulerGridProps> = ({
  initialDate = new Date(),
  branchId: propBranchId,
  doctorId: propDoctorId,
  config: customConfig,
  onDateChange,
  hideHeader = false,
  patientGlance = false,
  viewMode: controlledViewMode,
  onViewModeChange,
  onQuickBook,
  clinicId,
  filtersOpen: controlledFiltersOpen,
  onFiltersToggle,
  legendsOpen: controlledLegendsOpen,
  onLegendsToggle,
  refreshKey,
  searchQuery = '',
  layoutMode: controlledLayoutMode,
  onLayoutModeChange,
}) => {
  const [hoursOverride, setHoursOverride] = useState<{ startHour: number; endHour: number } | null>(null);
  const [clinicDayHours, setClinicDayHours] = useState<CalendarDayHoursResult | null>(null);
  const baseConfig = { ...DEFAULT_CONFIG, ...(hoursOverride ?? {}), ...customConfig };
  const navigate = useNavigate();
  const { user } = useDoctorAuth();
  const { selectedBranchId, setSelectedBranchId } = useBranchContext();
  const isTablet = useIsTablet();
  const isMobile = useIsMobile();
  
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [gridDatePickerOpen, setGridDatePickerOpen] = useState(false);
  
  // Sync internal selectedDate when initialDate prop changes from parent
  useEffect(() => {
    setSelectedDate(initialDate);
  }, [initialDate]);
  const [internalViewMode, setInternalViewMode] = useState<ViewMode>('by_provider');
  const [hoveredSlot, setHoveredSlot] = useState<string | null>(null);
  const [internalLayoutMode, setInternalLayoutMode] = useLayoutMode('vertical_day');
  const layoutMode = controlledLayoutMode ?? internalLayoutMode;
  const setLayoutMode = onLayoutModeChange ?? setInternalLayoutMode;
  
  // Use controlled or internal state
  const viewMode = controlledViewMode ?? internalViewMode;
  const setViewMode = onViewModeChange ?? setInternalViewMode;
  
  // Branch data
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loadingBranches, setLoadingBranches] = useState(true);
  
  // Filter and legend states (use controlled or internal)
  const [internalFiltersOpen, setInternalFiltersOpen] = useState(false);
  const [internalLegendsOpen, setInternalLegendsOpen] = useState(false);
  const filtersOpen = controlledFiltersOpen ?? internalFiltersOpen;
  const legendsOpen = controlledLegendsOpen ?? internalLegendsOpen;
  const toggleFilters = onFiltersToggle ?? (() => setInternalFiltersOpen(!internalFiltersOpen));
  const toggleLegends = onLegendsToggle ?? (() => setInternalLegendsOpen(!internalLegendsOpen));
  const [statusFilters, setStatusFilters] = useState<AppointmentStatus[]>([]);
  // When the page header provides a slot, the status pills render there (same row as Quick Book)
  const [statusSlot, setStatusSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const find = () => {
      const el = document.getElementById('calendar-status-slot');
      setStatusSlot((prev) => (prev === el ? prev : el));
    };
    find();
    const obs = new MutationObserver(find);
    obs.observe(document.body, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, []);
  const [providerFilters, setProviderFilters] = useState<string[]>([]);
  const [categoryFilters, setCategoryFilters] = useState<('clinical' | 'procedure')[]>([]);
  
  // Context menu and modals
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; appointment: SchedulerAppointment } | null>(null);
  const [bookingDrawerOpen, setBookingDrawerOpen] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<{ time: string; resource?: Resource; duration?: number } | null>(null);
  const [doctor360Id, setDoctor360Id] = useState<string | null>(null);
  const [room360Id, setRoom360Id] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<
    'details' | 'pos' | 'delete' | 'log' | 'redo' | 'rebook' | 'shuffle' | 'move' | 'void' | 'feedback' | 'lock' | 'unlock' | 'last_visits' | 'group_bill' | 'separate_bill' | 'edit_patient' | 'edit_appointment' | 'lab_order' | 'send_alert' | 'drop' | 'add_service' | 'consumables' | 'select_scan_category' | null
  >(null);
  const [pendingScanAppointment, setPendingScanAppointment] = useState<SchedulerAppointment | null>(null);
  const [selectedAppointment, setSelectedAppointment] = useState<SchedulerAppointment | null>(null);
  const [editPatientData, setEditPatientData] = useState<{
    patientId: string;
    full_name: string;
    email: string | null;
    phone: string | null;
    birth_date?: string | null;
    gender?: string | null;
    medical_conditions?: string[] | null;
    allergies?: string[] | null;
  } | null>(null);
  
  // Drag-to-select state for booking time slots
  const [selectionState, setSelectionState] = useState<{
    isSelecting: boolean;
    startSlot: { resourceId: string; time: string; slotIndex: number } | null;
    endSlotIndex: number | null;
  }>({ isSelecting: false, startSlot: null, endSlotIndex: null });

  // Excel-like resizable columns and rows
  const {
    getColumnWidth: baseColumnWidth,
    startColumnResize,
    isResizing: isColumnResizing,
    resizingColumnId,
    resetColumnWidths
  } = useResizeColumns({ defaultWidth: isTablet ? 148 : 180, minWidth: 120, maxWidth: 400 });

  // Auto Adjust: widen columns to fit overlapping bookings; saved on the signed-in user's account.
  const { autoAdjust, toggleAutoAdjust } = useCalendarAutoAdjust();
  
  const {
    rowHeight,
    startRowResize,
    isResizing: isRowResizing,
    resetRowHeight
  } = useResizeRows({ defaultHeight: 48, minHeight: 24, maxHeight: 80 });

  // Use effective branch ID; never pass the UI sentinel "all" to UUID filters.
  const effectiveBranchId = normalizeBranchId(propBranchId ?? selectedBranchId);
  const branchSelectValue = effectiveBranchId ?? 'all';
  // For staff (clinicId provided, no doctorId), don't fall back to user?.id
  const effectiveDoctorId = propDoctorId || (clinicId ? undefined : user?.id);

  // Fetch branches - use clinicId for staff, doctor_id for doctors
  useEffect(() => {
    const loadBranches = async () => {
      try {
        let query = supabase
          .from('clinic_branches')
          .select('id, branch_name')
          .eq('is_active', true)
          .order('branch_name');

        if (clinicId) {
          query = query.eq('clinic_id', clinicId);
        } else if (effectiveDoctorId) {
          query = query.eq('doctor_id', effectiveDoctorId);
        } else {
          setLoadingBranches(false);
          return;
        }

        const { data, error } = await query;
        if (error) throw error;
        setBranches(data || []);
      } catch (error) {
        console.error('Error loading branches:', error);
      } finally {
        setLoadingBranches(false);
      }
    };

    loadBranches();
  }, [effectiveDoctorId, clinicId]);

  // Fetch business hours for the branch and override startHour/endHour so the
  // grid renders the configured clinic window.
  useEffect(() => {
    let cancelled = false;
    const FALLBACK = { startHour: 9, endHour: 23 };
    const apply = (v: { startHour: number; endHour: number }) => {
      if (!cancelled) setHoursOverride(v);
    };
    let inFlight = false;
    const loadHours = async () => {
      if (inFlight || cancelled) return;
      if (!effectiveBranchId && branches.length === 0 && !clinicId) {
        apply(FALLBACK);
        setClinicDayHours(null);
        return;
      }
      inFlight = true;
      try {
        const weekday = selectedDate ? selectedDate.getDay() : new Date().getDay();
        let q = supabase
          .from('branch_business_hours')
          .select('open_time, close_time, is_closed, branch_id, weekday, operating_mode, shift2_open_time, shift2_close_time');
        if (effectiveBranchId) {
          q = q.eq('branch_id', effectiveBranchId);
        } else if (branches.length > 0) {
          q = q.in('branch_id', branches.map(b => b.id));
        } else if (clinicId) {
          q = q.eq('clinic_id', clinicId);
        }

        const { data, error } = await q;
        if (error || !data || data.length === 0) {
          apply(FALLBACK);
          if (!cancelled) setClinicDayHours(null);
          return;
        }

        const sameDayRows = data.filter(r => Number(r.weekday) === weekday);
        if (!cancelled) setClinicDayHours(calendarDayHours(data as any, weekday));

        const parse = (rows: typeof data) => rows
          .filter(r => !r.is_closed)
          .flatMap(r => {
            const intervals: Array<{ start: number; end: number }> = [];
            if (r.open_time && r.close_time) {
              const [oh] = (r.open_time as string).split(':').map(Number);
              const [ch, cm] = (r.close_time as string).split(':').map(Number);
              if (Number.isFinite(oh) && Number.isFinite(ch) && ch >= oh) {
                intervals.push({ start: oh, end: cm > 0 ? ch + 1 : ch });
              }
            }
            const isShifts = (r.operating_mode === 'shifts' || (!r.operating_mode && Boolean(r.shift2_open_time))) &&
              Boolean(r.shift2_open_time && r.shift2_close_time);
            if (isShifts && r.shift2_open_time && r.shift2_close_time) {
              const [s2Oh] = (r.shift2_open_time as string).split(':').map(Number);
              const [s2Ch, s2Cm] = (r.shift2_close_time as string).split(':').map(Number);
              if (Number.isFinite(s2Oh) && Number.isFinite(s2Ch) && s2Ch >= s2Oh) {
                intervals.push({ start: s2Oh, end: s2Cm > 0 ? s2Ch + 1 : s2Ch });
              }
            }
            return intervals;
          })
          .filter(r => Number.isFinite(r.start) && Number.isFinite(r.end) && r.end > r.start);

        const sameDay = parse(sameDayRows);
        const parsed = sameDay.length > 0 ? sameDay : parse(data);

        if (parsed.length === 0) {
          apply(FALLBACK);
          return;
        }
        const startHour = Math.max(0, Math.min(...parsed.map(r => r.start)));
        const endHour = Math.min(24, Math.max(...parsed.map(r => r.end)));
        apply(endHour > startHour ? { startHour, endHour } : FALLBACK);
      } catch (e) {
        console.error('Error loading business hours:', e);
        apply(FALLBACK);
      } finally {
        inFlight = false;
      }
    };
    loadHours();
    const refresh = () => { if (!document.hidden) void loadHours(); };
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener('focus', refresh);
    return () => { cancelled = true; window.clearInterval(interval); window.removeEventListener('focus', refresh); };
  }, [effectiveBranchId, branches, selectedDate, clinicId]);




  const {
    loading,
    resources,
    appointments,
    fetchAppointments,
    updateAppointmentStatus: rawUpdateAppointmentStatus,
    checkConflict,
    rescheduleAppointment,
    resizeAppointment,
  } = useResourceScheduler({
    selectedDate,
    viewMode,
    branchId: effectiveBranchId,
    doctorId: effectiveDoctorId,
    clinicId,
    refreshKey,
    weekRange: layoutMode === 'vertical_week' || layoutMode === 'horizontal_week',
  });

  // Procedure bookings use the step-by-step procedure check-in (configured in
  // Clinic Admin → Workflow Defaults). Consultations keep the clinical visit flow.
  const [procCheckIn, setProcCheckIn] = useState<any>(null);
  // KAN-41: package session with an unpaid installment — ask to collect before
  // check-in and again at completion, instead of silently moving on.
  const [installmentPrompt, setInstallmentPrompt] = useState<{ id: string; action: any; extra?: any; invoiceId: string; amount: number; stage: 'check_in' | 'complete' } | null>(null);
  const [installmentCollect, setInstallmentCollect] = useState<{ invoiceId: string; resume?: { id: string; action: any; extra?: any }; returnToDetails?: boolean } | null>(null);
  const runStatus = useCallback(async (id: string, action: any, extra?: any) => {
    if (action === 'check_in' || action === 'start_service') {
      try {
        const sess = await ensureSessionForAppointment(id);
        if (sess && sess.status !== 'completed') { setProcCheckIn(sess); return; }
      } catch (e) { console.warn('procedure session lookup failed', e); }
    }
    const res = await (rawUpdateAppointmentStatus as any)(id, action, extra);
    await fetchAppointments();
    return res;
  }, [rawUpdateAppointmentStatus, fetchAppointments]);

  const updateAppointmentStatus = useCallback(async (id: string, action: any, extra?: any) => {
    const stage = action === 'check_in' ? 'check_in' : (action === 'complete_service' || action === 'mark_completed') ? 'complete' : null;
    if (stage) {
      const apt = appointments.find((a) => a.id === id) || (selectedAppointment?.id === id ? selectedAppointment : undefined);
      if (apt) {
        let invoiceId = apt.packageDueInvoiceId;
        let dueAmount = apt.packageBalanceDue || 0;

        // Verify package coverage specifically for this appointment so we only prompt for package bookings
        // and with the exact installment amount according to the selected package.
        if (clinicId && apt.patientId) {
          try {
            const coverage = await loadPackageVisitCoverage(clinicId, apt.patientId, id);
            if (coverage.covered && coverage.invoiceId && coverage.patientPackageId) {
              const { data: inst } = await supabase
                .from('patient_package_installments')
                .select('amount, paid_amount, due_date, paid_at, updated_at, installment_no')
                .eq('clinic_id', clinicId)
                .eq('invoice_id', coverage.invoiceId)
                .order('installment_no');
              const visitDay = apt.startTime
                ? new Date(apt.startTime).toLocaleDateString('en-CA')
                : new Date().toLocaleDateString('en-CA');
              const due = sessionInstallmentDue(inst || [], visitDay);
              if (due.amount > 0.5) {
                invoiceId = coverage.invoiceId;
                dueAmount = due.amount;
              } else {
                invoiceId = undefined;
                dueAmount = 0;
              }
            } else if (!coverage.covered) {
              // Not a package booking: never prompt for package installments
              invoiceId = undefined;
              dueAmount = 0;
            }
          } catch (e) {
            console.warn('Package coverage check failed', e);
          }
        }

        if (invoiceId && dueAmount > 0.5) {
          setInstallmentPrompt({ id, action, extra, invoiceId, amount: dueAmount, stage });
          return { intercepted: true };
        }
      }
    }
    return runStatus(id, action, extra);
  }, [appointments, selectedAppointment, clinicId, runStatus]);

  // Sync selectedAppointment with updated appointments array (for immediate status updates)
  useEffect(() => {
    if (selectedAppointment) {
      const updatedAppointment = appointments.find(apt => apt.id === selectedAppointment.id);
      if (updatedAppointment && updatedAppointment !== selectedAppointment) {
        setSelectedAppointment(updatedAppointment);
      }
    }
  }, [appointments, selectedAppointment?.id]);

  // Drag and drop state
  const [draggedAppointment, setDraggedAppointment] = useState<SchedulerAppointment | null>(null);
  const [dropTarget, setDropTarget] = useState<{ resourceId: string; time: string } | null>(null);
  const [rescheduleDialog, setRescheduleDialog] = useState<{
    appointment: SchedulerAppointment;
    newTime: Date;
    newResourceId: string;
    newResourceName: string;
  } | null>(null);
  const [rescheduling, setRescheduling] = useState(false);

  // Widen the rendered window so booked appointments are never clipped by a
  // narrower clinic-hours window.
  const config = useMemo(() => {
    let startHour = baseConfig.startHour;
    let endHour = baseConfig.endHour;
    for (const apt of appointments) {
      const s = new Date(apt.startTime);
      const e = new Date(apt.endTime ?? apt.startTime);
      if (!Number.isNaN(s.getTime())) startHour = Math.min(startHour, s.getHours());
      if (!Number.isNaN(e.getTime())) {
        endHour = Math.max(endHour, e.getMinutes() > 0 ? e.getHours() + 1 : e.getHours());
      }
    }
    return {
      ...baseConfig,
      startHour: Math.max(0, startHour),
      endHour: Math.min(24, Math.max(endHour, startHour + 1)),
    };
  }, [baseConfig.startHour, baseConfig.endHour, baseConfig.slotInterval, baseConfig.allowOverlap, baseConfig.showGhostBlocks, appointments]);

  // Generate time slots

  const timeSlots = useMemo(() => 
    generateTimeSlots(config.startHour, config.endHour, config.slotInterval),
    [config.startHour, config.endHour, config.slotInterval]
  );

  const slotHeight = rowHeight;
  const BREAK_ROW_HEIGHT = 12;
  const slotHeights = useMemo(() => adjustedSlotHeights(
    timeSlots.map(slot => slot.hour * 60 + slot.minute), config.slotInterval, slotHeight, autoAdjust,
    appointments.map(visit => ({ start: visit.startTime.getHours() * 60 + visit.startTime.getMinutes(), duration: visit.durationMinutes })),
    minute => isSlotInClinicBreak(clinicDayHours, minute, config.slotInterval),
  ), [timeSlots, config.slotInterval, slotHeight, autoAdjust, appointments, clinicDayHours]);
  const slotTops = useMemo(() => {
    const tops: number[] = []; let acc = 0;
    for (const h of slotHeights) { tops.push(acc); acc += h; }
    return tops;
  }, [slotHeights]);
  const totalHeight = slotHeights.reduce((a, b) => a + b, 0);
  const minuteToY = useCallback((minuteOfDay: number) => {
    const off = minuteOfDay - config.startHour * 60;
    if (off <= 0) return 0;
    const idx = Math.floor(off / config.slotInterval);
    if (idx >= slotTops.length) return totalHeight;
    return slotTops[idx] + ((off - idx * config.slotInterval) / config.slotInterval) * slotHeights[idx];
  }, [config.startHour, config.slotInterval, slotTops, slotHeights, totalHeight]);

  // Auto-scroll to current time (or day start) when date changes
  useEffect(() => {
    const key = `${selectedDate.toDateString()}|${layoutMode}|${config.startHour}|${config.endHour}`;
    if (lastScrollKeyRef.current === key) return;
    // Date changed → reset user-scroll flag
    hasUserScrolledRef.current = false;
    lastScrollKeyRef.current = key;

    const t = setTimeout(() => {
      const now = new Date();
      const isToday = isSameDay(selectedDate, now);

      if (layoutMode === 'vertical_day') {
        const viewport = scrollAreaRef.current?.querySelector<HTMLElement>(
          '[data-radix-scroll-area-viewport]'
        );
        if (!viewport) return;
        let top = 0;
        if (isToday) {
          const nowY = minuteToY(now.getHours() * 60 + now.getMinutes());
          // Place "now" ~1/3 from the top
          top = Math.max(0, nowY - viewport.clientHeight / 3);
        }
        viewport.scrollTo({ top, behavior: 'smooth' });
      } else {
        const el = horizontalScrollRef.current;
        if (!el) return;
        let left = 0;
        if (isToday) {
          const HOUR_WIDTH = 80;
          const minutesFromStart =
            (now.getHours() - config.startHour) * 60 + now.getMinutes();
          const nowX = Math.max(0, (minutesFromStart / 60) * HOUR_WIDTH);
          left = Math.max(0, nowX - el.clientWidth / 3);
        }
        el.scrollTo({ left, behavior: 'smooth' });
      }
    }, 150);

    return () => clearTimeout(t);
  }, [selectedDate, layoutMode, config.startHour, config.endHour, config.slotInterval, slotHeight, minuteToY, resources.length]);

  // Filter appointments
  // Apply provider filter only — used by the Summary Bar so its counters
  // always reflect the full day for the current branch/provider scope and are
  // NOT skewed by status filter chips.
  const providerFilteredAppointments = useMemo(() => {
    if (providerFilters.length === 0) return appointments;
    return appointments.filter((apt) => providerFilters.includes(apt.providerId));
  }, [appointments, providerFilters]);

  const visiblePatientIds = useMemo(
    () => [...new Set(appointments.map((a) => a.patientId).filter(Boolean))].sort().join(','),
    [appointments]
  );
  const [allergyMap, setAllergyMap] = useState<Map<string, string[]>>(new Map());
  useEffect(() => {
    if (!visiblePatientIds) { setAllergyMap(new Map()); return; }
    let cancelled = false;
    (supabase as any).from('patient_skin_profiles').select('patient_id, known_allergies').in('patient_id', visiblePatientIds.split(','))
      .then(({ data }: any) => {
        if (cancelled) return;
        const m = new Map<string, string[]>();
        (data || []).forEach((r: any) => { if (r.known_allergies?.length) m.set(r.patient_id, r.known_allergies); });
        setAllergyMap(m);
      });
    return () => { cancelled = true; };
  }, [visiblePatientIds]);

  const filteredAppointments = useMemo(() => {
    let filtered = providerFilteredAppointments.filter(apt => calendarStatusVisible(apt.status, statusFilters));
    if (statusFilters.length > 0) {
      filtered = filtered.filter((apt) => statusFilters.includes(apt.status));
    }
    if (categoryFilters.length > 0) {
      filtered = filtered.filter((apt) => categoryFilters.includes((apt.appointmentCategory || 'clinical') as any));
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      filtered = filtered.filter((apt) =>
        apt.patientName?.toLowerCase().includes(q) ||
        apt.patientPhone?.toLowerCase().includes(q) ||
        apt.serviceName?.toLowerCase().includes(q) ||
        apt.providerName?.toLowerCase().includes(q) ||
        apt.appointmentNumber?.toLowerCase().includes(q)
      );
    }
    return filtered;
  }, [providerFilteredAppointments, statusFilters, categoryFilters, searchQuery]);

  // Get appointments for a specific resource
  const getAppointmentsForResource = (resourceId: string): SchedulerAppointment[] => {
    if (viewMode === 'by_provider') return filteredAppointments.filter(apt => apt.providerId === resourceId);
    // Room view: a visit shows in its main room and in every room booked for its added services.
    const out: SchedulerAppointment[] = [];
    filteredAppointments.forEach(apt => {
      const slots = (apt.roomSlots || []).filter(s => s.resourceId === resourceId);
      const mainCovered = slots.some(s => s.startTime.getTime() === apt.startTime.getTime());
      if (apt.resourceId === resourceId && !mainCovered) out.push(apt);
      slots.forEach(s => out.push({
        ...apt,
        resourceId,
        startTime: s.startTime,
        endTime: s.endTime,
        durationMinutes: Math.max(5, Math.round((s.endTime.getTime() - s.startTime.getTime()) / 60000)),
        serviceName: s.label && s.label !== 'Main visit' ? s.label : apt.serviceName,
      }));
    });
    return out;
  };

  // With Auto Adjust on, each overlapping booking lane gets ~165px so names and IDs stay readable.
  const getColumnWidth = (resourceId: string): number => {
    const base = baseColumnWidth(resourceId);
    const mobileFloor = isMobile && sortedResources.length > 1 ? Math.max(base, 240) : base;
    if (!autoAdjust) return mobileFloor;
    let maxLanes = 1;
    assignLanes(getAppointmentsForResource(resourceId)).forEach(l => { if (l.laneCount > maxLanes) maxLanes = l.laneCount; });
    return Math.max(mobileFloor, maxLanes * 165);
  };

  // Calculate utilization per resource
  const resourceUtilization = useMemo(() => {
    const utilizationMap: Record<string, number> = {};
    const workingMinutes = (config.endHour - config.startHour) * 60;
    
    resources.forEach(resource => {
      const resourceAppointments = getAppointmentsForResource(resource.id);
      const bookedMinutes = resourceAppointments.reduce((sum, apt) => sum + apt.durationMinutes, 0);
      utilizationMap[resource.id] = Math.round((bookedMinutes / workingMinutes) * 100);
    });
    
    return utilizationMap;
  }, [resources, filteredAppointments, viewMode, config.startHour, config.endHour]);


  // Check if a slot is occupied
  const isSlotOccupied = (resourceId: string, slotTime: string): boolean => {
    const resourceAppointments = getAppointmentsForResource(resourceId);
    const [hours, minutes] = slotTime.split(':').map(Number);
    const slotDate = new Date(selectedDate);
    slotDate.setHours(hours, minutes, 0, 0);
    
    return resourceAppointments.some(apt => {
      return slotDate >= apt.startTime && slotDate < apt.endTime;
    });
  };

  // Handle date navigation
  const handlePrevDay = () => {
    const newDate = subDays(selectedDate, 1);
    setSelectedDate(newDate);
    onDateChange?.(newDate);
  };

  const handleNextDay = () => {
    const newDate = addDays(selectedDate, 1);
    setSelectedDate(newDate);
    onDateChange?.(newDate);
  };

  const handleToday = () => {
    const today = new Date();
    setSelectedDate(today);
    onDateChange?.(today);
  };

  // Handle slot click (single click still works)
  const handleSlotClick = (time: string, resource?: Resource) => {
    // Don't open on click if we just finished a drag selection
    if (selectionState.isSelecting) return;
    setSelectedSlot({ time, resource });
    setBookingDrawerOpen(true);
  };

  // === Drag-to-Select Handlers for Time Slot Booking ===
  const handleSlotMouseDown = useCallback((e: React.MouseEvent, resourceId: string, time: string, slotIndex: number) => {
    // Prevent default to avoid text selection
    e.preventDefault();
    // Don't start selection if an appointment is being dragged or slot is occupied
    if (draggedAppointment || isSlotOccupied(resourceId, time)) return;
    
    setSelectionState({
      isSelecting: true,
      startSlot: { resourceId, time, slotIndex },
      endSlotIndex: slotIndex
    });
  }, [draggedAppointment]);

  const handleSlotMouseEnter = useCallback((resourceId: string, slotIndex: number) => {
    if (!selectionState.isSelecting || !selectionState.startSlot) return;
    // Only allow selection within the same resource column
    if (selectionState.startSlot.resourceId !== resourceId) return;
    
    setSelectionState(prev => ({ ...prev, endSlotIndex: slotIndex }));
  }, [selectionState.isSelecting, selectionState.startSlot]);

  const handleSlotMouseUp = useCallback(() => {
    if (!selectionState.isSelecting || !selectionState.startSlot) {
      setSelectionState({ isSelecting: false, startSlot: null, endSlotIndex: null });
      return;
    }
    
    const { startSlot, endSlotIndex } = selectionState;
    const minIndex = Math.min(startSlot.slotIndex, endSlotIndex ?? startSlot.slotIndex);
    const maxIndex = Math.max(startSlot.slotIndex, endSlotIndex ?? startSlot.slotIndex);
    const slotCount = maxIndex - minIndex + 1;
    const duration = slotCount * config.slotInterval;
    
    // Get the earliest time slot
    const startTime = timeSlots[minIndex]?.time || startSlot.time;
    const resource = resources.find(r => r.id === startSlot.resourceId);
    
    // Open booking drawer with pre-filled duration
    setSelectedSlot({ time: startTime, resource, duration });
    setBookingDrawerOpen(true);
    setSelectionState({ isSelecting: false, startSlot: null, endSlotIndex: null });
  }, [selectionState, config.slotInterval, timeSlots, resources]);

  // Global mouse up listener to handle mouse release outside grid
  useEffect(() => {
    const handleGlobalMouseUp = () => {
      if (selectionState.isSelecting) {
        handleSlotMouseUp();
      }
    };
    
    document.addEventListener('mouseup', handleGlobalMouseUp);
    return () => document.removeEventListener('mouseup', handleGlobalMouseUp);
  }, [selectionState.isSelecting, handleSlotMouseUp]);

  // Check if a slot is in the current selection range
  const isSlotInSelectionRange = useCallback((resourceId: string, slotIndex: number) => {
    if (!selectionState.isSelecting || !selectionState.startSlot) return false;
    if (selectionState.startSlot.resourceId !== resourceId) return false;
    
    const minIndex = Math.min(selectionState.startSlot.slotIndex, selectionState.endSlotIndex ?? selectionState.startSlot.slotIndex);
    const maxIndex = Math.max(selectionState.startSlot.slotIndex, selectionState.endSlotIndex ?? selectionState.startSlot.slotIndex);
    return slotIndex >= minIndex && slotIndex <= maxIndex;
  }, [selectionState]);

  // Calculate selection range text for preview
  const getSelectionRangeText = useCallback(() => {
    if (!selectionState.isSelecting || !selectionState.startSlot) return '';
    
    const minIndex = Math.min(selectionState.startSlot.slotIndex, selectionState.endSlotIndex ?? selectionState.startSlot.slotIndex);
    const maxIndex = Math.max(selectionState.startSlot.slotIndex, selectionState.endSlotIndex ?? selectionState.startSlot.slotIndex);
    const slotCount = maxIndex - minIndex + 1;
    const duration = slotCount * config.slotInterval;
    
    const startTime = timeSlots[minIndex]?.time || '';
    const endSlot = timeSlots[maxIndex];
    if (!endSlot) return startTime;
    
    // Calculate end time by adding interval to last slot
    const [endHours, endMinutes] = endSlot.time.split(':').map(Number);
    const endDate = new Date();
    endDate.setHours(endHours, endMinutes + config.slotInterval, 0, 0);
    const endTimeStr = format(endDate, 'HH:mm');
    
    return `${startTime} - ${endTimeStr} (${duration} min)`;
  }, [selectionState, config.slotInterval, timeSlots]);

  // Handle right-click on appointment
  const handleRightClick = (e: React.MouseEvent, appointment: SchedulerAppointment) => {
    e.preventDefault();
    // Use pageX/pageY for accurate positioning even with scrolled containers
    setContextMenu({ x: e.pageX, y: e.pageY, appointment });
  };

  // Handle context menu action
  const handleContextMenuAction = async (action: string, appointment: SchedulerAppointment) => {
    setContextMenu(null);
    setSelectedAppointment(appointment);
    
    switch (action) {
      case 'check_in':
        await updateAppointmentStatus(appointment.id, 'check_in');
        break;
      case 'start_service':
        await updateAppointmentStatus(appointment.id, 'start_service');
        break;
      case 'complete_service':
        await updateAppointmentStatus(appointment.id, 'complete_service');
        break;
      case 'tentative':
        await updateAppointmentStatus(appointment.id, 'tentative');
        break;
      case 'confirm':
        await updateAppointmentStatus(appointment.id, 'confirm');
        break;
      case 'undo_complete':
        await updateAppointmentStatus(appointment.id, 'undo_complete');
        break;
      case 'no_show':
        await updateAppointmentStatus(appointment.id, 'no_show');
        break;
      case 'drop':
        setActiveModal('drop');
        break;
      case 'payment':
        setActiveModal('pos');
        break;
      case 'open_patient_profile': {
        const basePath = window.location.pathname.includes('/clinic-admin') ? '/clinic-admin' : '/doctor';
        navigate(`${basePath}/patient-profile/${appointment.patientId}?appointmentId=${appointment.id}`);
        break;
      }
      case 'view_details':
        setActiveModal('details');
        break;
      case 'consumables':
        setActiveModal('consumables');
        break;
      case 'cancel':
        setActiveModal('delete');
        break;
      case 'view_log':
        setActiveModal('log');
        break;
      case 'redo':
        setActiveModal('redo');
        break;
      case 'rebook':
        setActiveModal('rebook');
        break;
      case 'shuffle':
        setActiveModal('shuffle');
        break;
      case 'move':
        setActiveModal('move');
        break;
      case 'void':
        setActiveModal('void');
        break;
      case 'feedback':
        setActiveModal('feedback');
        break;
      case 'lock':
        setActiveModal('lock');
        break;
      case 'unlock':
        setActiveModal('unlock');
        break;
      case 'last_visits':
        setActiveModal('last_visits');
        break;
      case 'group_bill':
        setActiveModal('group_bill');
        break;
      case 'separate_bill':
        setActiveModal('separate_bill');
        break;
      case 'lab_order':
        setActiveModal('lab_order');
        break;
      case 'send_alert':
        setActiveModal('send_alert');
        break;
      case 'whatsapp_reminder':
        // Reuse SendAlertDialog — its channel defaults to whatsapp
        setActiveModal('send_alert');
        break;
      case 'copy_booking':
        // Clone booking into a new slot — reuses the rebook sheet
        setActiveModal('rebook');
        break;
      case 'print':
        printAppointmentSlip(appointment);
        break;
      case 'print_all':
        printAllSlipsForAppointment(appointment, appointments);
        break;
      case 'add_service':
        setActiveModal('add_service');
        break;
      case 'add_medicine':
        setMedicineIntent(true);
        setActiveModal('details');
        break;
      case 'view_invoice':
        setInvoiceIntent(true);
        setActiveModal('details');
        break;
      case 'edit_patient':
        // Fetch patient data and open edit dialog
        fetchPatientDataForEdit(appointment);
        break;
      case 'start_ai_scan_external': {
        const category = inferScanCategory(appointment.services);
        if (category) {
          launchScanTab(category, appointment);
        } else {
          setPendingScanAppointment(appointment);
          setActiveModal('select_scan_category');
        }
        break;
      }
      default:
        console.log('Unknown action:', action);
    }
  };

  const launchScanTab = async (category: ScanCategory, apt: SchedulerAppointment) => {
    const url = `/doctor/scan/${category}?patientId=${apt.patientId}&appointmentId=${apt.id}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    if (!apt.checkedInAt) {
      try { await updateAppointmentStatus(apt.id, 'check_in'); } catch (e) { console.error(e); }
    }
    if (apt.aiScanStatus !== 'completed' && apt.aiScanStatus !== 'pending') {
      try { await updateAppointmentStatus(apt.id, 'start_ai_scan'); } catch (e) { console.error(e); }
    }
  };

  // Fetch patient data for editing
  const fetchPatientDataForEdit = async (appointment: SchedulerAppointment) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, phone, birth_date, gender, medical_conditions, allergies')
        .eq('id', appointment.patientId)
        .single();

      if (error) throw error;

      setEditPatientData({
        patientId: data.id,
        full_name: data.full_name || '',
        email: data.email,
        phone: data.phone,
        birth_date: data.birth_date,
        gender: data.gender,
        medical_conditions: data.medical_conditions,
        allergies: data.allergies,
      });
      setActiveModal('edit_patient');
    } catch (error) {
      console.error('Error fetching patient data:', error);
      toast.error('Failed to load patient details');
    }
  };

  // Handle appointment card click
  const [glanceOpen, setGlanceOpen] = useState(false);
  const [invoiceIntent, setInvoiceIntent] = useState(false);
  const [medicineIntent, setMedicineIntent] = useState(false);
  useEffect(() => { if (activeModal !== 'details') setMedicineIntent(false); }, [activeModal]);
  const handleAppointmentClick = (appointment: SchedulerAppointment, event?: React.MouseEvent) => {
    setInvoiceIntent(false);
    setSelectedAppointment(appointment);
    if (patientGlance) { setGlanceOpen(true); return; }
    setActiveModal('details');
  };

  // Jump-to-appointment from the patient search: clear filters that could hide
  // the card, scroll it into view, flash it, then open its details.
  const handleJumpToAppointment = (appointment: SchedulerAppointment) => {
    setStatusFilters([]);
    setProviderFilters([]);
    setCategoryFilters([]);
    setSelectedAppointment(appointment);
    setActiveModal('details');
    requestAnimationFrame(() => {
      const el = document.querySelector(`[data-appointment-id="${appointment.id}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
        el.classList.add('ring-2', 'ring-primary', 'ring-offset-2', 'rounded-md');
        setTimeout(() => el.classList.remove('ring-2', 'ring-primary', 'ring-offset-2', 'rounded-md'), 2500);
      }
    });
  };


  // Handle delete confirmation
  const handleDeleteConfirm = async (reason: string, comments: string) => {
    if (!selectedAppointment) return;
    
    try {
      await supabase
        .from('appointments')
        .update({
          status: 'cancelled',
          deleted_at: new Date().toISOString(),
          deletion_reason: reason,
          deletion_comments: comments,
        })
        .eq('id', selectedAppointment.id);
      
      toast.success('Appointment cancelled');
      await fetchAppointments();
    } catch (error) {
      console.error('Error cancelling appointment:', error);
      toast.error('Failed to cancel appointment');
    } finally {
      setActiveModal(null);
      setSelectedAppointment(null);
    }
  };

  // Generic refresh handler for dialogs
  const handleDialogSuccess = async () => {
    await fetchAppointments();
    setActiveModal(null);
    setSelectedAppointment(null);
  };

  // Handle payment complete - refresh appointments and update UI immediately
  const handlePaymentComplete = async (updatedAppointment: SchedulerAppointment) => {
    // Fetch fresh appointment data
    await fetchAppointments();
    
    // Find the updated appointment from the refreshed data
    // We close all modals to ensure fresh state on next open
    setActiveModal(null);
    setSelectedAppointment(null);
    
    toast.success('Payment completed successfully');
  };

  // Handle branch change
  const handleBranchChange = (branchId: string) => {
    setSelectedBranchId(branchId);
  };

  // Drag and drop handlers
  const handleDragStart = useCallback((appointment: SchedulerAppointment) => {
    setDraggedAppointment(appointment);
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggedAppointment(null);
    setDropTarget(null);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, resourceId: string, time: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDropTarget({ resourceId, time });
  }, []);

  const handleDragLeave = useCallback(() => {
    setDropTarget(null);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent, resourceId: string, time: string) => {
    e.preventDefault();
    const appointmentId = e.dataTransfer.getData('appointmentId');
    const apt = appointments.find(a => a.id === appointmentId);
    
    if (!apt) {
      setDropTarget(null);
      setDraggedAppointment(null);
      return;
    }

    // Calculate new start time
    const [hours, minutes] = time.split(':').map(Number);
    const newStartTime = new Date(selectedDate);
    newStartTime.setHours(hours, minutes, 0, 0);

    // Find resource name
    const resource = resources.find(r => r.id === resourceId);

    // Show confirmation dialog
    setRescheduleDialog({
      appointment: apt,
      newTime: newStartTime,
      newResourceId: resourceId,
      newResourceName: resource?.name || ''
    });

    setDropTarget(null);
    setDraggedAppointment(null);
  }, [appointments, resources, selectedDate]);

  const { settings: trainingSettings, isLoading: trainingSettingsLoading, error: trainingSettingsError } = useTrainingWorkflowSettings(clinicId);
  const handleConfirmReschedule = useCallback(async (notifyPatient: boolean) => {
    if (!rescheduleDialog) return;

    setRescheduling(true);
    const success = await rescheduleAppointment(
      rescheduleDialog.appointment.id,
      rescheduleDialog.newResourceId,
      rescheduleDialog.newTime,
      viewMode,
      notifyPatient
    );
    setRescheduling(false);

    if (success) {
      setRescheduleDialog(null);
    }
  }, [rescheduleDialog, rescheduleAppointment, viewMode]);

  // Split resources into staff and rooms
  const staffResources = resources.filter(r => r.type === 'doctor');
  const roomResources = resources.filter(r => r.type === 'room');

  // Per-user column reorder (persisted in localStorage, scoped per clinic + branch + viewMode)
  const { sortedResources, reorder: reorderColumns, reset: resetColumnOrder, isCustomized: hasCustomOrder } =
    useColumnOrder(viewMode, resources, { clinicId: clinicId ?? null, branchId: effectiveBranchId ?? null });
  const [draggedColumnId, setDraggedColumnId] = useState<string | null>(null);
  const [dropIndicator, setDropIndicator] = useState<{ targetId: string; side: 'left' | 'right' } | null>(null);
  const [keyboardGrabbedId, setKeyboardGrabbedId] = useState<string | null>(null);
  const liveRegionRef = useRef<HTMLDivElement>(null);
  const headerRowRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const horizontalScrollRef = useRef<HTMLDivElement>(null);
  const hasUserScrolledRef = useRef(false);
  const lastScrollKeyRef = useRef<string>('');

  const announce = useCallback((msg: string) => {
    if (liveRegionRef.current) liveRegionRef.current.textContent = msg;
  }, []);

  const focusHeader = useCallback((id: string) => {
    requestAnimationFrame(() => {
      const el = headerRowRef.current?.querySelector<HTMLElement>(`[data-resource-id="${id}"]`);
      el?.focus();
    });
  }, []);

  const handleHeaderKeyDown = useCallback((e: React.KeyboardEvent, resourceId: string, index: number) => {
    const ids = sortedResources.map(r => r.id);
    const total = ids.length;

    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (keyboardGrabbedId === resourceId) {
        setKeyboardGrabbedId(null);
        announce(`Dropped ${sortedResources[index]?.name} at position ${index + 1} of ${total}.`);
      } else {
        setKeyboardGrabbedId(resourceId);
        announce(`Picked up ${sortedResources[index]?.name}. Use left and right arrows to move, space to drop, escape to cancel.`);
      }
      return;
    }

    if (e.key === 'Escape' && keyboardGrabbedId) {
      e.preventDefault();
      setKeyboardGrabbedId(null);
      announce('Reorder cancelled.');
      return;
    }

    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const dir = e.key === 'ArrowLeft' ? -1 : 1;
      const targetIdx = index + dir;
      if (targetIdx < 0 || targetIdx >= total) return;
      e.preventDefault();
      if (keyboardGrabbedId === resourceId) {
        reorderColumns(resourceId, ids[targetIdx]);
        announce(`${sortedResources[index]?.name} moved to position ${targetIdx + 1} of ${total}.`);
        focusHeader(resourceId);
      } else {
        focusHeader(ids[targetIdx]);
      }
      return;
    }

    if (e.key === 'Home' || e.key === 'End') {
      const targetIdx = e.key === 'Home' ? 0 : total - 1;
      if (targetIdx === index) return;
      e.preventDefault();
      if (keyboardGrabbedId === resourceId) {
        // Move stepwise to preserve reorder semantics
        const step = targetIdx > index ? 1 : -1;
        let cur = index;
        while (cur !== targetIdx) {
          reorderColumns(resourceId, ids[cur + step]);
          cur += step;
        }
        announce(`${sortedResources[index]?.name} moved to position ${targetIdx + 1} of ${total}.`);
        focusHeader(resourceId);
      } else {
        focusHeader(ids[targetIdx]);
      }
    }
  }, [sortedResources, keyboardGrabbedId, reorderColumns, announce, focusHeader]);

  // Get current branch name
  const currentBranchName = !effectiveBranchId
    ? 'All Branches'
    : branches.find(b => b.id === effectiveBranchId)?.branch_name || 'Select Branch';

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96 bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <CalendarClinicContext.Provider value={clinicId}>
    <div className="flex flex-col h-full min-w-0 max-w-full bg-white dark:bg-card rounded-2xl border border-neutral-200 dark:border-border shadow-[0_2px_10px_rgba(0,0,0,0.04)] overflow-hidden relative">
      {procCheckIn && (
        <ProcedureCheckInDialog
          open={!!procCheckIn}
          onOpenChange={(o) => { if (!o) { setProcCheckIn(null); fetchAppointments(); } }}
          onCheckInSuccess={() => fetchAppointments()}
          session={procCheckIn}
        />
      )}
      {/* Header Bar - Only shown when not controlled externally */}
      {!hideHeader && (
        <header className={cn(
          "glass-surface z-40",
          isTablet
            ? "flex flex-col gap-2 px-3 py-2"
            // Wraps instead of clipping once the sidebar is expanded on a narrow
            // desktop / tablet-landscape viewport.
            : "flex items-center flex-wrap gap-x-3 gap-y-2 min-h-16 px-4 lg:px-6 py-2"
        )}>
          <div className={cn(
            "flex items-center gap-3 min-w-0",
            isTablet ? "w-full flex-wrap" : "flex-wrap gap-x-3 gap-y-2"
          )}>
            <h1 className={cn("font-bold text-foreground tracking-tight shrink-0", isTablet ? "text-base" : "text-base xl:text-xl")}>Appointment Book</h1>
            
            {/* View Switcher */}
            <div className="bg-muted/60 backdrop-blur-sm p-0.5 rounded-full flex text-xs font-medium">
              <button 
                onClick={() => setViewMode('by_provider')}
                className={cn(
                  'px-3 py-1.5 rounded-full transition-all duration-200',
                  viewMode === 'by_provider' 
                    ? 'bg-background text-primary shadow-sm' 
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {isTablet ? 'Providers' : 'Service Providers'}
              </button>
              <button 
                onClick={() => setViewMode('by_room')}
                className={cn(
                  'px-3 py-1.5 rounded-full transition-all duration-200',
                  viewMode === 'by_room' 
                    ? 'bg-background text-primary shadow-sm' 
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Rooms
              </button>
            </div>

            {!isTablet && <div className="h-6 w-px bg-border" />}

            {/* Layout Mode Toggle */}
            {!isTablet && <LayoutModeToggle value={layoutMode} onChange={setLayoutMode} />}
            <Button
              variant={autoAdjust ? 'default' : 'outline'}
              size="sm"
              className="h-8 text-xs"
              onClick={toggleAutoAdjust}
              title="Widen doctor columns automatically when bookings overlap"
            >
              Auto Adjust: {autoAdjust ? 'ON' : 'OFF'}
            </Button>

            {hasCustomOrder && !isTablet && (
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 text-xs h-8"
                onClick={resetColumnOrder}
                title="Reset column order"
                aria-label="Reset column order to default"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset order
              </Button>
            )}

            {!isTablet && <div className="h-6 w-px bg-border" />}

            {/* Branch Selector - Real Data */}
            <Select value={branchSelectValue} onValueChange={handleBranchChange}>
              <SelectTrigger className={cn("h-9 rounded-full bg-muted/50 border-border/30 hover:bg-muted/80 transition-colors", isTablet ? "w-[150px] ml-auto" : "w-[180px]")}>
                <MapPin size={16} className="text-primary mr-2" />
                <SelectValue placeholder="Select Branch">
                  {currentBranchName}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="bg-popover rounded-xl">
                <SelectItem value="all">All Branches</SelectItem>
                {branches.map(branch => (
                  <SelectItem key={branch.id} value={branch.id}>
                    {branch.branch_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>


          <div className={cn(isTablet ? "flex items-center gap-2 w-full" : "flex items-center gap-3 flex-1 min-w-0 justify-end")}>
          {/* Middle: Patient search */}
          <CalendarPatientSearch
            appointments={appointments}
            onJumpToAppointment={handleJumpToAppointment}
            onBookNew={() => {
              setSelectedSlot(null);
              setBookingDrawerOpen(true);
            }}
            className={cn(isTablet ? "flex-1 min-w-0" : "min-w-[14rem] sm:w-60 md:w-64 lg:w-72 xl:w-80")}
          />


          {/* Right: action cluster (always visible) */}
          <div className={cn("flex items-center shrink-0", isTablet ? "gap-1.5" : "gap-3")}>

            {/* Date Navigation */}
            <div className="flex items-center bg-muted/60 backdrop-blur-sm rounded-full p-0.5">
              <button 
                onClick={handlePrevDay}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-background shadow-sm transition"
              >
                <ChevronLeft size={16} />
              </button>
              <Popover modal={false} open={gridDatePickerOpen} onOpenChange={setGridDatePickerOpen}>
                <PopoverTrigger asChild>
                  <button 
                    type="button"
                    className={cn("font-semibold text-sm flex items-center gap-2 hover:bg-background/80 rounded-full transition py-1 cursor-pointer", isTablet ? "px-2" : "px-4")}
                    title="Click to pick a date"
                  >
                    <Calendar size={14} className="text-primary" /> 
                    {format(selectedDate, isTablet ? 'dd MMM' : 'EEE, dd MMM yyyy')}
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 z-popup pointer-events-auto shadow-xl border rounded-xl" align="center" onClick={(e) => e.stopPropagation()}>
                  <CalendarPicker
                    mode="single"
                    selected={selectedDate}
                    onSelect={(d) => {
                      if (d) {
                        setSelectedDate(d);
                        onDateChange?.(d);
                        setGridDatePickerOpen(false);
                      }
                    }}
                    initialFocus
                    className="pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
              <button 
                onClick={handleNextDay}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-background shadow-sm transition"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {/* Multi-date search */}
            <MultiDateAppointmentSearch
              clinicId={clinicId}
              doctorId={propDoctorId}
              branchId={effectiveBranchId}
              onSelectDate={(d) => { setSelectedDate(d); onDateChange?.(d); }}
            />

            {/* Filter Button */}
            <Button 
              variant={filtersOpen ? "secondary" : "outline"} 
              size="sm" 
              className="gap-2"
              onClick={toggleFilters}
            >
              <Filter className="w-4 h-4" />
              <span className={cn(isTablet && "hidden")}>Filters</span>
              {(statusFilters.length > 0 || providerFilters.length > 0 || categoryFilters.length > 0) && (
                <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 justify-center">
                  {statusFilters.length + providerFilters.length + categoryFilters.length}
                </Badge>
              )}
            </Button>

            {/* Legends Button */}
            <Button 
              variant={legendsOpen ? "secondary" : "outline"} 
              size="sm" 
              className="gap-2"
              onClick={toggleLegends}
            >
              <Info className="w-4 h-4" />
              <span className={cn(isTablet && "hidden")}>Legends</span>
            </Button>
            
            {/* Quick Book Button */}
            <Button 
              onClick={onQuickBook ?? (() => {
                // No forced 09:00 — the unified form asks for a slot.
                setSelectedSlot(null);
                setBookingDrawerOpen(true);
              })}
              className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2 shadow-md rounded-full"
            >
              <Plus size={18} /> <span className={cn(isTablet && "hidden")}>Quick Book</span>
            </Button>
          </div>
          </div>
        </header>
      )}


      {/* Mobile compact toolbar when desktop header is injected via layout */}
      {hideHeader && (
        <div className="md:hidden flex flex-col gap-1.5 px-2.5 py-2 border-b border-neutral-200 dark:border-border/50 bg-white dark:bg-background/95 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center bg-[#FAF8F4] dark:bg-muted/60 rounded-lg p-0.5 border border-neutral-200 dark:border-border/30 shrink-0">
              <button
                type="button"
                onClick={handlePrevDay}
                className="w-7 h-7 !min-w-0 !min-h-0 flex items-center justify-center rounded-md hover:bg-neutral-950 hover:text-white transition-all duration-150"
                aria-label="Previous day"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="px-2 text-xs font-semibold text-neutral-900 dark:text-foreground whitespace-nowrap">
                {format(selectedDate, 'EEE, dd MMM')}
              </span>
              <button
                type="button"
                onClick={handleNextDay}
                className="w-7 h-7 !min-w-0 !min-h-0 flex items-center justify-center rounded-md hover:bg-neutral-950 hover:text-white transition-all duration-150"
                aria-label="Next day"
              >
                <ChevronRight size={14} />
              </button>
            </div>

            <div className="flex items-center gap-1.5 ml-auto shrink-0">
              <div className="bg-neutral-100 dark:bg-muted/60 p-0.5 rounded-lg flex text-[11px] font-medium border border-neutral-200 dark:border-border/30">
                <button
                  type="button"
                  onClick={() => handleViewModeChange('by_provider')}
                  className={cn('px-2 py-1 !min-h-0 rounded-md transition-all duration-150', viewMode === 'by_provider' ? 'bg-neutral-950 text-white shadow-sm font-semibold' : 'text-neutral-600 hover:bg-neutral-200/80 hover:text-neutral-950')}
                >
                  Providers
                </button>
                <button
                  type="button"
                  onClick={() => handleViewModeChange('by_room')}
                  className={cn('px-2 py-1 !min-h-0 rounded-md transition-all duration-150', viewMode === 'by_room' ? 'bg-neutral-950 text-white shadow-sm font-semibold' : 'text-neutral-600 hover:bg-neutral-200/80 hover:text-neutral-950')}
                >
                  Rooms
                </button>
              </div>
              <Button
                type="button"
                size="sm"
                className="h-7 !min-h-0 px-2.5 rounded-lg text-xs gap-1 bg-neutral-950 hover:bg-neutral-800 hover:shadow-md transition-all duration-150 text-white font-semibold"
                onClick={() => onQuickBook ? onQuickBook() : setIsNewBookingOpen(true)}
              >
                <Plus size={13} /> Book
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Filters Panel */}
      <CalendarFiltersPanel
        isOpen={filtersOpen}
        onClose={() => onFiltersToggle?.() ?? setInternalFiltersOpen(false)}
        statusFilters={statusFilters}
        onStatusFiltersChange={setStatusFilters}
        providerFilters={providerFilters}
        onProviderFiltersChange={setProviderFilters}
        categoryFilters={categoryFilters}
        onCategoryFiltersChange={setCategoryFilters}
        resources={resources}
        onApply={() => onFiltersToggle?.() ?? setInternalFiltersOpen(false)}
        onReset={() => {
          setStatusFilters([]);
          setProviderFilters([]);
          setCategoryFilters([]);
        }}
      />


      {(() => {
        const totalCount = providerFilteredAppointments.filter(a => calendarStatusVisible(a.status, [])).length;
        const activePill = QUICK_STATUS_PILLS.find((pill) =>
          pill.statuses.length === 0
            ? statusFilters.length === 0
            : pill.statuses.every((st) => statusFilters.includes(st)) && statusFilters.length === pill.statuses.length
        ) || QUICK_STATUS_PILLS[0];
        const activeCount = providerFilteredAppointments.filter(a => calendarStatusVisible(a.status, activePill.statuses)).length;

        return (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-white dark:bg-muted/20 border-b border-neutral-200 dark:border-border shrink-0">
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-900 hover:bg-neutral-50 transition-colors"
                >
                  <span className={cn('w-2 h-2 rounded-full shrink-0', activePill.dotClass)} />
                  <span>Status: {activePill.label}</span>
                  <span className="rounded-full bg-neutral-100 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-neutral-700">
                    {activeCount}
                  </span>
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-60 p-1.5">
                <div className="space-y-0.5">
                  {QUICK_STATUS_PILLS.map((pill) => {
                    const active = pill.statuses.length === 0
                      ? statusFilters.length === 0
                      : pill.statuses.every((st) => statusFilters.includes(st)) && statusFilters.length === pill.statuses.length;
                    const count = pill.statuses.length === 0
                      ? totalCount
                      : providerFilteredAppointments.filter(a => calendarStatusVisible(a.status, pill.statuses)).length;
                    return (
                      <button
                        key={pill.label}
                        type="button"
                        onClick={() => setStatusFilters(active && pill.statuses.length ? [] : pill.statuses)}
                        className={cn(
                          'w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                          active
                            ? 'bg-neutral-950 text-white'
                            : 'text-neutral-800 hover:bg-neutral-100'
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <span className={cn('w-2 h-2 rounded-full shrink-0', active ? 'bg-white' : pill.dotClass)} />
                          <span>{pill.title || pill.label}</span>
                        </span>
                        <span className={cn('tabular-nums text-[11px] font-semibold', active ? 'text-neutral-300' : 'text-neutral-500')}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>
          </div>
        );
      })()}

      {/* Calendar Grid */}
      <ScrollArea
        ref={scrollAreaRef}
        className="flex-1 min-w-0 w-full relative bg-background/50"
        onScrollCapture={() => { hasUserScrolledRef.current = true; }}
      >
        {layoutMode === 'vertical_day' ? (
        <div className="flex min-w-full relative">
          <NowLine
            selectedDate={selectedDate}
            startHour={config.startHour}
            endHour={config.endHour}
            slotInterval={config.slotInterval}
            slotHeight={slotHeight}
            minuteToY={minuteToY}
          />

          {/* Time Column */}
          <div className="sticky left-0 z-30 border-r border-neutral-200 dark:border-border/30 w-14 sm:w-16 flex-shrink-0 bg-white dark:bg-muted/40" style={{ paddingTop: '58px' }}>
            {timeSlots.map((slot, index) => (
              <div 
                key={slot.time} 
                className={cn("border-b text-center font-medium relative group/row", slot.minute === 0 ? 'border-neutral-200 dark:border-border/30' : 'border-neutral-100 dark:border-border/15', slotHeights[index] === BREAK_ROW_HEIGHT ? 'bg-neutral-100 dark:bg-muted/60 overflow-hidden' : 'pt-1')}
                style={{ height: `${slotHeights[index]}px` }}
              >
                {slotHeights[index] === BREAK_ROW_HEIGHT ? (
                  slotHeights[index - 1] !== BREAK_ROW_HEIGHT ? (
                    <span className="block text-[8px] leading-[12px] uppercase tracking-wider text-muted-foreground">Break</span>
                  ) : null
                ) : slot.minute === 0 ? (
                  <span className="text-[11px] font-semibold text-[#3D4A42] dark:text-foreground/70 tabular-nums">
                    {format(new Date().setHours(slot.hour, 0, 0, 0), 'h:mm a')}
                  </span>
                ) : (
                  <span className="text-[9px] text-[#9A9389] dark:text-muted-foreground/50 tabular-nums">
                    :{slot.minute}
                  </span>
                )}
                
                {/* Row Resize Handle - Only on hour marks for cleaner UX */}
                {slot.minute === 0 && (
                  <div 
                    className={cn(
                      "absolute bottom-0 left-0 right-0 h-1 cursor-row-resize z-20",
                      "hover:bg-primary/50 active:bg-primary",
                      isRowResizing && "bg-primary"
                    )}
                    onMouseDown={startRowResize}
                  >
                    <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-0.5 rounded-full opacity-0 group-hover/row:opacity-100 bg-primary transition-opacity" />
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Grid Columns */}
          <div className="flex-1 min-w-0">
              {/* Headers share the body's proportional resource widths and scroll container. */}
            <div ref={headerRowRef} className="flex w-full min-w-max h-[58px] border-b border-neutral-200 dark:border-border/30 sticky top-0 bg-white/95 dark:bg-card/95 backdrop-blur-sm z-20 flex-nowrap">
              <div ref={liveRegionRef} role="status" aria-live="polite" aria-atomic="true" className="sr-only" />
              <p id="calendar-reorder-instructions" className="sr-only">
                Use arrow keys to move focus between columns. Press space to pick up a column, then arrow left or right to move it. Press space again to drop, or escape to cancel.
              </p>
              {sortedResources.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
                  No {viewMode === 'by_provider' ? 'providers' : 'rooms'} available
                </div>
              ) : (
                sortedResources.map((resource, colIndex) => (
                  <div 
                    key={resource.id} 
                    data-resource-id={resource.id}
                    role="button"
                    tabIndex={0}
                    aria-roledescription="Draggable column"
                    aria-label={`${resource.name}, column ${colIndex + 1} of ${sortedResources.length}. Press space to pick up, arrow left or right to move, space to drop, escape to cancel.`}
                    aria-grabbed={keyboardGrabbedId === resource.id}
                    aria-describedby="calendar-reorder-instructions"
                    onKeyDown={(e) => handleHeaderKeyDown(e, resource.id, colIndex)}
                    draggable
                    onDragStart={(e) => {
                      setDraggedColumnId(resource.id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', resource.id);
                    }}
                    onDragEnd={() => { setDraggedColumnId(null); setDropIndicator(null); }}
                    onDragOver={(e) => {
                      if (!draggedColumnId || draggedColumnId === resource.id) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      const rect = e.currentTarget.getBoundingClientRect();
                      const side: 'left' | 'right' = (e.clientX - rect.left) < rect.width / 2 ? 'left' : 'right';
                      // Skip indicator when it would represent a no-op (adjacent to source)
                      const ids = sortedResources.map(r => r.id);
                      const srcIdx = ids.indexOf(draggedColumnId);
                      const tgtIdx = ids.indexOf(resource.id);
                      if (side === 'left' && srcIdx === tgtIdx - 1) { setDropIndicator(null); return; }
                      if (side === 'right' && srcIdx === tgtIdx + 1) { setDropIndicator(null); return; }
                      setDropIndicator(prev => (prev?.targetId === resource.id && prev.side === side) ? prev : { targetId: resource.id, side });
                    }}
                    onDragLeave={() => setDropIndicator(prev => prev?.targetId === resource.id ? null : prev)}
                    onDrop={(e) => {
                      e.preventDefault();
                      const src = draggedColumnId || e.dataTransfer.getData('text/plain');
                      const side = dropIndicator?.targetId === resource.id ? dropIndicator.side : 'before';
                      if (src && src !== resource.id) {
                        reorderColumns(src, resource.id, side === 'right' ? 'after' : 'before');
                      }
                      setDraggedColumnId(null);
                      setDropIndicator(null);
                    }}
                    className={cn(
                      "border-r border-border/30 hover:bg-muted/50 transition-all duration-200 group flex items-center gap-2 px-3 relative cursor-grab active:cursor-grabbing",
                      "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 focus-visible:z-10",
                      resizingColumnId === resource.id && "bg-primary/10",
                      draggedColumnId === resource.id && "opacity-40",
                      keyboardGrabbedId === resource.id && "ring-2 ring-primary bg-primary/10"
                    )}
                    style={{ flex: `${getColumnWidth(resource.id)} 0 ${getColumnWidth(resource.id)}px`, minWidth: `${getColumnWidth(resource.id)}px` }}
                    title="Drag or press space to reorder column"
                  >
                    {dropIndicator?.targetId === resource.id && dropIndicator.side === 'left' && (
                      <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary rounded-full shadow-[0_0_10px_hsl(var(--primary))] pointer-events-none z-20 animate-in fade-in" />
                    )}
                    {dropIndicator?.targetId === resource.id && dropIndicator.side === 'right' && (
                      <div className="absolute right-0 top-0 bottom-0 w-1 bg-primary rounded-full shadow-[0_0_10px_hsl(var(--primary))] pointer-events-none z-20 animate-in fade-in" />
                    )}
                    <GripVertical className="w-3.5 h-3.5 text-muted-foreground/40 group-hover:text-muted-foreground/80 transition-colors flex-shrink-0" />
                    <Avatar className="w-8 h-8 flex-shrink-0 ring-1 ring-[#1B4332]/15 dark:ring-primary/20 flex">
                      <AvatarImage src={resource.avatarUrl} />
                      <AvatarFallback className="text-xs bg-[#E8F0EC] text-[#1B4332] dark:bg-primary/10 dark:text-primary font-bold">
                        {resource.name.split(' ').map(n => n[0]).join('').substring(0, 2)}
                      </AvatarFallback>
                    </Avatar>
                    
                    <div className="overflow-hidden flex-1 min-w-0">
                      <div className="text-sm font-bold text-foreground truncate flex items-center gap-2">
                        <span title={resource.name} className={cn("truncate", resource.isAvailable === false && "text-muted-foreground")}>{shortResourceName(resource.name, resource.type)}</span>
                        {resource.isAvailable === false && (
                          <span className="flex-shrink-0 text-[9px] uppercase tracking-wide font-semibold px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground border border-border">
                            Off
                          </span>
                        )}
                      </div>
                    <button
                      type="button"
                      title="View 360° analytics"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (resource.type === 'doctor') setDoctor360Id(resource.id);
                        else setRoom360Id(resource.id);
                      }}
                      className="absolute top-1 right-3 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-primary/10 z-30"
                    >
                      <BarChart3 className="w-3.5 h-3.5 text-primary" />
                    </button>
                      <div className="text-[11px] text-[#6B726D] dark:text-muted-foreground font-medium flex items-center gap-2 whitespace-nowrap">
                        <span className="whitespace-nowrap">{resource.type === 'doctor' ? (resource.role === 'therapist' ? (resource.roleLabel || 'Therapist') : resource.roleLabel === 'FRONT DESK' ? 'Front Desk' : 'Doctor') : 'Room'}</span>
                        {/* Utilization as mini progress bar */}
                        <div className="ml-auto flex-shrink-0 flex items-center gap-1.5">
                          <div className="w-8 h-1.5 bg-muted rounded-full overflow-hidden">
                            <div 
                              className={cn(
                                "h-full rounded-full transition-all duration-300",
                                (resourceUtilization[resource.id] || 0) >= 75 && 'bg-scoring-excellent',
                                (resourceUtilization[resource.id] || 0) >= 50 && (resourceUtilization[resource.id] || 0) < 75 && 'bg-scoring-average',
                                (resourceUtilization[resource.id] || 0) < 50 && 'bg-muted-foreground/30'
                              )}
                              style={{ width: `${resourceUtilization[resource.id] || 0}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-muted-foreground font-medium">
                            {resourceUtilization[resource.id] || 0}%
                          </span>
                    </div>
                      </div>
                    </div>

                    {/* Column Resize Handle - Excel style */}
                    <div 
                      aria-hidden="true"
                      tabIndex={-1}
                      className={cn(
                        "absolute top-0 right-0 w-1 h-full cursor-col-resize z-30 group/handle",
                        "hover:bg-primary/50 active:bg-primary",
                        resizingColumnId === resource.id && "bg-primary"
                      )}
                      onMouseDown={(e) => { e.stopPropagation(); startColumnResize(e, resource.id); }}
                    >
                      <div className={cn(
                        "absolute top-1/2 right-0 -translate-y-1/2 w-1 h-8 rounded-full transition-opacity",
                        "opacity-0 group-hover/handle:opacity-100 bg-primary"
                      )} />
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Grid Body */}
            {resources.length > 0 && (
              <div className="relative">
                <div className="flex w-full min-w-max absolute inset-0 z-0">
                  {sortedResources.map(resource => (
                    <div 
                      key={resource.id} 
                      className="border-r border-border/20 bg-background/50 relative"
                      style={{ flex: `${getColumnWidth(resource.id)} 0 ${getColumnWidth(resource.id)}px`, minWidth: `${getColumnWidth(resource.id)}px` }}
                    >
                      {resource.isAvailable === false && (
                        <div
                          className="absolute inset-0 z-20 cursor-not-allowed bg-muted/60 backdrop-blur-[1px] flex items-start justify-center pt-16"
                          style={{
                            backgroundImage:
                              'repeating-linear-gradient(45deg, hsl(var(--muted-foreground)/0.08) 0 8px, transparent 8px 16px)',
                          }}
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => e.stopPropagation()}
                          title={resource.unavailableReason || 'Not scheduled for this day'}
                        >
                          <div className="px-3 py-2 rounded-lg bg-card border border-border shadow-sm text-center max-w-[90%]">
                            <p className="text-xs font-semibold text-foreground">Not scheduled</p>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              {resource.unavailableReason || 'No schedule for the day'}
                            </p>
                          </div>
                        </div>
                      )}
                      {timeSlots.map((slot, slotIndex) => {
                        const slotKey = `${resource.id}-${slot.time}`;
                        const isOccupied = isSlotOccupied(resource.id, slot.time);
                        const slotMinuteTotal = slot.hour * 60 + slot.minute;
                        const isClinicClosed = clinicDayHours?.isClosed ?? false;
                        const isOutsideClinic = isSlotOutsideClinicHours(clinicDayHours, slotMinuteTotal, config.slotInterval);
                        const isBreak = isSlotInClinicBreak(clinicDayHours, slotMinuteTotal, config.slotInterval);
                        const isOutsideDoctor = resource.workingHours
                          ? (slotMinuteTotal < resource.workingHours.startMinutes || slotMinuteTotal + config.slotInterval > resource.workingHours.endMinutes)
                          : false;
                        const isOffHours = isClinicClosed || isOutsideClinic || isOutsideDoctor;
                        const isHovered = hoveredSlot === slotKey && !isOccupied && !isOffHours && !draggedAppointment && !selectionState.isSelecting;
                        const isDropTarget = dropTarget?.resourceId === resource.id && dropTarget?.time === slot.time && !isOffHours;
                        const isInSelection = isSlotInSelectionRange(resource.id, slotIndex);
                        const isLastInSelection = isInSelection && 
                          slotIndex === Math.max(selectionState.startSlot?.slotIndex ?? 0, selectionState.endSlotIndex ?? 0);
                        
                        return (
                          <div 
                            key={slot.time}
                            data-slot-index={slotIndex}
                            data-resource-id={resource.id}
                            title={isOffHours ? (isBreak ? 'Clinic break (closed)' : isOutsideClinic ? 'Outside clinic hours' : 'Outside scheduled working hours') : undefined}
                            className={cn(
                              'border-b relative group transition-all duration-100 select-none',
                              slot.minute === 0 ? 'border-neutral-200 dark:border-border/40' : 'border-neutral-100 dark:border-border/15 border-dashed',
                              slot.minute === 0 && 'bg-white dark:bg-muted/20',
                              isOffHours && !isOccupied && 'bg-neutral-50/80 dark:bg-muted/35 cursor-not-allowed opacity-75',
                              isBreak && 'bg-neutral-100/80 dark:bg-muted/70 border-border/0',
                              !isOccupied && !isOffHours && !draggedAppointment && 'cursor-pointer hover:bg-neutral-950/[0.03]',
                              isHovered && 'bg-neutral-950/[0.05] ring-1 ring-inset ring-neutral-900/15',
                              isDropTarget && 'bg-neutral-950/10 ring-2 ring-inset ring-neutral-900',
                              isInSelection && 'bg-neutral-950/15 ring-2 ring-inset ring-neutral-900 z-10',
                              selectionState.isSelecting && !isOccupied && !isOffHours && 'cursor-ns-resize'
                            )}
                            style={{
                              height: `${slotHeights[slotIndex]}px`,
                              ...(isBreak ? { backgroundImage: 'none' } : isOffHours && !isOccupied ? {
                                backgroundImage: 'repeating-linear-gradient(45deg, hsl(var(--muted-foreground)/0.06) 0 8px, transparent 8px 16px)'
                              } : {})
                            }}
                            onMouseDown={(e) => {
                              if (isOffHours) {
                                toast.error(isOutsideClinic ? 'Clinic is closed at this hour' : 'Doctor is not scheduled at this hour');
                                return;
                              }
                              if (!isOccupied && !draggedAppointment) {
                                handleSlotMouseDown(e, resource.id, slot.time, slotIndex);
                              }
                            }}
                            onMouseEnter={() => {
                              if (selectionState.isSelecting) {
                                handleSlotMouseEnter(resource.id, slotIndex);
                              } else if (!isOccupied && !isOffHours && !draggedAppointment) {
                                setHoveredSlot(slotKey);
                              }
                            }}
                            onMouseLeave={() => !selectionState.isSelecting && setHoveredSlot(null)}
                            onDragOver={(e) => !isOffHours && handleDragOver(e, resource.id, slot.time)}
                            onDragLeave={handleDragLeave}
                            onDrop={(e) => !isOffHours && handleDrop(e, resource.id, slot.time)}
                          >
                            {/* Selection range preview tooltip */}
                            {isLastInSelection && (
                              <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground px-2 py-1 rounded text-[10px] font-medium shadow-lg whitespace-nowrap z-50 pointer-events-none">
                                {getSelectionRangeText()}
                              </div>
                            )}
                            {isHovered && !selectionState.isSelecting && (
                              <div className="absolute inset-0 flex items-center justify-center gap-1 animate-in fade-in duration-150">
                                <div className="flex items-center gap-1 bg-neutral-950 text-white px-2.5 py-0.5 rounded-md text-[10px] font-medium shadow-sm">
                                  <Plus size={10} />
                                  <span>Drag to select</span>
                                </div>
                              </div>
                            )}
                            {isDropTarget && draggedAppointment && (
                              <div className="absolute inset-0 flex items-center justify-center gap-1 animate-in fade-in duration-100">
                                <div className="flex items-center gap-1 bg-primary text-primary-foreground px-2 py-0.5 rounded text-[10px] font-medium shadow-sm">
                                  Drop here - {slot.time}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>

                {/* Appointments Overlay */}
                <div 
                  className="relative z-10 pointer-events-none" 
                  style={{ height: `${totalHeight}px` }}
                >
                  <div className="flex w-full min-w-max h-full">
                    {sortedResources.map(resource => (
                      <div 
                        key={resource.id} 
                        className="relative pointer-events-none"
                        style={{ flex: `${getColumnWidth(resource.id)} 0 ${getColumnWidth(resource.id)}px`, minWidth: `${getColumnWidth(resource.id)}px` }}
                      >
                        {(() => {
                          const appts = getAppointmentsForResource(resource.id);
                          const laneMap = assignLanes(appts);
                          return appts.map(appointment => {
                            const lane = laneMap.get(appointment.id);
                            return (
                              <div key={appointment.id} data-appointment-id={appointment.id}>
                              <AppointmentCard
                                appointment={appointment}
                                startHour={config.startHour}
                                slotInterval={config.slotInterval}
                                slotHeight={slotHeight}
                                topPx={minuteToY((appointment.startTime.getHours() * 60 + appointment.startTime.getMinutes()))}
                                endPx={minuteToY((appointment.startTime.getHours() * 60 + appointment.startTime.getMinutes()) + appointment.durationMinutes)}
                                viewMode={viewMode}
                                onClick={handleAppointmentClick}
                                onContextMenu={handleRightClick}
                                onDragStart={handleDragStart}
                                onDragEnd={handleDragEnd}
                                isDragging={draggedAppointment?.id === appointment.id}
                                onResize={(apt, mins) => resizeAppointment(apt.id, mins)}
                                onAIScanClick={(apt) => handleContextMenuAction('start_ai_scan_external', apt)}
                                laneIndex={lane?.laneIndex}
                                laneCount={lane?.laneCount}
                                minCardHeight={autoAdjust ? AUTO_ADJUST_CARD_HEIGHT : 46}
                                allergies={allergyMap.get(appointment.patientId)}
                                clinicId={clinicId}
                                onCollected={fetchAppointments}
                              />
                              </div>
                            );

                          });
                        })()}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
        ) : layoutMode === 'horizontal_day' ? (
          <HorizontalDayView
            appointments={filteredAppointments}
            resources={sortedResources}
            startHour={config.startHour}
            endHour={config.endHour}
            slotInterval={config.slotInterval}
            viewMode={viewMode}
            onAppointmentClick={handleAppointmentClick}
            onAppointmentContextMenu={handleRightClick}
            scrollRef={horizontalScrollRef}
          />
        ) : layoutMode === 'list' ? (
          <ListView
            appointments={filteredAppointments}
            resources={sortedResources}
            onAppointmentClick={handleAppointmentClick}
            onAppointmentContextMenu={handleRightClick}
          />
        ) : (
          <WeekView
            selectedDate={selectedDate}
            appointments={filteredAppointments}
            orientation={layoutMode === 'horizontal_week' ? 'horizontal' : 'vertical'}
            onAppointmentClick={(apt) => handleAppointmentClick(apt)}
          />
        )}
        <ScrollBar orientation="vertical" />
        <ScrollBar orientation="horizontal" />
      </ScrollArea>

      {/* Bottom Summary Bar */}
      <CalendarSummaryBar 
        appointments={providerFilteredAppointments}
        totalSlots={timeSlots.length * resources.length}
        slotInterval={config.slotInterval}
        selectedDate={selectedDate}
        branchId={effectiveBranchId}
        clinicId={clinicId}
      />

      <PatientGlanceSheet
        appointment={selectedAppointment}
        open={glanceOpen}
        onOpenChange={setGlanceOpen}
        onOpenDetails={() => setActiveModal('details')}
        onAction={async (a) => {
          if (!selectedAppointment) return;
          await handleContextMenuAction(a, selectedAppointment);
          if (['check_in', 'start_service', 'complete_service'].includes(a)) fetchAppointments();
        }}
      />

      {/* Legends Panel */}
      <CalendarLegendsPanel
        isOpen={legendsOpen}
        onClose={() => onLegendsToggle?.() ?? setInternalLegendsOpen(false)}
      />

      {/* --- Overlays --- */}
      <AlertDialog open={!!installmentPrompt} onOpenChange={(o) => { if (!o) setInstallmentPrompt(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Installment due for this session</AlertDialogTitle>
            <AlertDialogDescription>
              ₹{Math.round(installmentPrompt?.amount || 0).toLocaleString('en-IN')} package installment is unpaid.
              {installmentPrompt?.stage === 'check_in' ? ' Collect it now before check-in?' : ' Collect it before completing the session?'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              const p = installmentPrompt; setInstallmentPrompt(null);
              if (p) void runStatus(p.id, p.action, p.extra);
            }}>Proceed without payment</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              const p = installmentPrompt; setInstallmentPrompt(null);
              if (p) {
                const hadDetailsOpen = activeModal === 'details';
                if (hadDetailsOpen) setActiveModal(null);
                setInstallmentCollect({
                  invoiceId: p.invoiceId,
                  resume: { id: p.id, action: p.action, extra: p.extra },
                  returnToDetails: hadDetailsOpen,
                });
              }
            }}>Collect ₹{Math.round(installmentPrompt?.amount || 0).toLocaleString('en-IN')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {installmentCollect && (
        <QuickCollectSheet
          open
          clinicId={clinicId}
          invoiceId={installmentCollect.invoiceId}
          onOpenChange={(o) => {
            if (!o) {
              const prev = installmentCollect;
              setInstallmentCollect(null);
              if (prev?.returnToDetails) {
                setActiveModal('details');
              }
            }
          }}
          onCollected={() => {
            const r = installmentCollect?.resume;
            setInstallmentCollect(null);
            if (r) void runStatus(r.id, r.action, r.extra);
            else fetchAppointments();
          }}
        />
      )}

      
      {/* Booking Drawer */}
      <NewBookingDrawer 
        isOpen={bookingDrawerOpen}
        onClose={() => setBookingDrawerOpen(false)}
        selectedDate={selectedDate}
        selectedTime={selectedSlot?.time}
        selectedResource={selectedSlot?.resource}
        selectedDuration={selectedSlot?.duration}
        staff={staffResources}
        rooms={roomResources}
        branchId={effectiveBranchId}
        doctorId={effectiveDoctorId}
        clinicId={clinicId}
        onBookingComplete={() => {
          fetchAppointments();
          setSelectedSlot(null);
        }}
        checkConflict={checkConflict}
      />

      {/* Context Menu */}
      {contextMenu && (
        <ContextMenu 
          x={contextMenu.x}
          y={contextMenu.y}
          appointment={contextMenu.appointment}
          onClose={() => setContextMenu(null)}
          onAction={handleContextMenuAction}
        />
      )}

      {/* Send Alert Dialog */}
      <SendAlertDialog
        open={activeModal === 'send_alert'}
        onOpenChange={(o) => {
          if (!o) {
            setActiveModal(null);
            setSelectedAppointment(null);
          }
        }}
        appointment={selectedAppointment}
      />

      {/* POS Modal */}
      {activeModal === 'pos' && selectedAppointment && (
        <POSModal 
          appointment={selectedAppointment} 
          onClose={() => {
            setActiveModal(null);
            setSelectedAppointment(null);
          }}
          onComplete={handlePaymentComplete}
        />
      )}

      {/* Add Service to existing booking */}
      {activeModal === 'add_service' && selectedAppointment && (
        <AddServiceToBookingDialog
          open
          onOpenChange={(v) => { if (!v) { setActiveModal(null); setSelectedAppointment(null); } }}
          appointmentId={selectedAppointment.id}
          clinicId={(selectedAppointment as any).clinicId || (selectedAppointment as any).clinic_id || ''}
          branchId={(selectedAppointment as any).branchId || (selectedAppointment as any).branch_id}
          onAdded={() => {
            setActiveModal(null);
            setSelectedAppointment(null);
          }}
        />
      )}

      {/* Add Consumables Dialog */}
      {activeModal === 'consumables' && selectedAppointment && (
        <AddConsumablesDialog
          open
          onOpenChange={(v) => { if (!v) { setActiveModal(null); setSelectedAppointment(null); } }}
          appointment={selectedAppointment}
          branchId={(selectedAppointment as any).branchId || (selectedAppointment as any).branch_id}
          onChanged={() => fetchAppointments()}
        />
      )}

      {/* AI Scan category chooser */}
      <SelectScanCategoryModal
        open={activeModal === 'select_scan_category' && !!pendingScanAppointment}
        onOpenChange={(v) => { if (!v) { setActiveModal(null); setPendingScanAppointment(null); } }}
        patientName={pendingScanAppointment?.patientName}
        onSelect={(cat) => {
          if (pendingScanAppointment) launchScanTab(cat, pendingScanAppointment);
          setActiveModal(null);
          setPendingScanAppointment(null);
        }}
      />

      {/* Service Details Dialog */}
      <ServiceDetailsDialog
        open={activeModal === 'details' && !!selectedAppointment}
        onOpenChange={(open) => {
          if (!open) {
            setInvoiceIntent(false);
            setActiveModal(null);
            setSelectedAppointment(null);
          }
        }}
        appointment={selectedAppointment}
        autoOpenInvoice={invoiceIntent}
        autoOpenMedicine={medicineIntent}
        resources={resources}
        appointments={appointments}
        onStatusChange={async (appointmentId, action) => {
          if (action === 'refresh') {
            await fetchAppointments();
            return;
          }
          const res = await updateAppointmentStatus(appointmentId, action as any);
          if (res?.intercepted) return res;
          await fetchAppointments();
          return res;
        }}
        onPayment={() => setActiveModal('pos')}
        onGroupBill={() => setActiveModal('group_bill')}
        onFeedback={() => setActiveModal('feedback')}
        onEditPatient={(apt) => {
          setSelectedAppointment(apt);
          fetchPatientDataForEdit(apt);
        }}
        onEditAppointment={() => setActiveModal('edit_appointment')}
        onRedo={() => setActiveModal('redo')}
        onRebook={() => setActiveModal('rebook')}
        onShuffle={() => setActiveModal('shuffle')}
        onMove={() => setActiveModal('move')}
        onDelete={() => setActiveModal('delete')}
        onLock={async () => {
          if (selectedAppointment) {
            await handleContextMenuAction('lock', selectedAppointment);
          }
        }}
        onUnlock={async () => {
          if (selectedAppointment) {
            await handleContextMenuAction('unlock', selectedAppointment);
          }
        }}
        viewMode={viewMode}
      />

      {/* Reschedule Confirmation Dialog */}
      <RescheduleConfirmDialog
        open={!!rescheduleDialog}
        onOpenChange={(open) => !open && setRescheduleDialog(null)}
        appointment={rescheduleDialog?.appointment ? {
          patientName: rescheduleDialog.appointment.patientName,
          serviceName: rescheduleDialog.appointment.serviceName,
          startTime: rescheduleDialog.appointment.startTime,
          providerName: rescheduleDialog.appointment.providerName,
          resourceName: rescheduleDialog.appointment.resourceName
        } : null}
        newTime={rescheduleDialog?.newTime || null}
        newResourceName={rescheduleDialog?.newResourceName}
        onConfirm={handleConfirmReschedule}
        notifyDefault={!trainingSettingsLoading && !trainingSettingsError && trainingSettings.notify_patient_on_reschedule}
        notificationUnavailable={trainingSettingsLoading || !!trainingSettingsError}
        isLoading={rescheduling}
      />

      {/* Delete Appointment Dialog */}
      <DeleteAppointmentDialog
        open={activeModal === 'delete'}
        onOpenChange={(open) => !open && setActiveModal(null)}
        appointment={selectedAppointment}
        onConfirm={handleDeleteConfirm}
      />

      {/* Drop Appointment Dialog */}
      <DropAppointmentDialog
        open={activeModal === 'drop'}
        patientName={selectedAppointment?.patientName}
        onCancel={() => setActiveModal(null)}
        onConfirm={async (reason) => {
          if (selectedAppointment) {
            await updateAppointmentStatus(selectedAppointment.id, 'drop', { reason });
          }
          setActiveModal(null);
        }}
      />

      {/* Appointment Log Sheet */}
      <AppointmentLogSheet
        open={activeModal === 'log'}
        onOpenChange={(open) => !open && setActiveModal(null)}
        appointmentId={selectedAppointment?.id || null}
        patientName={selectedAppointment?.patientName}
      />

      {/* Redo Service Dialog */}
      <RedoServiceDialog
        open={activeModal === 'redo'}
        onOpenChange={(open) => !open && setActiveModal(null)}
        appointment={selectedAppointment}
        onSuccess={handleDialogSuccess}
      />

      <EditAppointmentDialog
        open={activeModal === 'edit_appointment'}
        onOpenChange={(open) => !open && setActiveModal(null)}
        appointment={selectedAppointment}
        clinicId={clinicId}
        onSuccess={handleDialogSuccess}
      />

      {/* Rebook Appointment Sheet */}
      <RebookAppointmentSheet
        open={activeModal === 'rebook' || activeModal === 'shuffle' || activeModal === 'move'}
        mode={activeModal === 'shuffle' ? 'shuffle' : activeModal === 'move' ? 'move' : 'rebook'}
        onOpenChange={(open) => !open && setActiveModal(null)}
        appointment={selectedAppointment}
        onSuccess={handleDialogSuccess}
      />

      {/* Void Appointment Dialog */}
      <VoidAppointmentDialog
        open={activeModal === 'void'}
        onOpenChange={(open) => !open && setActiveModal(null)}
        appointment={selectedAppointment}
        onSuccess={handleDialogSuccess}
      />

      {/* Feedback Dialog */}
      <FeedbackDialog
        open={activeModal === 'feedback'}
        onOpenChange={(open) => !open && setActiveModal(null)}
        appointment={selectedAppointment}
        feedbackType="invoice"
        onSuccess={handleDialogSuccess}
      />

      {/* Lock Appointment Dialog */}
      <LockAppointmentDialog
        open={activeModal === 'lock' || activeModal === 'unlock'}
        onOpenChange={(open) => !open && setActiveModal(null)}
        appointment={selectedAppointment}
        action={activeModal === 'lock' ? 'lock' : 'unlock'}
        onSuccess={handleDialogSuccess}
      />

      {/* Last Visits Panel */}
      <LastVisitsPanel
        open={activeModal === 'last_visits'}
        onOpenChange={(open) => !open && setActiveModal(null)}
        patientId={selectedAppointment?.patientId || null}
        patientName={selectedAppointment?.patientName}
      />

      {/* Group Bill Modal */}
      {activeModal === 'group_bill' && selectedAppointment && (
        <GroupBillModal
          open={true}
          onClose={() => {
            setActiveModal(null);
            setSelectedAppointment(null);
          }}
          initialAppointments={[selectedAppointment]}
          clinicId={selectedAppointment.branchId || ''}
          branchId={selectedAppointment.branchId}
          onComplete={handleDialogSuccess}
        />
      )}

      {/* Separate Bill Dialog */}
      {activeModal === 'separate_bill' && selectedAppointment && (
        <SeparateBillDialog
          open={true}
          onOpenChange={(o) => {
            if (!o) {
              setActiveModal(null);
              setSelectedAppointment(null);
            }
          }}
          patientId={selectedAppointment.patientId}
          patientName={selectedAppointment.patientName}
          appointmentDate={selectedAppointment.startTime ? new Date(selectedAppointment.startTime as any).toISOString() : new Date().toISOString()}
          currentAppointmentId={selectedAppointment.id}
          onConfirm={() => {
            // Hand off to Group Bill modal pre-seeded with the chosen subset
            setActiveModal('group_bill');
          }}
        />
      )}

      {/* Edit Patient Dialog */}
      {editPatientData && (
        <EditPatientDialog
          patientId={editPatientData.patientId}
          clinicId={clinicId}
          initialData={{
            full_name: editPatientData.full_name,
            email: editPatientData.email,
            phone: editPatientData.phone,
            birth_date: editPatientData.birth_date,
            gender: editPatientData.gender,
            medical_conditions: editPatientData.medical_conditions,
            allergies: editPatientData.allergies,
          }}
          open={activeModal === 'edit_patient'}
          onOpenChange={(open) => {
            if (!open) {
              setActiveModal(null);
              setEditPatientData(null);
            }
          }}
          onPatientUpdated={handleDialogSuccess}
        />
      )}

      {/* Lab Test Booking Dialog */}
      <LabTestBookingDialog
        open={activeModal === 'lab_order'}
        onOpenChange={(open) => !open && setActiveModal(null)}
        patientId={selectedAppointment?.patientId}
        patientName={selectedAppointment?.patientName}
        doctorId={selectedAppointment?.providerId || effectiveDoctorId}
        clinicId={clinicId}
        branchId={effectiveBranchId}
        appointmentId={selectedAppointment?.id}
        onSuccess={handleDialogSuccess}
      />
      <Doctor360Drawer doctorId={doctor360Id} open={!!doctor360Id} onOpenChange={(o) => !o && setDoctor360Id(null)} clinicId={clinicId} />
      <Room360Drawer roomId={room360Id} open={!!room360Id} onOpenChange={(o) => !o && setRoom360Id(null)} clinicId={clinicId} />
    </div>
    </CalendarClinicContext.Provider>
  );
};
