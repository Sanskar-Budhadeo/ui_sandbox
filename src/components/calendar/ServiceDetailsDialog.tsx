import { sessionInstallmentDue, isPackageSession } from '@/components/calendar/utils/installmentDue';
import React, { useState, useEffect } from 'react';
import { useAppointmentStatuses } from '@/hooks/useAppointmentStatuses';
import { useNavigate } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { 
  SchedulerAppointment, 
  Resource, 
  AppointmentStatus
} from './types';
import { 
  Pencil, 
  Printer, 
  MoreVertical, 
  Phone, 
  Clock,
  Sparkles,
  IndianRupee,
  Users,
  MessageSquare,
  MapPin,
  Receipt,
  ChevronRight,
  StickyNote,
  X,
  Trash2,
  CalendarPlus,
  RotateCcw,
  Lock,
  Package,
  Unlock,
  ShieldCheck,
  Loader2,
  Stethoscope,
  Scale,
  HeartPulse,
  ScanLine,
  Languages,
} from 'lucide-react';
import { DEVANAGARI, translateTextToEnglish } from '@/hooks/useVoiceDictation';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { PatientInstallmentsPanel } from '@/shared/components/packages/PatientInstallmentsPanel';
import { isFullyPaid, isPartiallyPaid, normalizePaymentStatus, paymentStatusLabel } from './utils/paymentStatus';
import { AddServicesSheet } from './AddServicesSheet';
import { AddConsumablesDialog } from './AddConsumablesDialog';
import { PatientInvoiceCreator } from '@/components/billing/PatientInvoiceCreator';
import { useClinicActionPermissions } from '@/hooks/useClinicActionPermissions';
import { AddLabTestDialog } from './AddLabTestDialog';
import { PatientJourneyTimeline } from './PatientJourneyTimeline';
import { PasswordVerificationDialog } from './PasswordVerificationDialog';
import { InvoiceViewDialog } from './InvoiceViewDialog';
import StartVisitDrawer from '@/components/visit-workflow/StartVisitDrawer';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useClinicSettings } from '@/hooks/useClinicSettings';
import { useBillingSettings } from '@/components/billing/nonGst/useBillingSettings';
import { useClinicBrandingByProvider } from '@/hooks/useClinicBranding';
import { useClinic } from '@/hooks/useClinic';
import { syncInvoiceWithAppointment } from './utils/syncInvoiceWithAppointment';
import { ensureExtrasInvoice } from './utils/ensureExtrasInvoice';
import { BcaUploadDialog } from '@/doctor/components/shared/BcaUploadDialog';
import { QuickVitalsDialog } from '@/doctor/components/shared/QuickVitalsDialog';
import ScanReportDialog from '@/components/patient-profile/tabs/scans/ScanReportDialog';
import { inferScanCategory } from './utils/scanCategory';
import { reconcileInvoiceById } from '@/components/billing/reconcileInvoice';
import { SETTLEMENT_TOLERANCE } from '@/components/billing/applyReverseGst';
import { loadPackageVisitCoverage, isDuplicateCoveredVisitInvoice } from '@/lib/billing/packageVisitBilling';

interface ServiceDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: SchedulerAppointment | null;
  resources: Resource[];
  onStatusChange: (appointmentId: string, action: string) => Promise<any>;
  onPayment: (appointment: SchedulerAppointment) => void;
  /** Optional external print hook. If not provided, we fall back to opening the invoice (if paid). */
  onPrint?: () => void;
  /** Open the Group Bill flow for the current appointment */
  onGroupBill?: (appointment: SchedulerAppointment) => void;
  /** Open the Feedback flow for the current appointment */
  onFeedback?: (appointment: SchedulerAppointment) => void;
  /** Open the Edit Patient flow for the current appointment */
  onEditPatient?: (appointment: SchedulerAppointment) => void;
  onEditAppointment?: (appointment: SchedulerAppointment) => void;
  /** Open the Redo Service flow */
  onRedo?: (appointment: SchedulerAppointment) => void;
  /** Open the Rebook Appointment flow */
  onRebook?: (appointment: SchedulerAppointment) => void;
  onShuffle?: (appointment: SchedulerAppointment) => void;
  onMove?: (appointment: SchedulerAppointment) => void;
  /** Open the Delete Appointment flow */
  onDelete?: (appointment: SchedulerAppointment) => void;
  /** Toggle lock on appointment */
  onLock?: (appointment: SchedulerAppointment) => void;
  onUnlock?: (appointment: SchedulerAppointment) => void;
  viewMode: 'by_provider' | 'by_room';
  /** Open the existing invoice straight away (context-menu "View Invoice"). */
  autoOpenInvoice?: boolean;
  autoOpenMedicine?: boolean;
  appointments?: SchedulerAppointment[];
}

// Status workflow options for dropdown
const STATUS_WORKFLOW: { value: string; label: string; action: string }[] = [
  { value: 'booked', label: 'Booked', action: 'reset' },
  { value: 'checked_in', label: 'Checked In', action: 'check_in' },
  { value: 'ai_scan', label: 'Pending AI Scan', action: 'start_ai_scan' },
  { value: 'scan_done', label: 'Scan Completed', action: 'complete_ai_scan' },
  { value: 'consultation_started', label: 'Consultation Started', action: 'start_consultation' },
  { value: 'in_progress', label: 'In Procedure', action: 'start_service' },
  { value: 'pay_pending', label: 'Service Done', action: 'complete_service' },
  { value: 'amended', label: 'Amended', action: 'mark_amended' },
  { value: 'completed', label: 'Completed', action: 'mark_completed' },
];

export const ServiceDetailsDialog: React.FC<ServiceDetailsDialogProps> = ({
  open,
  onOpenChange,
  appointment,
  resources,
  onStatusChange,
  onPayment,
  onPrint,
  onGroupBill,
  onFeedback,
  onEditPatient,
  onEditAppointment,
  onRedo,
  onRebook,
  onShuffle,
  onMove,
  onDelete,
  onLock,
  onUnlock,
  viewMode,
  autoOpenInvoice,
  autoOpenMedicine,
  appointments = []
}) => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isClinicAdmin, clinic } = useClinic();
  const { getStatusColors, getStatusLabel } = useAppointmentStatuses();
  const { taxPercent, getTaxMultiplier, getTaxRate, procedureTaxPercent, productTaxPercent } = useBillingSettings();
  const { branding } = useClinicBrandingByProvider(appointment?.providerId);
  const [addServicesOpen, setAddServicesOpen] = useState(false);
  const [startVisitOpen, setStartVisitOpen] = useState(false);
  const [consumablesOpen, setConsumablesOpen] = useState(false);
  const billingPermissions = useClinicActionPermissions(clinic?.id);
  const [medicineOpen, setMedicineOpen] = useState(false);
  useEffect(() => {
    if (open && autoOpenMedicine && !billingPermissions.loading) {
      if (billingPermissions.canCreateInvoice) setMedicineOpen(true);
      else toast({ title: 'Invoice permission required', description: 'Ask your clinic administrator for permission to add medicines.', variant: 'destructive' });
    }
  }, [open, autoOpenMedicine, billingPermissions.canCreateInvoice, billingPermissions.loading]);
  const [labOpen, setLabOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [editUnlocked, setEditUnlocked] = useState(false);
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [showInvoiceDialog, setShowInvoiceDialog] = useState(false);
  const [invoiceData, setInvoiceData] = useState<any>(null);
  const [loadingInvoice, setLoadingInvoice] = useState(false);
  const [regenPkg, setRegenPkg] = useState<any>(null);
  const [extraPayPrompt, setExtraPayPrompt] = useState<{ amount: number | null } | null>(null);
  const [fetchedPkg, setFetchedPkg] = useState<{ name: string; completedSessions: number; totalSessions: number } | null>(null);

  useEffect(() => {
    setFetchedPkg(null);
    if (!open || !appointment?.patientId || !clinic?.id) return;
    if (appointment.hasPurchasedPackage || appointment.activePackage) return;
    let stale = false;
    const today = new Date().toISOString().slice(0, 10);
    supabase
      .from('patient_packages')
      .select('sessions_used, total_sessions, treatment_packages(package_name)')
      .eq('patient_id', appointment.patientId)
      .eq('clinic_id', clinic.id)
      .eq('status', 'active')
      .or(`valid_until.is.null,valid_until.gte.${today}`)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!stale && data) {
          setFetchedPkg({
            name: (data as any).treatment_packages?.package_name || 'Package',
            completedSessions: Number((data as any).sessions_used || 0),
            totalSessions: Number((data as any).total_sessions || 0),
          });
        }
      });
    return () => {
      stale = true;
    };
  }, [open, appointment?.patientId, appointment?.hasPurchasedPackage, appointment?.activePackage, clinic?.id]);

  const resolvedPackage = appointment?.activePackage || fetchedPkg;
  const hasPurchasedPackage = Boolean(appointment?.hasPurchasedPackage || resolvedPackage);
  const [regenerating, setRegenerating] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [balanceDue, setBalanceDue] = useState<number>(0);
  const [invoiceSettled, setInvoiceSettled] = useState<boolean>(false);
  const [packageCovered, setPackageCovered] = useState<boolean>(false);

  const [servicesModified, setServicesModified] = useState(false);
  const [balanceCheckTrigger, setBalanceCheckTrigger] = useState(0);
  const [showVitalsDialog, setShowVitalsDialog] = useState(false);
  const [showBcaDialog, setShowBcaDialog] = useState(false);
  const [scanLookupLoading, setScanLookupLoading] = useState(false);
  const [reportSessionId, setReportSessionId] = useState<string | null>(null);

  const [displayedNotes, setDisplayedNotes] = useState<string | null>(appointment?.notes || null);
  const [isTranslatingNotes, setIsTranslatingNotes] = useState(false);

  React.useEffect(() => {
    setDisplayedNotes(appointment?.notes || null);
  }, [appointment?.id, appointment?.notes]);

  const handleTranslateNotes = async () => {
    if (!displayedNotes || !appointment) return;
    setIsTranslatingNotes(true);
    try {
      const translated = await translateTextToEnglish(displayedNotes);
      if (translated && translated !== displayedNotes) {
        setDisplayedNotes(translated);
        const { error } = await supabase
          .from('appointments')
          .update({ notes: translated })
          .eq('id', appointment.id).eq('clinic_id', clinic?.id || '00000000-0000-0000-0000-000000000000');
        if (error) throw error;
        appointment.notes = translated;
        toast({
          title: 'Notes translated',
          description: 'Appointment note converted to English and saved.',
        });
      }
    } catch (err: any) {
      toast({
        title: 'Translation failed',
        description: err?.message || 'Unable to translate notes',
        variant: 'destructive',
      });
    } finally {
      setIsTranslatingNotes(false);
    }
  };

  const handleViewScanReport = async () => {
    if (scanLookupLoading) return;
    setScanLookupLoading(true);
    try {
      let sessionId: string | null = null;

      // 0) Fastest path: direct link stored on the appointment.
      //    Check both the new ai_scan_session_id and the legacy scan_session_id.
      const { data: apptRow } = await supabase
        .from('appointments')
        .select('ai_scan_session_id, scan_session_id')
        .eq('id', appointment.id)
        .maybeSingle();
      sessionId =
        (apptRow as any)?.ai_scan_session_id ||
        (apptRow as any)?.scan_session_id ||
        null;

      // 1) Try by appointment_id
      if (!sessionId) {
        const { data: byAppt } = await supabase
          .from('patient_scan_sessions')
          .select('id')
          .eq('appointment_id', appointment.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        sessionId = (byAppt as any)?.id || null;
      }

      // 2) Narrow fallback: kiosk-created sessions that weren't linked back to
      //    the appointment_id. Match by patient AND require the session to
      //    have been created within the appointment's own visit window
      //    (from check-in / appointment start until now, capped at +12h).
      //    Never fall back to "any recent session for this patient" — that
      //    causes a new appointment to surface a previous visit's report.
      if (!sessionId && appointment.patientId && appointment.startTime) {
        const anchor = new Date(
          (appointment as any).checkedInAt || appointment.startTime,
        );
        const start = new Date(anchor.getTime() - 30 * 60 * 1000); // 30 min before
        const end = new Date(anchor.getTime() + 12 * 60 * 60 * 1000); // up to 12h after
        const { data: byPatient } = await supabase
          .from('patient_scan_sessions')
          .select('id, appointment_id, completion_percentage, created_at')
          .eq('patient_id', appointment.patientId)
          .is('appointment_id', null) // only unlinked sessions
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString())
          .order('completion_percentage', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        sessionId = (byPatient as any)?.id || null;
      }

      if (sessionId) {
        setReportSessionId(sessionId);
        return;
      }

      // No session — distinguish "marked complete in workflow" from "never scanned"
      const category = inferScanCategory(appointment.services as any);
      const wasMarkedComplete = !!appointment.aiScanCompletedAt;
      toast({
        title: wasMarkedComplete ? 'Scan marked complete, no report captured' : 'No scan report yet',
        description: wasMarkedComplete
          ? 'This visit was marked Scan Completed in the workflow, but no AI scan session was actually captured. Run one now?'
          : 'This visit has no AI scan report. Start one now?',
        action: (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              const url = category
                ? `/doctor/scan/${category}?patientId=${appointment.patientId}&appointmentId=${appointment.id}`
                : `/doctor/scan?patientId=${appointment.patientId}&appointmentId=${appointment.id}`;
              window.open(url, '_blank', 'noopener,noreferrer');
              if (!appointment.checkedInAt) {
                onStatusChange(appointment.id, 'check_in').catch(console.error);
              }
            }}
          >
            Start scan
          </Button>
        ),
      });
    } catch (err: any) {
      console.error('[ScanReport lookup] error', err);
      toast({ title: 'Could not look up scan report', description: err?.message || 'Unknown error', variant: 'destructive' });
    } finally {
      setScanLookupLoading(false);
    }
  };
  // Reset edit mode when dialog closes or appointment changes
  React.useEffect(() => {
    if (!open) {
      setEditUnlocked(false);
      setInvoiceData(null);
      setBalanceDue(0);
      setServicesModified(false);
      setBalanceCheckTrigger(0);
    }
  }, [open]);

  // Balance due is derived from the appointment's live invoices — never from the
  // appointment's own payment_status, which can lag behind a settled invoice and
  // leave an active "Take payment" button on a fully paid bill.
  React.useEffect(() => {
    let cancelled = false;
    const calculateBalanceDue = async () => {
      setBalanceDue(0);
      setInvoiceSettled(false);
      setPackageCovered(false);
      if (!appointment || !clinic?.id) {
        setBalanceDue(0);
        setInvoiceSettled(false);
        setPackageCovered(false);
        setServicesModified(false);
        return;
      }

      try {
        const coverage = await loadPackageVisitCoverage(clinic.id, appointment.patientId, appointment.id);
        if (!cancelled) setPackageCovered(coverage.covered);
        let coveredNames: string[] = [];
        if (coverage.covered && coverage.procedureIds.length) {
          const { data, error } = await supabase.from('clinic_procedures')
            .select('procedure_name').eq('clinic_id', clinic.id).in('id', coverage.procedureIds);
          if (error) throw error;
          coveredNames = (data || []).map(p => p.procedure_name);
        }
        // The finalized invoice is the financial source of truth. Rebuilding the
        // balance from appointment service prices re-adds GST and ignores a
        // negotiated final amount (for example ₹11,000 collected against an
        // original ₹11,300 service total).
        // Package sale invoices (invoice_type === 'package' / packageDueInvoiceId)
        // are never a visit's own bill and must not trigger Collect Balance on package appointments.
        let invoiceList: any[] = [];
        const directInvoiceId = (appointment as any).invoice_id || (appointment as any).invoiceId;
        if (directInvoiceId) {
          const { data: directInvs } = await supabase
            .from('invoices')
            .select('id, total_amount, paid_amount, payment_status, status, invoice_type, invoice_items(item_type, item_id, item_name)').eq('clinic_id', clinic.id)
            .eq('id', directInvoiceId)
            .not('status', 'in', '("cancelled","void","refunded")');
          if (directInvs && directInvs.length > 0) {
            invoiceList = directInvs.filter((inv: any) => inv.invoice_type !== 'package');
          }
        }

        {
          const { data: tokenInvs } = await supabase
            .from('invoices')
            .select('id, total_amount, paid_amount, payment_status, status, invoice_type, invoice_items(item_type, item_id, item_name)').eq('clinic_id', clinic.id)
            .eq('token_id', appointment.id)
            .not('status', 'in', '("cancelled","void","refunded")')
            .order('created_at', { ascending: false });
          for (const inv of tokenInvs || []) {
            if (!invoiceList.some(existing => existing.id === inv.id) && inv.invoice_type !== 'package') invoiceList.push(inv);
          }
        }

        const invoices = invoiceList.filter(inv => !isDuplicateCoveredVisitInvoice(coverage, inv, coveredNames));
        if (cancelled) return;

        if (!invoices || invoices.length === 0) {
          setBalanceDue(0);
          setInvoiceSettled(coverage.covered || isPackageSession(appointment) || !!appointment.packageDueInvoiceId);
          setServicesModified(false);
          return;
        }

        let outstanding = 0;
        const invIds = invoices.map((inv) => inv.id);
        // KAN-41/61: a package on an installment plan is only "due" for the
        // installment(s) whose due_date has arrived — not the whole remaining
        // package price. Without this, a ₹10,000 down payment against a
        // ₹60,000 package still shows a ₹50,000 "Collect Balance" button.
        const { data: instRows } = await (supabase
          .from('patient_package_installments' as any)
          .select('invoice_id, amount, paid_amount, due_date, paid_at, updated_at, installment_no')
          .order('installment_no')
          .in('invoice_id', invIds.length ? invIds : ['00000000-0000-0000-0000-000000000000']) as any);
        const today = new Date().toISOString().slice(0, 10);
        const dueNowByInvoice: Record<string, number> = {};
        const hasInstallments = new Set<string>();
        const rowsByInvoice: Record<string, any[]> = {};
        (instRows || []).forEach((r: any) => {
          hasInstallments.add(r.invoice_id);
          (rowsByInvoice[r.invoice_id] ||= []).push(r);
        });
        // KAN-41: each package session collects its installment.
        Object.entries(rowsByInvoice).forEach(([id, rows]) => {
          dueNowByInvoice[id] = sessionInstallmentDue(rows, today).amount;
        });

        for (const inv of invoices) {
          if (hasInstallments.has(inv.id)) {
            outstanding += Math.max(Math.round((dueNowByInvoice[inv.id] || 0) * 100) / 100, 0);
            continue;
          }
          const reconciliation = await reconcileInvoiceById(inv.id, clinic?.id, 'appointment_details_open');
          const total = Number(reconciliation.snappedTotal ?? inv.total_amount) || 0;
          const paid = Number(inv.paid_amount) || 0;
          outstanding += Math.max(Math.round((total - paid) * 100) / 100, 0);
        }

        const balance = outstanding > SETTLEMENT_TOLERANCE ? outstanding : 0;
        if (cancelled) return;
        setBalanceDue(balance);
        setInvoiceSettled(balance === 0);
        setServicesModified(false);

        const isPackage = hasInstallments.size > 0 || isPackageSession(appointment) || !!appointment.packageDueInvoiceId;

        // Self-heal an appointment whose status lags its settled invoice (only for fully paid regular invoices, never packages with outstanding balance).
        if (
          !isPackage &&
          balance === 0 &&
          invoices.length > 0 &&
          invoices.every((inv) => isFullyPaid(inv.payment_status)) &&
          !isFullyPaid(appointment.paymentStatus)
        ) {
          appointment.paymentStatus = 'paid';
          await supabase
            .from('appointments')
            .update({ payment_status: 'paid' } as any)
            .eq('id', appointment.id)
            .eq('clinic_id', clinic?.id || '00000000-0000-0000-0000-000000000000');
        }
      } catch (error) {
        console.error('Error calculating balance:', error);
      }
    };

    calculateBalanceDue();
    return () => { cancelled = true; };
  }, [appointment, balanceCheckTrigger, addServicesOpen, consumablesOpen, clinic?.id]);


  // Context-menu "View Invoice" opens the existing bill directly.
  const autoOpenedRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (open && autoOpenInvoice && appointment && autoOpenedRef.current !== appointment.id) {
      autoOpenedRef.current = appointment.id;
      handleViewInvoice();
    }
    if (!open) autoOpenedRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, autoOpenInvoice, appointment?.id]);

  // Fetch and view invoice
  const handleViewInvoice = async () => {
    if (!appointment || !clinic?.id) return;
    
    setLoadingInvoice(true);
    try {
      const invoiceSelect = '*, invoice_items(*), payments(*), patient:profiles!invoices_patient_id_fkey(full_name, phone)';
      let invoices: any[] = [];

      // Multi-Tier Invoice Lookup Cascade:
      // 1. Check appointment.invoice_id or packageDueInvoiceId first
      const bookingId = (appointment as any).booking_id || (appointment as any).bookingId || (appointment as any).procedure_booking_id;
      const directInvoiceId = (appointment as any).invoice_id || (appointment as any).invoiceId || appointment.packageDueInvoiceId;
      if (directInvoiceId) {
        const { data: directInv, error: directErr } = await supabase
          .from('invoices')
          .select(invoiceSelect).eq('clinic_id', clinic?.id || '00000000-0000-0000-0000-000000000000')
          .eq('id', directInvoiceId)
          .not('status', 'in', '("cancelled","void","refunded")')
          .maybeSingle();

        if (!directErr && directInv) {
          invoices = [directInv];
        }
      }

      // 2. Query appointments table directly in case local appointment object has stale invoice_id
      if (invoices.length === 0 && appointment.id) {
        const { data: apptInvoices } = await supabase
          .from('invoices')
          .select(invoiceSelect).eq('clinic_id', clinic?.id || '00000000-0000-0000-0000-000000000000')
          .eq('token_id', appointment.id)
          .not('status', 'in', '("cancelled","void","refunded")');
        if (apptInvoices?.length) invoices = apptInvoices;
      }

      // 3. Check procedure_bookings linked invoice (checking both appointment_id and id)
      if (invoices.length === 0) {
        const candidateBookingIds = [appointment.id, bookingId].filter(Boolean);
        const { data: procBookings } = await (supabase as any)
          .from('procedure_bookings')
          .select('invoice_id, clinic_procedures!inner(clinic_id)')
          .eq('clinic_procedures.clinic_id', clinic.id)
          .or(`appointment_id.in.(${candidateBookingIds.join(',')}),id.in.(${candidateBookingIds.join(',')})`)
          .not('invoice_id', 'is', null)
          .limit(1);

        if (procBookings && procBookings.length > 0 && procBookings[0].invoice_id) {
          const { data: pbInv } = await supabase
            .from('invoices')
            .select(invoiceSelect).eq('clinic_id', clinic?.id || '00000000-0000-0000-0000-000000000000')
            .eq('id', procBookings[0].invoice_id)
            .not('status', 'in', '("cancelled","void","refunded")')
            .maybeSingle();
          if (pbInv) invoices = [pbInv];
        }
      }

      // 4. Fall back to token_id in invoices (check appointment.id and bookingId)
      if (invoices.length === 0) {
        const tokenIds = [appointment.id, bookingId].filter(Boolean);
        const { data: tokenInvoices, error: tokenErr } = await supabase
          .from('invoices')
          .select(invoiceSelect).eq('clinic_id', clinic?.id || '00000000-0000-0000-0000-000000000000')
          .in('token_id', tokenIds)
          .not('status', 'in', '("cancelled","void","refunded")')
          .order('created_at', { ascending: false });

        if (tokenErr) throw tokenErr;
        if (tokenInvoices && tokenInvoices.length > 0) {
          invoices = tokenInvoices;
        }
      }

      // 5. Fall back to same-day patient invoice if unlinked
      if (invoices.length === 0 && (appointment.patientId || (appointment as any).patient_id)) {
        const pId = appointment.patientId || (appointment as any).patient_id;
        const apptDate = appointment.startTime ? new Date(appointment.startTime).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
        const { data: sameDayInvs } = await supabase
          .from('invoices')
          .select(invoiceSelect).eq('clinic_id', clinic?.id || '00000000-0000-0000-0000-000000000000')
          .eq('patient_id', pId)
          .gte('created_at', `${apptDate}T00:00:00`)
          .lte('created_at', `${apptDate}T23:59:59`)
          .not('status', 'in', '("cancelled","void","refunded")')
          .order('created_at', { ascending: false })
          .limit(1);

        if (sameDayInvs && sameDayInvs.length > 0) {
          invoices = sameDayInvs;
          // Best-effort link token_id to invoice if unlinked
          if (!sameDayInvs[0].token_id && appointment.id) {
            void supabase.from('invoices').update({ token_id: appointment.id }).eq('id', sameDayInvs[0].id).eq('clinic_id', clinic.id);
          }
        }
      }

      // Package sessions have no invoice of their own — show the package's sale invoice.
      let pkgWithoutInvoice: any = null;
      if (invoices.length === 0) {
        const { data: usage } = await supabase
          .from('package_session_usage' as any)
          .select('patient_package_id, patient_packages!inner(id, invoice_id, purchase_price, total_sessions, sessions_used, clinic_id, patient_id, doctor_id, treatment_packages(package_name))')
          .eq('appointment_id', appointment.id).eq('patient_packages.clinic_id', clinic.id)
          .limit(1)
          .maybeSingle();
        const pp = (usage as any)?.patient_packages;
        const pkgInvoiceId = pp?.invoice_id;
        if (pkgInvoiceId) {
          const res = await supabase.from('invoices').select(invoiceSelect).eq('id', pkgInvoiceId).eq('clinic_id', clinic?.id || '00000000-0000-0000-0000-000000000000');
          if (res.error) throw res.error;
          invoices = res.data || [];
        } else if (pp?.id) {
          pkgWithoutInvoice = pp;
        }
      }

      if (invoices && invoices.length > 0) {
        await openInvoiceById(invoices[0]);
      } else if (pkgWithoutInvoice) {
        const pp = pkgWithoutInvoice;
        setRegenPkg({
          id: pp.id,
          clinicId: pp.clinic_id,
          patientId: pp.patient_id,
          doctorId: pp.doctor_id,
          packageName: pp.treatment_packages?.package_name || 'Package',
          price: Number(pp.purchase_price || 0),
          total: Number(pp.total_sessions || 0),
          remaining: Math.max(0, Number(pp.total_sessions || 0) - Number(pp.sessions_used || 0)),
        });
      } else {
        toast({ 
          title: 'Invoice not found', 
          description: 'No invoice exists for this appointment yet. Use "Take payment" to generate it.',
        });
      }
    } catch (error: any) {
      console.error('Error fetching invoice:', error);
      toast({ title: 'Failed to load invoice', description: error.message, variant: 'destructive' });
    } finally {
      setLoadingInvoice(false);
    }
  };

  const openInvoiceById = async (initialInvoice: any) => {
    if (!clinic?.id || initialInvoice.clinic_id !== clinic.id) throw new Error("Invoice is not in the selected clinic");
    await reconcileInvoiceById(initialInvoice.id, clinic?.id, 'invoice_view_open');
    const { data: refreshedInvoice, error: refreshError } = await supabase
      .from('invoices')
      .select('*, invoice_items(*), payments(*), patient:profiles!invoices_patient_id_fkey(full_name, phone)').eq('clinic_id', clinic?.id || '00000000-0000-0000-0000-000000000000')
      .eq('id', initialInvoice.id)
      .maybeSingle();
    if (refreshError) throw refreshError;
    const invoice: any = refreshedInvoice || initialInvoice;
    setInvoiceData({
      ...invoice,
      items: invoice.invoice_items || [],
      payments: invoice.payments || [],
      patient: invoice.patient,
    });
    setShowInvoiceDialog(true);
  };

  // Recreate the missing sale invoice for a legacy/unlinked package and link it.
  const handleRegeneratePackageInvoice = async () => {
    if (!regenPkg || !clinic?.id || regenPkg.clinicId !== clinic.id) return;
    setRegenerating(true);
    try {
      const price = Number(regenPkg.price || 0);
      const { data: { user } } = await supabase.auth.getUser();
      const { data: inv, error } = await supabase.rpc('create_invoice_with_items', {
        _invoice: {
          clinic_id: regenPkg.clinicId,
          patient_id: regenPkg.patientId,
          doctor_id: regenPkg.doctorId || null,
          invoice_type: 'package',
          invoice_number: '',
          subtotal: price,
          discount_amount: 0,
          tax_amount: 0,
          cgst_total: 0, sgst_total: 0, igst_total: 0,
          is_interstate: false,
          tax_percent: 0,
          total_amount: price,
          paid_amount: price,
          status: 'paid',
          payment_status: 'paid',
          notes: `Regenerated invoice for legacy package: ${regenPkg.packageName}`,
          created_by: user?.id || null,
        } as any,
        _items: [{
          item_type: 'package',
          item_name: regenPkg.packageName,
          quantity: 1,
          unit_price: price,
          discount_percent: 0,
          discount_amount: 0,
          tax_percent: 0,
          tax_amount: 0,
          cgst_amount: 0, sgst_amount: 0, igst_amount: 0,
          total_amount: price,
          ref_id: regenPkg.id,
          ref_type: 'patient_packages',
        }] as any,
        _payments: [] as any,
      });
      if (error) throw error;
      const invoice: any = inv;
      await supabase.from('invoices').update({ paid_amount: price, status: 'paid', payment_status: 'paid' } as any).eq('id', invoice.id).eq('clinic_id', clinic.id);
      const { error: linkErr } = await supabase.from('patient_packages').update({ invoice_id: invoice.id } as any).eq('id', regenPkg.id).eq('clinic_id', clinic.id);
      if (linkErr) throw linkErr;
      toast({ title: 'Package invoice regenerated', description: `Invoice ${invoice.invoice_number || ''} linked to ${regenPkg.packageName}.` });
      setRegenPkg(null);
      await openInvoiceById(invoice);
    } catch (e: any) {
      console.error('Regenerate package invoice failed', e);
      toast({ title: 'Could not regenerate invoice', description: e.message, variant: 'destructive' });
    } finally {
      setRegenerating(false);
    }
  };

  if (!appointment) return null;

  const isCompleted = appointment.status === 'completed';
  const isLocked = isCompleted && !editUnlocked;
  const allowPostPaymentAddOns = isFullyPaid(appointment.paymentStatus);

  const statusColors = getStatusColors(appointment.status);
  const initials = appointment.patientName
    .split(' ')
    .map(n => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  const handleStatusChange = async (newStatus: string) => {
    const workflow: any = newStatus === 'no_show'
      ? { value: 'no_show', label: 'No Show', action: 'no_show' }
      : STATUS_WORKFLOW.find(w => w.value === newStatus);
    if (!workflow) return;
    if (newStatus === 'no_show' && !window.confirm('Mark this booking as No Show? The patient did not turn up.')) return;

    setIsUpdating(true);
    try {
      const res: any = await onStatusChange(appointment.id, workflow.action);
      if (res?.intercepted) return;
      const skipped = workflow.action === 'complete_ai_scan' && !appointment.linkedAnalysisId;
      toast({ title: 'Status updated', description: skipped ? 'Marked as Scan Skipped (no AI scan report)' : `Marked as ${workflow.label}` });
    } catch (error: any) {
      console.error('Status update failed:', error);
      toast({
        title: 'Could not update status',
        description: error?.message || 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const formatPhone = (phone?: string) => {
    if (!phone) return '';
    // Format as +91 XXXXX XXXXX
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length === 10) {
      return `+91 ${cleaned.slice(0, 5)} ${cleaned.slice(5)}`;
    }
    return phone;
  };

  // Get available next statuses based on current status
  const getAvailableStatuses = () => {
    // Allow changing/reverting status even after an appointment is marked completed, cancelled, or no-show
    if (['completed', 'cancelled', 'no_show', 'dropped', 'voided'].includes(appointment.status)) {
      return [...STATUS_WORKFLOW, { value: 'no_show', label: 'No Show', action: 'no_show' }];
    }
    const currentIndex = STATUS_WORKFLOW.findIndex(s => s.value === appointment.status);
    const base = currentIndex === -1 ? STATUS_WORKFLOW : STATUS_WORKFLOW.slice(currentIndex);
    // Patient didn't turn up — allow marking No Show before check-in
    if (appointment.status === 'booked' && !base.some(s => s.value === 'no_show')) {
      return [...base, { value: 'no_show', label: 'No Show' } as any];
    }
    return base;
  };

  // Show payment button in three scenarios:
  // 1. Unpaid appointments (any status) - show "Take Payment"
  // 2. Paid appointments with additional services/consumables with price > 0 - show "Collect Balance: ₹X"
  // 3. Paid appointments with new items added (even if price = 0) - show "Take Payment" to allow price entry
  // The 'amended' status is only used when a completed appointment is unlocked and modified
  const isPackageAppointment = isPackageSession(appointment) || !!appointment.packageDueInvoiceId || packageCovered;
  const hasBalanceDue = balanceDue > 0;
  const hasNewItemsNeedingPayment = servicesModified && balanceDue === 0 && !invoiceSettled;
  // A settled invoice or package appointment closes visit collection unless a non-package bill has balance due.
  const isPendingPayment = !isFullyPaid(appointment.paymentStatus) && !invoiceSettled && !isPackageAppointment;
  const canTakePayment = (
    ['booked', 'checked_in', 'ai_scan', 'scan_done', 'in_progress', 'pay_pending', 'amended', 'completed'].includes(appointment.status) 
    && isPendingPayment
  ) || hasBalanceDue || hasNewItemsNeedingPayment;

  const canStartAIScan = appointment.status === 'checked_in';
  const showAISummary = (appointment.aiScanStatus === 'completed' && !!appointment.linkedAnalysisId) || appointment.status === 'scan_done';
  
  // Determine AddServicesSheet mode based on appointment state.
  // Append into the same appointment for paid, completed, or already-amended sessions
  // (otherwise repeated additions after unlock would spawn brand-new appointments).
  const addServicesMode = (
    isFullyPaid(appointment.paymentStatus) ||
    appointment.status === 'completed' ||
    appointment.status === 'amended'
  ) ? 'add_to_existing' : 'chain';

  const canGroupBill = ['checked_in', 'scan_done', 'in_progress', 'pay_pending'].includes(appointment.status)
    && !isFullyPaid(appointment.paymentStatus);
  const canFeedback = appointment.status === 'completed' || isFullyPaid(appointment.paymentStatus);

  // Radix dialogs and sheets each install their own focus/pointer-event guard.
  // Keeping the appointment dialog open beneath a child surface can therefore
  // make the child look visible but remain unclickable, regardless of z-index.
  // Temporarily close only the parent surface; this component stays mounted so
  // the appointment card returns when the child surface closes.
  const childSurfaceOpen =
    addServicesOpen ||
    startVisitOpen ||
    consumablesOpen ||
    showPasswordDialog ||
    showInvoiceDialog ||
    showVitalsDialog ||
    showBcaDialog ||
    !!reportSessionId;

  const handlePrintClick = () => {
    if (onPrint) {
      onPrint();
      return;
    }

    // Fallback: open invoice view (print is available inside the invoice dialog)
    if (isFullyPaid(appointment.paymentStatus)) {
      void handleViewInvoice();
      return;
    }

    toast({
      title: 'Nothing to print yet',
      description: 'Complete payment to generate an invoice, then print from the invoice view.',
    });
  };

  return (
    <>
      <Dialog open={open && !childSurfaceOpen} onOpenChange={(nextOpen) => {
        if (!nextOpen && !childSurfaceOpen) onOpenChange(false);
      }}>
        <DialogContent className="sm:max-w-lg max-w-[95vw] max-h-[92dvh] p-0 gap-0 overflow-hidden flex flex-col rounded-2xl">
          {/* Patient Header - Glass */}
          <div className="p-4 pr-12 border-b glass-surface flex-shrink-0">
            <div className="flex items-start gap-3">
              <Avatar className={cn(
                "h-12 w-12 ring-2 ring-offset-2 ring-offset-background shadow-md",
                appointment.status === 'completed' ? 'ring-scoring-excellent' :
                appointment.status === 'in_progress' ? 'ring-primary' :
                appointment.status === 'cancelled' ? 'ring-scoring-poor' :
                'ring-border'
              )}>
                <AvatarFallback className="bg-primary/10 text-primary font-bold text-sm">
                  {initials}
                </AvatarFallback>
              </Avatar>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h3 className="font-bold text-lg text-foreground truncate">
                      {appointment.patientName}
                    </h3>
                    {hasPurchasedPackage && (
                      <Badge
                        variant="outline"
                        className="h-5 px-1.5 text-[10px] font-medium bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800 gap-1 shrink-0"
                        title={
                          resolvedPackage
                            ? `Package: ${resolvedPackage.name} (${resolvedPackage.completedSessions}/${resolvedPackage.totalSessions} sessions)`
                            : 'Active Package Purchased'
                        }
                      >
                        <Package className="h-3 w-3" />
                        Package
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {onEditAppointment && (
                      <Button variant="outline" size="sm" className="h-8 rounded-full text-xs"
                        onClick={() => { onOpenChange(false); onEditAppointment(appointment); }}>
                        Edit visit
                      </Button>
                    )}
                    {onEditPatient && (
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8 rounded-full hover:bg-primary/10"
                        onClick={() => {
                          onOpenChange(false);
                          onEditPatient(appointment);
                        }}
                        title="Edit Patient"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-8 w-8 rounded-full hover:bg-primary/10"
                      onClick={() => {
                        const basePath = window.location.pathname.includes('/clinic-admin') 
                          ? '/clinic-admin' 
                          : window.location.pathname.includes('/staff')
                          ? '/staff'
                          : '/doctor';
                        onOpenChange(false);
                        navigate(`${basePath}/patient-profile/${appointment.patientId}?appointmentId=${appointment.id}`);
                      }}
                      title="View Patient Profile"
                    >
                      <Users className="h-3.5 w-3.5" />
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button aria-label="More patient actions" title="More patient actions" variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-primary/10">
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="z-popup w-52">
                        {(() => {
                          const p = window.location.pathname;
                          const isDoctor = !p.includes('/clinic-admin') && !p.includes('/staff');
                          const base = p.includes('/clinic-admin') ? '/clinic-admin/patient-profile' : p.includes('/staff') ? '/staff/patient-profile' : '/doctor/patient';
                          const go = (url: string) => { onOpenChange(false); navigate(url); };
                          const tab = (t: string) => go(`${base}/${appointment.patientId}?tab=${t}&appointmentId=${appointment.id}`);
                          return (
                            <>
                              <DropdownMenuItem onSelect={() => go(`${base}/${appointment.patientId}?appointmentId=${appointment.id}`)}>Patient profile</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => isDoctor ? go(`/doctor/case-sheet/${appointment.patientId}?appointmentId=${appointment.id}`) : tab('dermasheets')}>DermaSheet</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => tab('scans')}>AI scans & reports</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => tab('prescriptions')}>Prescriptions</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => tab('treatmentplans')}>Treatment plans</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => tab('invoices')}>Invoices & payments</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => tab('consents')}>Consents</DropdownMenuItem>
                              {onEditPatient && (<><DropdownMenuSeparator /><DropdownMenuItem onSelect={() => onEditPatient(appointment)}>Edit patient details</DropdownMenuItem></>)}
                            </>
                          );
                        })()}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[
                    { label: 'Profile', path: '' },
                    { label: 'DermaSheet', path: '?tab=dermasheet' },
                    { label: 'AI Scans', path: '?tab=scans' },
                  ].map((q) => (
                    <Button
                      key={q.label}
                      variant="outline"
                      size="sm"
                      className="h-7 rounded-full text-xs"
                      onClick={() => {
                        const p = window.location.pathname;
                        const isDoctor = !p.includes('/clinic-admin') && !p.includes('/staff');
                        onOpenChange(false);
                        if (q.label === 'DermaSheet') {
                          if (isDoctor) {
                            navigate(`/doctor/case-sheet/${appointment.patientId}?appointmentId=${appointment.id}`);
                          } else {
                            const base = p.includes('/clinic-admin') ? '/clinic-admin/patient-profile' : '/staff/patient-profile';
                            navigate(`${base}/${appointment.patientId}?tab=dermasheets`);
                          }
                          return;
                        }
                        const base = p.includes('/clinic-admin') ? '/clinic-admin/patient-profile' : p.includes('/staff') ? '/staff/patient-profile' : '/doctor/patient';
                        navigate(`${base}/${appointment.patientId}${q.path}`);
                      }}
                    >
                      {q.label}
                    </Button>
                  ))}
                </div>
                
                {appointment.patientPhone && (
                  <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Phone className="h-3.5 w-3.5" />
                    {formatPhone(appointment.patientPhone)}
                  </div>
                )}
              </div>
            </div>

            {/* AI Summarize Button */}
            {showAISummary && (
              <Button 
                variant="outline" 
                className="w-full mt-3 gap-2 bg-primary/5 border-primary/25 text-primary hover:bg-primary/10 rounded-xl"
              >
                <Sparkles className="h-4 w-4" />
                AI Summarize
              </Button>
            )}
          </div>

          {/* Scrollable Content Area */}
          {/* min-w-0 + block viewport child keeps content inside the dialog width —
              the default table layout let wide rows stretch and clip on the right. */}
          <div className="flex-1 min-h-0 w-full min-w-0 overflow-y-auto overflow-x-hidden overscroll-contain">
            {/* Patient Journey Timeline - Interactive */}
            <PatientJourneyTimeline 
              appointment={appointment} 
              onStageAction={(action) => handleStatusChange(
                STATUS_WORKFLOW.find(w => w.action === action)?.value || ''
              )}
            />

            {/* Service Details Section */}
            <div className="p-4 border-b">
              {/* Consolidated Status Row */}
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-muted-foreground">Service details</span>
                  {isCompleted && (
                    editUnlocked ? (
                      <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200 rounded-full">
                        <Unlock className="h-3 w-3 mr-1" />
                        Edit mode
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] bg-muted text-muted-foreground rounded-full">
                        <Lock className="h-3 w-3 mr-1" />
                        Locked
                      </Badge>
                    )
                  )}
                </div>
                
                <div className="flex items-center gap-1.5">
                  {/* Unlock Button */}
                  {isCompleted && !editUnlocked && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-[10px] gap-1 rounded-full bg-primary/5 hover:bg-primary/10 border-primary/20 text-primary"
                      onClick={() => setShowPasswordDialog(true)}
                    >
                      <ShieldCheck className="h-3 w-3" />
                      Unlock
                    </Button>
                  )}
                </div>
              </div>

              {appointment.patientId && (
                <div className="mb-3">
                  <PatientInstallmentsPanel
                    patientId={appointment.patientId}
                    appointmentId={appointment.id}
                    invoiceId={appointment.packageDueInvoiceId || (appointment as any).invoice_id}
                  />
                </div>
              )}
              {/* Status Pills Row */}
              <div className="flex items-center gap-2 mb-3 flex-wrap">
                {/* Service Status Pill - Radix Select (now layers correctly via z-popup) */}
                <Select
                  value={appointment.status}
                  onValueChange={handleStatusChange}
                  disabled={isUpdating}
                >
                  <SelectTrigger
                    className={cn(
                      "h-7 w-auto text-[11px] font-medium border-0 shadow-sm gap-1 rounded-full px-3 py-0 ring-offset-0 focus:ring-0 focus:ring-offset-0 [&>svg]:h-3 [&>svg]:w-3 [&>svg]:opacity-100",
                      statusColors.bg,
                      statusColors.text
                    )}
                  >
                    {isUpdating ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                    <SelectValue>{appointment.status === 'scan_done' && (appointment.aiScanStatus as string) === 'skipped' ? 'Scan Skipped' : getStatusLabel(appointment.status)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent align="start">
                    {getAvailableStatuses().map(status => {
                      const colors = getStatusColors(status.value);
                      return (
                        <SelectItem
                          key={status.value}
                          value={status.value}
                          className={cn(colors?.bg, colors?.text, "font-medium cursor-pointer")}
                        >
                          {getStatusLabel(status.value)}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>

                {/* Payment Pill */}
                <Badge 
                  variant="outline"
                  className={cn(
                    "h-7 px-3 text-[11px] font-medium rounded-full",
                    isFullyPaid(appointment.paymentStatus) && "bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/20",
                    isPartiallyPaid(appointment.paymentStatus) && "bg-scoring-average/10 text-scoring-average border-scoring-average/20",
                    normalizePaymentStatus(appointment.paymentStatus) === 'pending' && "bg-scoring-poor/10 text-scoring-poor border-scoring-poor/20"
                  )}
                >
                  <IndianRupee className="h-3 w-3 mr-0.5" />
                  {paymentStatusLabel(appointment.paymentStatus, (appointment as any).packageBalanceDue)}
                </Badge>

                {/* Action icons */}
                <div className="flex items-center gap-0.5 ml-auto">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-full text-scoring-poor hover:bg-scoring-poor/10"
                    title="Capture Vitals"
                    onClick={() => setShowVitalsDialog(true)}
                  >
                    <HeartPulse className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-full text-primary hover:bg-primary/10"
                    title="View Scan Report"
                    onClick={handleViewScanReport}
                    disabled={scanLookupLoading}
                  >
                    {scanLookupLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ScanLine className="h-3.5 w-3.5" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-full"
                    title="Upload BCA Report"
                    onClick={() => setShowBcaDialog(true)}
                  >
                    <Scale className="h-3.5 w-3.5" />
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-7 w-7 rounded-full"
                    title="Add / edit services"
                    aria-label="Add or edit services"
                    onClick={() => setAddServicesOpen(true)}
                    disabled={isLocked && !allowPostPaymentAddOns}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full" title="Print" aria-label="Print" onClick={handlePrintClick}>
                    <Printer className="h-3.5 w-3.5" />
                  </Button>
                  <DropdownMenu open={moreOpen} onOpenChange={setMoreOpen}>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full" title="More actions" aria-label="More actions">
                        <MoreVertical className="h-3.5 w-3.5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      {!isLocked && ['scheduled','booked','tentative','confirmed','checked_in'].includes(appointment.status) && <>
                        <DropdownMenuItem onSelect={() => { setMoreOpen(false); onShuffle?.(appointment); }}>Shuffle / Same Day</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => { setMoreOpen(false); onMove?.(appointment); }}>Reschedule / Move Date</DropdownMenuItem>
                      </>}
                      <DropdownMenuItem 
                        className="gap-2" 
                        disabled={isLocked}
                        onClick={() => {
                          setMoreOpen(false);
                          onDelete?.(appointment);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        className="gap-2"
                        onClick={() => {
                          setMoreOpen(false);
                          onRebook?.(appointment);
                        }}
                      >
                        <CalendarPlus className="h-4 w-4" />
                        Rebook appointment
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        className="gap-2" 
                        disabled={isLocked}
                        onClick={() => {
                          setMoreOpen(false);
                          onRedo?.(appointment);
                        }}
                      >
                        <RotateCcw className="h-4 w-4" />
                        Redo
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        className="gap-2"
                        onClick={() => {
                          setMoreOpen(false);
                          if (isLocked) {
                            onUnlock?.(appointment);
                          } else {
                            onLock?.(appointment);
                          }
                        }}
                      >
                        {isLocked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                        {isLocked ? 'Unlock' : 'Lock'}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem 
                        className="gap-2"
                        onClick={() => setConsumablesOpen(true)}
                        disabled={isLocked && !allowPostPaymentAddOns}
                      >
                        <Package className="h-4 w-4" />
                        Add consumed products
                      </DropdownMenuItem>
                      {billingPermissions.canCreateInvoice && clinic?.id && <DropdownMenuItem className="gap-2" onClick={() => { setMoreOpen(false); setMedicineOpen(true); }}>
                        <Package className="h-4 w-4" />Add medicine
                      </DropdownMenuItem>}
                      <DropdownMenuItem className="gap-2" onClick={() => setLabOpen(true)}>
                        <Package className="h-4 w-4" />
                        Add lab test
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              {/* Service Info Card */}
              <div
                role="button"
                tabIndex={0}
                onClick={handleViewScanReport}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleViewScanReport();
                  }
                }}
                className={cn(
                  // Soft card with a status-coloured accent edge instead of a heavy
                  // full-block fill, which looked out of place on the white card.
                  "p-3 rounded-xl border border-l-4 bg-card transition-all cursor-pointer hover:shadow-md hover:bg-muted/40 active:scale-[0.995]",
                  statusColors.border,
                  scanLookupLoading && "opacity-70 pointer-events-none"
                )}
                title="Tap to open scan report"
              >

                <div className="flex items-start gap-3">
                  <div className="flex-1">
                    <div className="font-semibold text-foreground">
                      {appointment.serviceName}
                    </div>
                    
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                      <Clock className="h-3.5 w-3.5" />
                      {format(appointment.startTime, 'h:mm a')} - {format(appointment.endTime, 'h:mm a')}
                      <span className="text-xs">({appointment.durationMinutes} min)</span>
                    </div>

                    <div className="text-sm text-muted-foreground mt-1">
                      {viewMode === 'by_room' ? (
                        <span className="flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5" />
                          {appointment.providerName}
                        </span>
                      ) : (
                        appointment.resourceName && (
                          <span className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5" />
                            {appointment.resourceName}
                          </span>
                        )
                      )}
                    </div>
                  </div>

                  {appointment.appointmentNumber && (
                    <Badge variant="outline" className="text-xs shrink-0 rounded-full">
                      {appointment.appointmentNumber}
                    </Badge>
                  )}
                </div>

                {appointment.checkedInAt && (
                  <div className="mt-2 pt-2 border-t border-current/10 text-xs text-muted-foreground">
                    Check-in Time: {format(appointment.checkedInAt, 'h:mm a')}
                  </div>
                )}

                {displayedNotes && (
                  <div className="mt-2 pt-2 border-t border-current/10 flex items-start justify-between gap-2 text-xs">
                    <div className="flex items-start gap-2 flex-1 min-w-0">
                      <StickyNote className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span className="text-muted-foreground break-words">{displayedNotes}</span>
                    </div>
                    {DEVANAGARI.test(displayedNotes) && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isTranslatingNotes}
                        onClick={handleTranslateNotes}
                        title="Translate note to English and save"
                        className="h-6 px-2 text-[10px] gap-1 shrink-0 bg-primary/10 hover:bg-primary/20 text-primary rounded"
                      >
                        {isTranslatingNotes ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Languages className="h-3 w-3" />
                        )}
                        Translate (हि/मर → EN)
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {appointment.previousVisits !== undefined && appointment.previousVisits > 0 && (
                <div className="mt-2 text-xs text-muted-foreground">
                  Previous Visits: {appointment.previousVisits}
                </div>
              )}
            </div>

            {/* Balance collection only — the invoice button lives in the sticky footer,
                so the card no longer shows two invoice buttons. */}
            {isFullyPaid(appointment.paymentStatus) && hasBalanceDue && !canTakePayment && (
              <div className="p-4 border-b space-y-2">
                {hasBalanceDue && (
                  <Button 
                    className="w-full gap-2 bg-scoring-average hover:bg-scoring-average/90 rounded-xl"
                    size="lg"
                    onClick={() => onPayment(appointment)}
                  >
                    <IndianRupee className="h-4 w-4" />
                    Collect Balance: ₹{balanceDue.toFixed(2)}
                  </Button>
                )}
              </div>
            )}

          </div>

          {/* View Invoice & Payments - always visible for paid/partial (even with balance due) */}
          {(isFullyPaid(appointment.paymentStatus) || isPartiallyPaid(appointment.paymentStatus)) && (
            <div className="p-3 border-t bg-background flex-shrink-0">
              <Button 
                variant="outline"
                className="w-full gap-2 rounded-xl"
                size="lg"
                onClick={handleViewInvoice}
                disabled={loadingInvoice}
              >
                {loadingInvoice ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Receipt className="h-4 w-4" />
                )}
                View Invoice & Payments
              </Button>
            </div>
          )}

          {/* Start / Resume Consultation CTA — doctor + clinic-admin doctor only */}
          {isClinicAdmin !== undefined
            && !((appointment as any).appointmentCategory === 'procedure' || !!(appointment as any).procedureInfo || appointment.serviceType?.toLowerCase() === 'procedure')
            && ['checked_in','ai_scan','scan_done','consultation_started'].includes(appointment.status) && (
            <div className="p-3 border-t bg-background flex-shrink-0">
              <Button
                className="w-full gap-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white"
                size="lg"
                onClick={async () => {
                  if (appointment.status !== 'consultation_started') {
                    try { await onStatusChange(appointment.id, 'start_consultation'); } catch (e) { /* toast handled upstream */ }
                  }
                  setStartVisitOpen(true);
                }}
              >
                <Stethoscope className="h-4 w-4" />
                {appointment.status === 'consultation_started' ? 'Resume Consultation' : 'Start Consultation'}
              </Button>
            </div>
          )}

          {/* Payment CTA */}
          {canTakePayment && (
            <div className="p-3 border-t bg-background flex-shrink-0">
              <Button 
                className={cn(
                  "w-full gap-2 rounded-xl",
                  (hasBalanceDue || hasNewItemsNeedingPayment) && "bg-scoring-average hover:bg-scoring-average/90"
                )}
                size="lg"
                onClick={() => onPayment(appointment)}
              >
                <IndianRupee className="h-4 w-4" />
                {hasBalanceDue 
                  ? `Collect Balance: ₹${balanceDue.toFixed(2)}`
                  : hasNewItemsNeedingPayment
                    ? 'Collect Additional Payment'
                    : 'Take payment'}
              </Button>
            </div>
          )}

          {/* Bottom Toolbar - Glass */}
          <div className="p-2 glass-surface flex items-center justify-around border-t flex-shrink-0">
            <Button
              variant="ghost"
              size="sm"
              className="flex-col gap-0.5 h-auto py-1.5 px-2.5 text-[10px] rounded-xl hover:bg-primary/10"
              disabled={!canGroupBill}
              onClick={() => {
                if (!canGroupBill) return;
                onGroupBill?.(appointment);
              }}
            >
              <Users className="h-4 w-4" />
              Group Bill
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="flex-col gap-0.5 h-auto py-1.5 px-2.5 text-[10px] rounded-xl hover:bg-primary/10"
              onClick={() => {
                toast({
                  title: 'Appointment location',
                  description: `${format(appointment.startTime, 'h:mm a')} • ${viewMode === 'by_room' ? appointment.resourceName : appointment.providerName}`,
                });
              }}
            >
              <MapPin className="h-4 w-4" />
              Locate
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="flex-col gap-0.5 h-auto py-1.5 px-2.5 text-[10px] rounded-xl hover:bg-primary/10"
              disabled={!canFeedback}
              onClick={() => {
                if (!canFeedback) return;
                onFeedback?.(appointment);
              }}
            >
              <MessageSquare className="h-4 w-4" />
              Feedback
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="flex-col gap-0.5 h-auto py-1.5 px-2.5 text-[10px] rounded-xl hover:bg-primary/10"
              onClick={handlePrintClick}
            >
              <Printer className="h-4 w-4" />
              Print
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="flex-col gap-0.5 h-auto py-1.5 px-2.5 text-[10px] rounded-xl hover:bg-primary/10"
              onClick={() => setMoreOpen(true)}
            >
              <MoreVertical className="h-4 w-4" />
              More
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Services Sheet */}
      <AddServicesSheet
        open={addServicesOpen}
        onOpenChange={setAddServicesOpen}
        appointment={appointment}
        appointments={appointments}
        mode={addServicesMode}
        onServicesAdded={async () => {
          setAddServicesOpen(false);
          // Small delay to ensure DB transaction is committed before recalculating
          await new Promise(resolve => setTimeout(resolve, 300));
          // Trigger balance recalculation after services added
          setBalanceCheckTrigger(prev => prev + 1);
          onStatusChange(appointment?.id || '', 'refresh');
          // Auto-sync invoice if one exists; package visits get a separate extras invoice
          if (appointment?.id) {
            const wasExisting = addServicesMode === 'add_to_existing';
            let created: { invoiceId: string; amount: number } | null = null;
            try {
              created = await ensureExtrasInvoice(appointment.id);
            } catch (e: any) {
              toast({ title: 'Could not add to billing', description: e?.message, variant: 'destructive' });
            }
            if (!created) {
              await syncInvoiceWithAppointment(appointment.id, { serviceTaxPercent: procedureTaxPercent, productTaxPercent });
            }
            setBalanceCheckTrigger(prev => prev + 1);
            onStatusChange(appointment.id, 'refresh');
            if (wasExisting) setExtraPayPrompt({ amount: created?.amount ?? null });
          }
        }}
      />

      {/* Payment prompt after adding services */}
      <AlertDialog open={!!extraPayPrompt} onOpenChange={(o) => { if (!o) setExtraPayPrompt(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Service added to billing</AlertDialogTitle>
            <AlertDialogDescription>
              {extraPayPrompt?.amount
                ? `A new invoice of ₹${extraPayPrompt.amount.toFixed(2)} has been added to Billing for the extra service(s).`
                : 'The added service(s) are now on this patient\'s bill.'}{' '}
              Collect payment now or leave it pending for checkout.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Leave as pending</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setExtraPayPrompt(null); if (appointment) onPayment(appointment); }}>
              Collect payment now
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={medicineOpen} onOpenChange={setMedicineOpen}>
        <DialogContent className="max-w-3xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle>Add medicine</DialogTitle></DialogHeader>
          {medicineOpen && clinic?.id && appointment?.patientId && billingPermissions.canCreateInvoice && <PatientInvoiceCreator
            patientId={appointment.patientId} patientName={appointment.patientName} clinicId={clinic.id}
            branchId={(appointment as any).branchId || (appointment as any).branch_id} appointmentId={appointment.id}
            initialItemType="medicine" skipVisitPrefill
            onCancel={() => setMedicineOpen(false)}
            onInvoiceCreated={() => { setMedicineOpen(false); setBalanceCheckTrigger(v => v + 1); void onStatusChange(appointment.id, 'refresh'); }}
          />}
        </DialogContent>
      </Dialog>
      <AddLabTestDialog open={labOpen} onOpenChange={setLabOpen} appointmentId={appointment?.id}
        patientId={appointment?.patientId} doctorId={appointment?.providerId}
        onDone={() => { setBalanceCheckTrigger(prev => prev + 1); onStatusChange(appointment?.id || '', 'refresh'); }} />
      {/* Add Consumables Dialog */}
      <AddConsumablesDialog
        open={consumablesOpen}
        onOpenChange={setConsumablesOpen}
        appointment={appointment}
        readOnly={isLocked}
        onChanged={async () => {
          // Small delay to ensure DB transaction is committed before recalculating
          await new Promise(resolve => setTimeout(resolve, 300));
          setBalanceCheckTrigger(prev => prev + 1);
          onStatusChange(appointment?.id || '', 'refresh');
          // Auto-sync invoice if one exists
          if (appointment?.id) {
            await syncInvoiceWithAppointment(appointment.id, { serviceTaxPercent: procedureTaxPercent, productTaxPercent });
          }
        }}
      />

      {/* Password Verification Dialog */}
      <PasswordVerificationDialog
        open={showPasswordDialog}
        onOpenChange={setShowPasswordDialog}
        onVerified={() => setEditUnlocked(true)}
        title="Unlock Completed Appointment"
        description="This appointment is completed. Enter your password to enable editing of services, consumables, and invoice."
      />

      {/* Invoice View Dialog */}
      {invoiceData && (
        <InvoiceViewDialog
          open={showInvoiceDialog}
          onClose={() => setShowInvoiceDialog(false)}
          invoice={invoiceData}
          clinic={branding}
          canEdit={editUnlocked}
          isCompletedAppointment={isCompleted}
          onRequestUnlock={() => {
            setShowInvoiceDialog(false);
            setShowPasswordDialog(true);
          }}
          onInvoiceUpdated={() => {
            handleViewInvoice();
          }}
        />
      )}

      {/* Start Visit / Consultation Drawer — wizard with all clinical steps */}
      <StartVisitDrawer
        open={startVisitOpen}
        onOpenChange={setStartVisitOpen}
        patientId={appointment.patientId}
        appointmentId={appointment.id}
        appointmentDate={appointment.startTime ? new Date(appointment.startTime).toISOString() : null}
        appointmentType={appointment.serviceType ?? null}
        procedureName={appointment.serviceName ?? null}
        clinicId={clinic?.id ?? null}
        patientName={appointment.patientName}
      />

      {/* Quick Vitals capture from calendar popup */}
      <QuickVitalsDialog
        open={showVitalsDialog}
        onOpenChange={setShowVitalsDialog}
        mode="patient_vitals"
        patientId={appointment.patientId}
        clinicId={clinic?.id}
        recordedBy={appointment.providerId}
        appointmentId={appointment.id}
      />

      {/* BCA report upload from calendar popup */}
      <BcaUploadDialog
        open={showBcaDialog}
        onOpenChange={setShowBcaDialog}
        patientId={appointment.patientId}
        doctorId={appointment.providerId}
        clinicId={clinic?.id}
        appointmentId={appointment.id}
      />

      {/* Scan Report viewer (opens when a session is found) */}
      <ScanReportDialog
        sessionId={reportSessionId}
        patientId={appointment.patientId}
        onClose={() => setReportSessionId(null)}
      />

      {/* Missing package invoice — offer regeneration instead of an error */}
      <AlertDialog open={!!regenPkg} onOpenChange={(o) => { if (!o) setRegenPkg(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Package invoice missing</AlertDialogTitle>
            <AlertDialogDescription>
              {regenPkg
                ? `"${regenPkg.packageName}" was sold without an invoice. Regenerate the package invoice for ₹${Number(regenPkg.price || 0).toLocaleString('en-IN')} (${regenPkg.remaining} of ${regenPkg.total} sessions remaining)? It will be marked as already paid and linked to this package.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={regenerating}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={regenerating}
              onClick={(e) => { e.preventDefault(); handleRegeneratePackageInvoice(); }}
            >
              {regenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Regenerate invoice'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
