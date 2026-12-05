import { isBlockedInternalBookingTime } from '@/lib/appointments/internalBookingTime';
import { BOOKING_SUCCESS_DURATION_MS } from '@/lib/booking/notificationTiming';
import { ReferralFields } from '@/shared/components/patients/ReferralFields';
import { permitsDoctorBranchOverlap } from '@/lib/supabase-shared/doctor-branch-overlap';
import { BookingComplaintField } from './BookingComplaintField';
import { BookingReminderField } from './BookingReminderField';
import { emptyBookingReminder, createBookingReminder } from '@/lib/staffReminders';
import { TemporaryPatientIdReview } from '@/shared/components/patients/TemporaryPatientIdReview';
import { emptyReferral, hasReferral, saveClinicPatientReferral, type ReferralValue } from '@/lib/patients/patientReferral';
import { resolveClinicId as resolveSharedClinicId } from '@/shared/hooks/usePatientSearch';
import { sendBookingConfirmation } from '@/lib/booking/sendBookingConfirmation';
import { getExclusiveBranches, pickBranchForService } from '@/lib/branchServiceFilter';
import { createServiceBranchSelection } from '@/lib/booking/serviceBranchSelection';
import { selectPackageProcedures } from '@/lib/booking/packageProcedures';
import { useClinic } from '@/hooks/useClinic';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { resolveMissingRooms } from '@/lib/booking/resolveRooms';
import { clinicConsultationPrice } from '@/lib/consultationPricing';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger, PopoverAnchor } from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { parseManualTime } from '@/lib/booking/parseManualTime';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useClinicSettings } from '@/hooks/useClinicSettings';
import { usePatientDobRequirement } from '@/hooks/usePatientDobRequirement';
import { useDoctorBranchFees } from '@/hooks/useDoctorConsultationFee';
import { format, addMinutes, parse, subYears } from 'date-fns';
import { Loader2, CalendarDays, Search, UserPlus, Plus, X, Phone, Trash2, CreditCard, Copy, StickyNote, Pencil, MapPin, Package, FlaskConical, AlertCircle, ChevronDown } from 'lucide-react';
import { EditPatientDialog } from '@/components/doctor/EditPatientDialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { extractFunctionError } from '@/lib/supabaseFunctionError';
import { DobInput } from '@/components/ui/dob-input';
import { PATIENT_LANGUAGES } from '@/lib/patientLanguage';
import { composePatientFullName } from '@/lib/patients/patientNameParts';
import { DuplicatePatientDialog, type DuplicateMatch, type RelationType } from './DuplicatePatientDialog';

import { TherapistSelector } from './TherapistSelector';
import { RoomSelector } from './RoomSelector';
import { DURATION_OPTIONS, Patient, Procedure } from './appointmentSchema';
import { ActivePackageRedeemSection } from './ActivePackageRedeemSection';
import { formatPhoneDisplay, normalizePhone, validatePhone, sanitizePhoneInput } from '@/lib/phone';
import { PhoneInput } from '@/components/ui/phone-input';
import { useAppointmentAvailability } from '@/hooks/useAppointmentAvailability';
import { useBranchBusinessHours } from '@/hooks/useBranchBusinessHours';
import { fetchPatientVisitHistory, clinicalVisitType } from '@/lib/resolveVisitType';
import { getBookingErrorMessage } from '@/lib/appointments/bookingErrors';
import { isInternalBookingSlotDisabled } from '@/lib/appointments/bookingSlotChoice';
import { POSModal } from '@/components/calendar/POSModal';
import { LabTestBookingDialog } from '@/components/lab/LabTestBookingDialog';
import type { SchedulerAppointment } from '@/components/calendar/types';



interface Branch {
  id: string;
  branch_name: string;
}

interface ZenotiStyleBookingFormProps {
  mode?: 'full' | 'quick';
  selectedDate: Date;
  selectedTime?: string;
  preselectedDoctor?: string;
  preselectedRoom?: string;
  preselectedDuration?: number;
  preselectedServiceIds?: string[];
  branchId?: string;
  doctorId?: string;
  clinicId?: string;
  /** Patient already chosen (walk-in, package redemption). */
  preselectedPatient?: { id: string; full_name?: string | null; phone?: string | null; email?: string | null } | null;
  /** Restrict the service list (e.g. services included in a package). */
  allowedProcedureIds?: string[];
  onSuccess?: () => void;
  onAppointmentCreated?: (ids: string[]) => void | Promise<void>;
  onCancel?: () => void;
}

interface ServiceItem {
  id: string;
  procedureId: string;
  procedureName: string;
  price: number;
  providerId: string;
  providerName: string;
  therapistId?: string | null;
  therapistName?: string | null;
  roomId: string;
  roomName: string;
  startTime: string;
  duration: number;
  endTime: string;
  packageCovered?: boolean;
  patientPackageId?: string | null;
}

const isUuid = (val: unknown): boolean =>
  typeof val === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

const cleanUuid = (val: unknown): string | null =>
  isUuid(val) && val !== 'none' ? (val as string) : null;

export const ZenotiStyleBookingForm: React.FC<ZenotiStyleBookingFormProps> = ({
  mode = 'full',
  selectedDate,
  // No implicit default: the user must pick a slot explicitly (avoids silent 9:00 AM bookings).
  selectedTime = '',
  preselectedDoctor,
  preselectedRoom,
  preselectedDuration,
  preselectedServiceIds,
  branchId,
  doctorId,
  clinicId,
  preselectedPatient,
  allowedProcedureIds,
  onSuccess,
  onAppointmentCreated,
  onCancel,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const fullView = mode !== 'quick' || showAdvanced;
  const { toast } = useToast();
  const { clinic: activeClinic } = useClinic();
  const bookingClinicId = clinicId || activeClinic?.id;
  const { settings: clinicSettings, defaultConsultationPrice, defaultConsultationDuration } = useClinicSettings();
  const { resolveFee } = useDoctorBranchFees(clinicId || null);
  const [loading, setLoading] = useState(false);
  const serviceBranchSelection = useRef(createServiceBranchSelection());
  useEffect(() => () => serviceBranchSelection.current.invalidate(), [clinicId]);
  
  // Branch selection state - show selector when branchId is 'all' or undefined
  const showBranchSelector = !branchId || branchId === 'all';
  const [selectedBranch, setSelectedBranch] = useState<string>(
    branchId && branchId !== 'all' ? branchId : ''
  );
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loadingBranches, setLoadingBranches] = useState(false);
  
  // Effective branch ID for filtering
  const effectiveBranchId = selectedBranch || (branchId && branchId !== 'all' ? branchId : undefined);
  
  // Patient search state
  const [searchQuery, setSearchQuery] = useState('');
  const [serviceSearch, setServiceSearch] = useState('');
  const [searchResults, setSearchResults] = useState<Patient[]>([]);
  const searchSeqRef = React.useRef(0);
  const [searching, setSearching] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<(Patient & { birth_date?: string | null; gender?: string | null; medical_conditions?: string[] | null; allergies?: string[] | null }) | null>((preselectedPatient as any) ?? null);
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [showEditPatientDialog, setShowEditPatientDialog] = useState(false);
  
  // New patient form
  const [newPatient, setNewPatient] = useState({
    firstName: '',
    middleName: '',
    lastName: '',
    full_name: '',
    phone: '',
    email: '',
    gender: '',
    birthDate: '',
    age: '',
    languageCode: '',
    patientCode: '',
  });

  const [dobUnknown, setDobUnknown] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [duplicateMatches, setDuplicateMatches] = useState<Array<{ id: string; full_name: string | null; phone?: string | null; birth_date?: string | null; gender?: string | null }>>([]);
  const [showDuplicateDialog, setShowDuplicateDialog] = useState(false);
  
  // Service/Appointment state
  const [procedures, setProcedures] = useState<Procedure[]>([]);
  const [selectedProcedure, setSelectedProcedure] = useState<string>('');
  const [procedurePrice, setProcedurePrice] = useState<number>(0);
  const [selectedProvider, setSelectedProvider] = useState<string>(preselectedDoctor || '');
  // Performing therapist (who actually does the procedure) — distinct from the consulting doctor.
  const [selectedTherapist, setSelectedTherapist] = useState<string>('');
  const [formContainer, setFormContainer] = useState<HTMLDivElement | null>(null);
  const [startTime, setStartTime] = useState<string>(selectedTime);
  useEffect(() => { setStartTime(selectedTime); }, [selectedTime]);
  const [timeDropdownOpen, setTimeDropdownOpen] = useState(false);
  const [timeInputText, setTimeInputText] = useState<string>('');
  useEffect(() => {
    if (!startTime) {
      setTimeInputText('');
      return;
    }
    try {
      setTimeInputText(format(parse(startTime, 'HH:mm', new Date()), 'h:mm a'));
    } catch {
      setTimeInputText(startTime);
    }
  }, [startTime]);
  const commitManualTime = useCallback((raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setStartTime('');
      return;
    }
    const parsed = parseManualTime(trimmed);
    if (!parsed) {
      toast({ title: 'Invalid time', description: 'Enter a valid time such as 12:45 PM or 14:30.', variant: 'destructive' });
      if (startTime) {
        try {
          setTimeInputText(format(parse(startTime, 'HH:mm', new Date()), 'h:mm a'));
        } catch {
          setTimeInputText(startTime);
        }
      } else {
        setTimeInputText('');
      }
      return;
    }
    setStartTime(parsed);
  }, [startTime, toast]);
  const [duration, setDuration] = useState<number>(preselectedDuration || 30);
  const [endTime, setEndTime] = useState<string>('');
  const [selectedRoom, setSelectedRoom] = useState<string>(preselectedRoom || '');
  // True when the current room was auto-suggested (safe to clear on service change).
  const roomAutoRef = useRef(false);
  useEffect(() => {
    if (preselectedRoom) { setSelectedRoom(preselectedRoom); roomAutoRef.current = false; }
  }, [preselectedRoom]);
  const [notes, setNotes] = useState<string>('');
  const [bookingComplaint, setBookingComplaint] = useState('');
  const [bookingReminder, setBookingReminder] = useState(emptyBookingReminder);

  // Package redemption state
  const [redeemPackageId, setRedeemPackageId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  // Fetch package details & included procedures (even if package/procedures are inactive/deleted in masters)
  const { data: packageInfo, isLoading: packageLoading, error: packageError } = useQuery({
    queryKey: ['zenoti-package-info', redeemPackageId, selectedPatient?.id, bookingClinicId],
    enabled: !!redeemPackageId && !!selectedPatient?.id && !!bookingClinicId,
    queryFn: async () => {
      if (!redeemPackageId || !selectedPatient?.id || !bookingClinicId) throw new Error('Package context is missing');
      // redeemPackageId is a patient_packages.id — resolve its treatment package first
      const { data: pp, error: ppError } = await supabase
        .from('patient_packages')
        .select('package_id, invoice_id, doctor_id, therapist_id')
        .eq('id', redeemPackageId)
        .eq('patient_id', selectedPatient.id)
        .eq('clinic_id', bookingClinicId)
        .eq('status', 'active')
        .gt('sessions_remaining', 0)
        .maybeSingle();
      if (ppError) throw ppError;
      if (!pp) throw new Error('This active patient package could not be loaded');
      const pkgId = pp.package_id;
      const assignedDoctorId = (pp as any)?.doctor_id || null;
      const assignedTherapistId = (pp as any)?.therapist_id || null;
      const ids = new Set<string>();
      const fallbackProcs: Procedure[] = [];
      const quota = new Map<string, number>();
      const nameToId = new Map<string, string>();
      const norm = (s: any) => String(s || '').trim().toLowerCase();

      // Primary source: treatment_packages.included_procedures
      const { data: pkg, error: pkgError } = await supabase
        .from('treatment_packages')
        .select('included_procedures, service_groups')
        .eq('id', pkgId)
        .eq('clinic_id', bookingClinicId)
        .maybeSingle();
      if (pkgError) throw pkgError;
      const included = (pkg as any)?.included_procedures;
      if (Array.isArray(included) && included.length > 0) {
        included.forEach((it: any) => {
          const pid = it?.procedure_id || it?.id;
          if (!pid) return;
          ids.add(pid);
          fallbackProcs.push({
            id: pid,
            procedure_name: it.procedure_name || it.name || 'Package Procedure',
            procedure_category: it.procedure_category || null,
            duration_minutes: Number(it.duration_minutes) || 30,
            base_price: Number(it.price_per_session || it.base_price || 0),
          });
          const nm = norm(it.procedure_name || it.name);
          if (nm) nameToId.set(nm, pid);
          const n = Number(it.sessions || it.quantity || 0);
          if (n > 0) quota.set(pid, (quota.get(pid) || 0) + n);
        });
      }

      // Group mode procedures
      if (ids.size === 0 && Array.isArray((pkg as any)?.service_groups)) {
        (pkg as any).service_groups.forEach((grp: any) => {
          const procs = Array.isArray(grp.procedures) ? grp.procedures : (Array.isArray(grp.services) ? grp.services : []);
          procs.forEach((p: any) => {
            const pid = p?.procedure_id || p?.id;
            if (!pid) return;
            ids.add(pid);
            fallbackProcs.push({
              id: pid,
              procedure_name: p.procedure_name || p.name || 'Package Procedure',
              procedure_category: p.procedure_category || 'Package',
              duration_minutes: Number(p.duration_minutes) || 30,
              base_price: Number(p.price || 0),
            });
          });
        });
      }

      // Fallback: check invoice items from when the package was sold
      if (ids.size === 0 && (pp as any)?.invoice_id) {
        const { data: invItems, error: invError } = await supabase
          .from('invoice_items')
          .select('ref_id, item_name, quantity, unit_price')
          .eq('invoice_id', (pp as any).invoice_id);
        if (invError) throw invError;
        (invItems || []).forEach((it: any) => {
          if (it.ref_id) {
            ids.add(it.ref_id);
            fallbackProcs.push({
              id: it.ref_id,
              procedure_name: it.item_name || 'Package Procedure',
              procedure_category: 'Package',
              duration_minutes: 30,
              base_price: Number(it.unit_price || 0),
            });
            const nm = norm(it.item_name);
            if (nm) nameToId.set(nm, it.ref_id);
            const n = Number(it.quantity || 0);
            if (n > 0) quota.set(it.ref_id, (quota.get(it.ref_id) || 0) + n);
          }
        });
      }

      // Fallback: legacy treatment_package_items
      if (ids.size === 0) {
        const { data, error } = await supabase
          .from('treatment_package_items')
          .select('procedure_id')
          .eq('package_id', pkgId);
        if (error) throw error;
        (data || []).forEach((r: any) => { if (r.procedure_id) ids.add(r.procedure_id); });
      }

      // Hide procedures whose sessions in this package are already used up
      if (quota.size > 0 && pp) {
        const { data: used, error: usageError } = await supabase
          .from('package_session_usage' as any)
          .select('procedure_id, procedure_name')
          .eq('patient_package_id', redeemPackageId);
        if (usageError) throw usageError;
        const usedCount = new Map<string, number>();
        ((used as any[]) || []).forEach((u) => {
          const pid = u.procedure_id || nameToId.get(norm(u.procedure_name));
          if (pid) usedCount.set(pid, (usedCount.get(pid) || 0) + 1);
        });
        quota.forEach((q, pid) => { if ((usedCount.get(pid) || 0) >= q) ids.delete(pid); });
      }

      return {
        procedureIds: Array.from(ids),
        fallbackProcs,
        assignedDoctorId,
        assignedTherapistId,
      };
    },
  });

  const packageProcedureIds = packageInfo?.procedureIds || [];

  const effectivePackageProcedureIds = useMemo(() => {
    if (redeemPackageId) {
      if (!packageInfo) return [];
      return allowedProcedureIds?.length ? packageProcedureIds.filter(id => allowedProcedureIds.includes(id)) : packageProcedureIds;
    }
    const set = new Set<string>();
    (allowedProcedureIds || []).forEach(id => { if (id) set.add(id); });
    packageProcedureIds.forEach(id => { if (id) set.add(id); });
    return Array.from(set);
  }, [allowedProcedureIds, packageProcedureIds, redeemPackageId, packageInfo]);

  // Procedures visible in the Service dropdown — strictly limited to package procedures when redeeming
  const visibleProcedures = useMemo(() => {
    if (redeemPackageId) {
      return selectPackageProcedures(procedures, effectivePackageProcedureIds, packageInfo?.fallbackProcs);
    }
    return procedures;
  }, [procedures, redeemPackageId, effectivePackageProcedureIds, packageInfo?.fallbackProcs]);

  // Auto-select procedure if package has only 1 procedure
  useEffect(() => {
    if (redeemPackageId && visibleProcedures.length === 1 && !selectedProcedure) {
      handleProcedureChange(visibleProcedures[0].id);
    }
  }, [redeemPackageId, visibleProcedures, selectedProcedure]);

  // Auto-fill doctor and therapist from package attribution if assigned
  useEffect(() => {
    if (redeemPackageId && packageInfo) {
      if (packageInfo.assignedDoctorId) {
        setSelectedProvider(packageInfo.assignedDoctorId);
      }
      if (packageInfo.assignedTherapistId) {
        setSelectedTherapist(packageInfo.assignedTherapistId);
      }
    }
  }, [redeemPackageId, packageInfo]);

  // Clear current procedure selection if it leaves the allowed set
  useEffect(() => {
    if (!redeemPackageId) return;
    if (selectedProcedure && selectedProcedure !== '' &&
        selectedProcedure !== 'consultation' &&
        !effectivePackageProcedureIds.includes(selectedProcedure)) {
      setSelectedProcedure('');
      setProcedurePrice(0);
    }
    if (selectedProcedure === 'consultation' || selectedProcedure === 'follow_up') {
      setSelectedProcedure('');
      setProcedurePrice(0);
    }
  }, [redeemPackageId, effectivePackageProcedureIds, selectedProcedure]);


  // Clash modal (promise-based so the save flow can wait for the user's choice)
  const [clashInfo, setClashInfo] = useState<{ clashes: string[]; requested: Date; next: Date | null } | null>(null);
  const clashResolver = React.useRef<((v: 'move' | 'double' | 'cancel') => void) | null>(null);
  const askClash = (info: { clashes: string[]; requested: Date; next: Date | null }) =>
    new Promise<'move' | 'double' | 'cancel'>((resolve) => { clashResolver.current = resolve; setClashInfo(info); });
  const resolveClash = (v: 'move' | 'double' | 'cancel') => {
    clashResolver.current?.(v);
    clashResolver.current = null;
    setClashInfo(null);
  };

  // Configured clinic hours (Settings -> Hours & Booking) for this branch/day.
  const businessHours = useBranchBusinessHours(effectiveBranchId, selectedDate ?? null);

  // Live availability for the selected provider on the selected date.
  const availability = useAppointmentAvailability({
    doctorId: cleanUuid(selectedProvider) || undefined,
    branchId: effectiveBranchId || undefined,
    date: selectedDate ?? null,
    slotMinutes: 15,
  });
  const slotStatusMap = React.useMemo(() => {
    const m = new Map<string, 'available' | 'booked' | 'past'>();
    for (const s of availability.slots) m.set(format(s.start, 'HH:mm'), s.status);
    return m;
  }, [availability.slots]);
  const hasAvailability = !!selectedProvider && availability.window !== null;

  const minutesOf = React.useCallback((time: string) => {
    const [h, m] = time.split(':').map(Number);
    return Number.isNaN(h) || Number.isNaN(m) ? null : h * 60 + m;
  }, []);

  // A slot falls outside the configured clinic hours (or the clinic is closed).
  const isOutsideBusinessHours = React.useCallback((time: string, slotDuration = 0) => {
    if (businessHours.isLoading || businessHours.isError || businessHours.isClosed) return true;
    const mins = minutesOf(time);
    if (mins === null) return true;
    if (businessHours.isWithinHours) {
      return !businessHours.isWithinHours(mins, slotDuration);
    }
    if (businessHours.openMinutes === null || businessHours.closeMinutes === null) return true;
    return mins < businessHours.openMinutes || mins + slotDuration > businessHours.closeMinutes;
  }, [businessHours, minutesOf]);

  // Block past slots today and earlier dates using clinic time.
  const isPastSlot = React.useCallback((time: string) => {
    if (!selectedDate || !time) return false;
    return isBlockedInternalBookingTime(new Date(selectedDate), time);
  }, [selectedDate]);

  // Selectable start times: real availability slots when we have them, otherwise
  // a full 06:00–23:00 grid, always clamped to the configured clinic hours.
  // Earlier dates are excluded; elapsed times today stay selectable for staff.
  const timeSlotOptions = React.useMemo(() => {
    // If a provider is selected and they are off on this day / not at this branch, offer no slots (KAN-197)
    if (selectedProvider && !availability.isLoading && availability.dayOff) {
      return [];
    }

    const set = new Set<string>();
    if (selectedProvider) {
      if (availability.slots.length > 0) {
        for (const s of availability.slots) {
          set.add(format(s.start, 'HH:mm'));
        }
      }
      // Also generate 15-min increments within availability.window so 10:15, 10:45 etc are selectable (Sr. 42)
      if (availability.window) {
        const startM = availability.window.start.getHours() * 60 + availability.window.start.getMinutes();
        const endM = availability.window.end.getHours() * 60 + availability.window.end.getMinutes();
        for (let m = startM; m + duration <= endM; m += 15) {
          const hh = String(Math.floor(m / 60)).padStart(2, '0');
          const mm = String(m % 60).padStart(2, '0');
          set.add(`${hh}:${mm}`);
        }
      }
      // If doctor has no availability window and no slots, but dayOff is false (unconfigured roster fallback),
      // allow branch business hours
      if (!hasAvailability && set.size === 0) {
        for (let h = 0; h <= 23; h++) {
          for (const m of [0, 15, 30, 45]) {
            set.add(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
          }
        }
      }
    } else {
      // No doctor selected yet: allow booking across all open clinic hours
      for (let h = 0; h <= 23; h++) {
        for (const m of [0, 15, 30, 45]) {
          set.add(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
        }
      }
    }

    return Array.from(set)
      .filter(t => !isPastSlot(t) && !isOutsideBusinessHours(t, duration))
      .sort();
  }, [selectedProvider, availability.dayOff, availability.isLoading, availability.slots, availability.window, hasAvailability, duration, isOutsideBusinessHours, isPastSlot, timeDropdownOpen]);

  // If a past / off-hours slot arrived from the calendar click (or the clock
  // rolled past the selected slot), drop it so a valid time must be picked.
  React.useEffect(() => {
    if (businessHours.isLoading || businessHours.isError) return;
    if (
      startTime &&
      (isPastSlot(startTime) ||
        isOutsideBusinessHours(startTime, duration) ||
        (selectedProvider && availability.dayOff))
    ) {
      // TC-2: never clear the clicked time silently — say why it can't be used.
      const reason = isPastSlot(startTime)
        ? 'That time has already passed. Please pick a future time slot.'
        : selectedProvider && availability.dayOff
          ? 'The selected doctor is off on this day. Pick another doctor or day.'
          : 'That time is outside clinic hours.';
      toast({ title: `Pick another time (${startTime})`, description: reason, variant: 'destructive' });
      setStartTime('');
      setEndTime('');
    }
  }, [startTime, duration, isPastSlot, isOutsideBusinessHours, selectedProvider, availability.dayOff, businessHours.isLoading, businessHours.isError]);





  const [showNotes, setShowNotes] = useState(false);
  
  // Services list (for multiple services)
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [providerNames, setProviderNames] = useState<Record<string, string>>({});
  const [roomNames, setRoomNames] = useState<Record<string, string>>({});
  
  // Fetch all branches the booker can pick from.
  // Resolution order: clinicId prop → doctor's clinic_id → branches scheduled to that doctor.
  useEffect(() => {
    if (!showBranchSelector) return;
    let cancelled = false;
    (async () => {
      setLoadingBranches(true);
      try {
        const map = new Map<string, Branch>();
        let resolvedClinicId: string | null = clinicId || null;

        if (!resolvedClinicId && doctorId) {
          const { data: dp } = await supabase
            .from('doctor_profiles')
            .select('clinic_id')
            .eq('user_id', doctorId)
            .maybeSingle();
          resolvedClinicId = (dp as any)?.clinic_id || null;
        }

        if (resolvedClinicId) {
          const { data: clinicBranches } = await supabase
            .from('clinic_branches')
            .select('id, branch_name')
            .eq('clinic_id', resolvedClinicId)
            .eq('is_active', true)
            .order('branch_name');
          (clinicBranches || []).forEach((b: any) => map.set(b.id, b));
        }

        // Union branches assigned via doctor_branch_schedules (visiting consultants)
        if (doctorId) {
          const { data: doctorProfile } = await supabase
            .from('doctor_profiles')
            .select('id')
            .eq('user_id', doctorId)
            .maybeSingle();

          const profileId = doctorProfile?.id;
          if (!profileId) {
            if (!resolvedClinicId) {
              setBranches([]);
            }
          } else {
          const { data: scheduled } = await (supabase as any)
            .from('doctor_branch_schedules')
            .select('branch_id, clinic_branches!inner(id, branch_name, is_active)')
            .eq('doctor_id', profileId)
            .eq('clinic_id', resolvedClinicId || '00000000-0000-0000-0000-000000000000')
            .eq('is_active', true);
          (scheduled || []).forEach((row: any) => {
            const cb = row.clinic_branches;
            if (cb?.is_active && !map.has(cb.id)) {
              map.set(cb.id, { id: cb.id, branch_name: cb.branch_name });
            }
          });
          }
        }

        if (cancelled) return;
        const list = Array.from(map.values()).sort((a, b) =>
          a.branch_name.localeCompare(b.branch_name)
        );
        setBranches(list);

        // Auto-select if exactly one branch and nothing chosen yet
        if (list.length === 1) {
          setSelectedBranch((prev) => prev || list[0].id);
        }
      } catch (err) {
        console.error('[ZenotiStyleBookingForm] loadBranches failed:', err);
      } finally {
        if (!cancelled) setLoadingBranches(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [showBranchSelector, doctorId, clinicId]);
  
  // Auto-infer branch from room selection
  const handleRoomChange = async (roomId: string, auto = false) => {
    setSelectedRoom(roomId);
    roomAutoRef.current = auto;
    
    // If branch selector is shown and a room is selected, auto-infer branch
    if (showBranchSelector && roomId && roomId !== 'none' && !selectedBranch) {
      const { data: room } = await supabase
        .from('clinic_resources')
        .select('branch_id')
        .eq('id', roomId)
        .maybeSingle();
      
      if (room?.branch_id) {
        setSelectedBranch(room.branch_id);
        toast({ title: 'Branch auto-selected from room' });
      }
    }
  };

  // Calculate end time whenever start time or duration changes
  useEffect(() => {
    if (startTime && duration) {
      try {
        const start = parse(startTime, 'HH:mm', new Date());
        const end = addMinutes(start, duration);
        setEndTime(format(end, 'HH:mm'));
      } catch {
        setEndTime('');
      }
    } else {
      setEndTime('');
    }
  }, [startTime, duration]);

  const [providerClinicId, setProviderClinicId] = useState<string | null>(null);

  // Fetch procedures for the selected provider or clinic
  useEffect(() => {
    let cancelled = false;
    const fetchProcedures = async () => {
      let targetClinicId = clinicId || providerClinicId;
      if (cleanUuid(selectedProvider) && !targetClinicId) {
        const { data: docProf } = await supabase
          .from('doctor_profiles')
          .select('clinic_id')
          .eq('user_id', cleanUuid(selectedProvider)!)
          .maybeSingle();

        if (docProf?.clinic_id) {
          if (!cancelled) setProviderClinicId(docProf.clinic_id);
          targetClinicId = docProf.clinic_id;
        }
      }

      if (!targetClinicId) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user?.id) {
          const { data: staff } = await supabase
            .from('branch_staff')
            .select('clinic_id')
            .eq('user_id', user.id)
            .limit(1).maybeSingle();
          if (staff?.clinic_id) {
            targetClinicId = staff.clinic_id;
          } else {
            const { data: ca } = await supabase
              .from('clinic_admins')
              .select('clinic_id')
              .eq('user_id', user.id)
              .maybeSingle();
            if (ca?.clinic_id) {
              targetClinicId = ca.clinic_id;
            }
          }
        }
      }

      if (!targetClinicId) {
        if (!cancelled) setProcedures([]);
        return;
      }

      // Base: load active procedures for normal bookings
      const { data: activeData, error: activeErr } = await supabase
        .from('clinic_procedures')
        .select('id, procedure_name, procedure_category, duration_minutes, base_price, is_active')
        .eq('clinic_id', targetClinicId)
        .eq('is_active', true)
        .order('procedure_name');

      if (cancelled || activeErr) return;

      const procsMap = new Map<string, Procedure>((activeData || []).map(p => [p.id, {
        id: p.id,
        procedure_name: p.procedure_name,
        procedure_category: p.procedure_category,
        duration_minutes: p.duration_minutes,
        base_price: Number(p.base_price) || 0,
      }]));

      // When redeeming a package (or restricted to package procedures), explicitly load
      // the package's procedures (even if inactive or from an inactive/deleted package)
      if (redeemPackageId && effectivePackageProcedureIds.length > 0) {
        const missingIds = effectivePackageProcedureIds.filter(id => !procsMap.has(id));
        if (missingIds.length > 0) {
          const { data: pkgDbProcs } = await supabase
            .from('clinic_procedures')
            .select('id, procedure_name, procedure_category, duration_minutes, base_price, is_active')
            .eq('clinic_id', targetClinicId)
            .in('id', missingIds);

          (pkgDbProcs || []).forEach(p => {
            procsMap.set(p.id, {
              id: p.id,
              procedure_name: p.procedure_name,
              procedure_category: p.procedure_category,
              duration_minutes: p.duration_minutes,
              base_price: Number(p.base_price) || 0,
            });
          });
        }

        // Fallback snapshot for any procedures deleted from clinic_procedures
        (packageInfo?.fallbackProcs || []).forEach(fp => {
          if (!procsMap.has(fp.id)) {
            procsMap.set(fp.id, fp);
          }
        });
      }

      if (!cancelled) {
        setProcedures(Array.from(procsMap.values()));
      }
    };
    
    fetchProcedures();
    return () => { cancelled = true; };
  }, [selectedProvider, clinicId, redeemPackageId, (effectivePackageProcedureIds || []).join(','), packageInfo?.fallbackProcs]);

  // Handle procedure selection - update duration, price, and reset room
  // (room may have been auto-suggested for the previous procedure)
  const handleProcedureChange = (procedureId: string) => {
    setSelectedProcedure(procedureId);
    // KAN-168: switch to the branch that offers this service.
    serviceBranchSelection.current.resolve(procedureId, effectiveBranchId, getExclusiveBranches, (target, allowed) => {
        setSelectedBranch(target);
        const name = branches.find((b: any) => b.id === target)?.branch_name
          || 'the right branch';
        toast({
          title: `Branch switched to ${name}`,
          description: allowed.length === 1
            ? 'This service is only offered at this branch.'
            : 'This service is not offered at the previous branch. You can change the branch if needed.',
        });
      }).catch(() => { toast({ title: 'Could not check service branches', description: 'Please select the service again before booking.', variant: 'destructive' }); });
    // Only clear an auto-suggested room; keep a room the user clicked or picked.
    if (roomAutoRef.current) { setSelectedRoom(''); roomAutoRef.current = false; }
    const procedure = procedures.find(p => p.id === procedureId);
    if (procedure) {
      setDuration(procedure.duration_minutes);
      // When redeeming a package, the procedure is covered — no charge
      setProcedurePrice(redeemPackageId ? 0 : (procedure.base_price || 0));
    } else if (procedureId === 'consultation') {
      setDuration(defaultConsultationDuration);
      const resolved = resolveFee(selectedProvider, effectiveBranchId || null);
      setProcedurePrice(resolved.consultation_fee ?? defaultConsultationPrice);
    } else if (procedureId === 'follow_up') {
      setDuration(defaultConsultationDuration);
      const resolved = resolveFee(selectedProvider, effectiveBranchId || null);
      setProcedurePrice(
        resolved.follow_up_fee ??
        clinicConsultationPrice('follow_up', { ...clinicSettings }) ?? 0
      );
    }
  };


  // Add service to list
  const handleAddService = async () => {
    if (redeemPackageId && (packageLoading || packageError || !packageInfo || !effectivePackageProcedureIds.includes(selectedProcedure))) {
      toast({ title: 'Package service unavailable', description: 'Choose an unused service from this patient package. Reopen booking if the package could not load.', variant: 'destructive' });
      return;
    }
    if (businessHours.isLoading || businessHours.isError) {
      toast({ title: businessHours.isLoading ? 'Clinic hours are loading' : 'Could not load clinic hours', description: 'Please wait or reopen booking to retry.', variant: 'destructive' });
      return;
    }
    if (!selectedProvider) {
      toast({ title: 'Select a consulting doctor', description: 'Choose a consulting doctor to add this service.', variant: 'destructive' });
      document.getElementById('booking-consulting-doctor')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    if (!selectedProcedure) {
      // Do NOT auto-fall-back to "General Consultation" — that was silently
      // adding consultation rows when users only intended to add an extra service.
      toast({ title: 'Please select a service before adding', variant: 'destructive' });
      return;
    }
    if (!startTime) {
      toast({
        title: 'Please select a start time',
        description: businessHours.isClosed
          ? `The clinic is marked closed on ${format(selectedDate ?? new Date(), 'EEEE')}. Open this day in Settings → Hours & Booking to book.`
          : timeSlotOptions.length === 0
            ? 'No start times fall inside the configured clinic hours for this date and duration.'
            : undefined,
        variant: 'destructive',
      });
      return;
    }

    if (isPastSlot(startTime)) {
      toast({ title: 'Time slot already passed', description: 'Please pick a future time slot.', variant: 'destructive' });
      return;
    }
    if (isOutsideBusinessHours(startTime, duration)) {
      toast({ title: 'Outside clinic hours', description: 'This time is outside the configured clinic working hours.', variant: 'destructive' });
      return;
    }



    // Get procedure name
    const procedure = procedures.find(p => p.id === selectedProcedure);
    const procedureName = procedure?.procedure_name || (selectedProcedure === 'follow_up' ? 'Follow-up Consultation' : 'General Consultation');

    // Fetch provider name if not cached
    let providerName = providerNames[selectedProvider];
    if (!providerName && cleanUuid(selectedProvider)) {
      const { data } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', cleanUuid(selectedProvider)!)
        .single();
      providerName = data?.full_name || 'Unknown';
      setProviderNames(prev => ({ ...prev, [selectedProvider]: providerName }));
    } else if (selectedProvider === 'none') {
      providerName = 'Assign at execution (Fast Track)';
    }

    // Fetch room name if not cached
    let roomName = roomNames[selectedRoom];
    if (!roomName && selectedRoom && selectedRoom !== 'none') {
      const { data } = await supabase
        .from('clinic_resources')
        .select('resource_name')
        .eq('id', selectedRoom)
        .single();
      roomName = data?.resource_name || 'No Room';
      setRoomNames(prev => ({ ...prev, [selectedRoom]: roomName }));
    }

    const covered = !!redeemPackageId;
    const newService: ServiceItem = {
      id: crypto.randomUUID(),
      procedureId: selectedProcedure || 'consultation',
      procedureName,
      price: covered ? 0 : (procedurePrice || defaultConsultationPrice),
      providerId: selectedProvider,
      providerName: providerName || 'Unknown',
      therapistId: cleanUuid(selectedTherapist),
      therapistName: selectedTherapist === 'none'
        ? 'Assign at execution (Fast Track)'
        : (cleanUuid(selectedTherapist) ? (providerNames[selectedTherapist] || null) : null),
      roomId: cleanUuid(selectedRoom) || '',
      roomName: roomName || '-',
      startTime,
      duration,
      endTime,
      packageCovered: covered,
      patientPackageId: covered ? redeemPackageId : null,
    };


    setServices(prev => [...prev, newService]);

    // Calculate next start time based on current end time
    if (endTime) {
      setStartTime(endTime);
    }

    // Reset service selection for next entry
    setSelectedProcedure('');
    setProcedurePrice(0);
    
    toast({ title: 'Service added', description: procedureName });
  };

  // Remove service from list
  const handleRemoveService = (serviceId: string) => {
    setServices(prev => prev.filter(s => s.id !== serviceId));
  };

  // Calculate total price
  const totalPrice =
    services.reduce((sum, s) => sum + (s.packageCovered ? 0 : s.price), 0) +
    (redeemPackageId ? 0 : (procedurePrice || 0));


  // KAN-174/175: search and registration must use the SAME clinic. Registration used to
  // fall back to the provider's home clinic, saving patients under a clinic the staff
  // member can't search (hidden patient + "already exists").
  const resolvePracticeClinicId = useCallback(async (): Promise<string | null> => {
    if (clinicId) return clinicId;
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user?.id;
    if (!uid && !doctorId) return null;
    if (doctorId || uid) {
      const { data: dp } = await supabase.from('doctor_profiles').select('clinic_id').eq('user_id', (doctorId || uid)!).maybeSingle();
      if ((dp as any)?.clinic_id) return (dp as any).clinic_id;
    }
    if (uid) {
      const { data: ca } = await supabase.from('clinic_admins').select('clinic_id').eq('user_id', uid).limit(1).maybeSingle();
      if ((ca as any)?.clinic_id) return (ca as any).clinic_id;
      return await resolveSharedClinicId(uid); // receptionists / branch staff
    }
    return null;
  }, [clinicId, doctorId]);
  const [newReferral, setNewReferral] = useState<ReferralValue>(emptyReferral);
  const [referralClinicId, setReferralClinicId] = useState<string | undefined>(undefined);
  const { requirePatientDob, dobPolicyLoading, dobPolicyError } = usePatientDobRequirement(clinicId || referralClinicId);
  useEffect(() => {
    let stale = false;
    resolvePracticeClinicId().then((c) => { if (!stale) setReferralClinicId(c || undefined); });
    return () => { stale = true; };
  }, [resolvePracticeClinicId]);

  // Patient search
  const handleSearch = useCallback(async () => {
    const seq = ++searchSeqRef.current;
    if (!searchQuery.trim() || searchQuery.length < 2) {
      setSearchResults([]);
      return;
    }
    
    setSearching(true);
    try {
      const query = searchQuery.trim();
      const safe = query.replace(/[%,()]/g, ' ').trim();
      const digits = safe.replace(/\D/g, '');
      const cols = 'id, full_name, phone, email, birth_date, gender, medical_conditions, allergies';
      const orFilter = digits.length >= 3 && digits.length === safe.replace(/[\s\-\+]/g, '').length
        ? `phone.ilike.%${digits}%`
        : `full_name.ilike.%${safe.split(/\s+/).join('%')}%,phone.ilike.%${safe}%`;

      const cId = await resolvePracticeClinicId();

      // Search is restricted to this clinic's patients only — no platform-wide lookup.
      if (!cId) { if (seq === searchSeqRef.current) setSearchResults([]); return; }
      const tasks: Promise<any>[] = [];
      tasks.push(supabase.from('clinic_patient_relationships')
        .select(`patient_id, clinic_patient_id, patient_code, profiles!clinic_patient_relationships_patient_id_fkey!inner(${cols})`)
        .eq('clinic_id', cId).is('deleted_at', null).or(orFilter, { foreignTable: 'profiles' }).limit(20) as any);
      tasks.push(supabase.from('clinic_patient_relationships')
        .select(`patient_id, clinic_patient_id, patient_code, profiles!clinic_patient_relationships_patient_id_fkey!inner(${cols})`)
        .eq('clinic_id', cId).is('deleted_at', null).or(`clinic_patient_id.ilike.%${safe}%,patient_code.ilike.%${safe}%`).limit(10) as any);

      const results = await Promise.allSettled(tasks);
      const map = new Map<string, any>();
      for (const r of results) {
        if (r.status !== 'fulfilled' || r.value?.error) continue;
        for (const row of r.value.data || []) {
          const prof = row.profiles ?? row;
          const code = row.clinic_patient_id?.trim() || row.patient_code?.trim() || null;
          if (prof?.id && !map.has(prof.id)) map.set(prof.id, { ...prof, _clinicCode: code });
        }
      }
      if (seq !== searchSeqRef.current) return; // stale response
      setSearchResults(Array.from(map.values()).slice(0, 15));
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setSearching(false);
    }
  }, [searchQuery, resolvePracticeClinicId]);

  // Auto-search on typing (debounced)
  useEffect(() => {
    if (searchQuery.length >= 2) {
      const timer = setTimeout(handleSearch, 300);
      return () => clearTimeout(timer);
    } else {
      setSearchResults([]);
    }
  }, [searchQuery, handleSearch]);

  // Register new patient via edge function (server-side, doesn't affect current session)
  const handleRegisterPatient = async () => {
    if (!newPatient.firstName.trim() || !newPatient.full_name) {
      toast({ title: 'Please fill in first name', variant: 'destructive' });
      return;
    }
    const phoneCheck = validatePhone(newPatient.phone);
    if (!phoneCheck.valid) {
      toast({ title: phoneCheck.error || 'Invalid phone number', variant: 'destructive' });
      return;
    }

    if (dobPolicyLoading || dobPolicyError) {
      toast({ title: 'Clinic settings unavailable. Please try again.', variant: 'destructive' });
      return;
    }
    // Birth information is required only when the active clinic opts in.
    if (requirePatientDob && !newPatient.birthDate && !newPatient.age) {
      toast({ title: 'Date of birth or age is required', variant: 'destructive' });
      return;
    }
    let derivedBirthDate: string | undefined;
    if (newPatient.birthDate) {
      const d = new Date(newPatient.birthDate);
      if (isNaN(d.getTime()) || d > new Date()) {
        toast({ title: 'Invalid date of birth', variant: 'destructive' });
        return;
      }
      derivedBirthDate = newPatient.birthDate;
    } else if (newPatient.age.trim()) {
      const ageNum = parseInt(newPatient.age, 10);
      if (isNaN(ageNum) || ageNum < 0 || ageNum > 120) {
        toast({ title: 'Age must be between 0 and 120', variant: 'destructive' });
        return;
      }
      derivedBirthDate = format(subYears(new Date(), ageNum), 'yyyy-MM-dd');
    }

    setRegistering(true);
    try {
      const { data, error } = await supabase.functions.invoke('invite-patient', {
        body: {
          patientName: newPatient.full_name,
          patientEmail: newPatient.email || null,
          phone: phoneCheck.normalized,
          birthDate: derivedBirthDate,
          gender: newPatient.gender || null,
          languageCode: newPatient.languageCode || null,
          patientCode: newPatient.patientCode.trim() || undefined,
          doctorId: cleanUuid(selectedProvider) || cleanUuid(doctorId) || undefined,
          clinicId: (await resolvePracticeClinicId()) || undefined,
          branchId: effectiveBranchId || undefined,
          forceCreate: false,

        },
      });

      if (error) throw error;

      // Duplicate detected — open dialog to let user link existing or add family member.
      if (data?.duplicateFound) {
        setDuplicateMatches(data.matches || []);
        setShowDuplicateDialog(true);
        return;
      }

      if (!data?.success) {
        throw new Error(data?.error || 'Failed to create patient');
      }

      const newId = data.userId || data.patientId;
      if (!newId) throw new Error('Patient was created but no ID was returned.');

      await finalizeSelectedPatient(newId, derivedBirthDate!, phoneCheck.normalized, data.isExisting);
    } catch (err: any) {
      console.error('Registration error:', err);
      const description = await extractFunctionError(err);
      toast({
        title: 'Registration failed',
        description,
        variant: 'destructive',
      });
    } finally {
      setRegistering(false);
    }
  };

  // Shared: fetch the newly created/linked profile and set it as the selected patient.
  const finalizeSelectedPatient = async (
    newId: string,
    derivedBirthDate: string,
    normalizedPhone: string,
    isExisting?: boolean,
  ) => {
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, full_name, email, phone, birth_date, gender')
      .eq('id', newId)
      .maybeSingle();

    const patient = profile ?? {
      id: newId,
      full_name: newPatient.full_name,
      email: newPatient.email || null,
      phone: normalizedPhone,
      birth_date: derivedBirthDate,
      gender: newPatient.gender || null,
    };

    if (!isExisting && hasReferral(newReferral)) {
      const cid = await resolvePracticeClinicId();
      if (cid) {
        saveClinicPatientReferral({ clinicId: cid, patientId: newId, value: newReferral })
          .catch((e) => console.warn('Booking referral not saved', e));
      }
    }
    setNewReferral(emptyReferral);
    setSelectedPatient(patient as any);
    setShowRegisterForm(false);
    setNewPatient({ firstName: '', middleName: '', lastName: '', full_name: '', phone: '', email: '', gender: '', birthDate: '', age: '', languageCode: '', patientCode: '' });
    setDobUnknown(false);
    toast({
      title: isExisting ? 'Patient found!' : 'Patient registered successfully!',
      description: isExisting ? 'Existing patient linked. Proceeding to booking.' : undefined,
    });
  };

  // Duplicate dialog: link the existing patient to this doctor's practice.
  const handleLinkExistingDuplicate = async (match: DuplicateMatch) => {
    setRegistering(true);
    try {
      const { data, error } = await supabase.functions.invoke('invite-patient', {
        body: {
          linkExistingPatientId: match.id,
          doctorId: cleanUuid(selectedProvider) || cleanUuid(doctorId) || undefined,
          clinicId: (await resolvePracticeClinicId()) || undefined,
        },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Failed to link patient');

      setShowDuplicateDialog(false);
      setDuplicateMatches([]);
      await finalizeSelectedPatient(match.id, match.birth_date || '', match.phone || '', true);
    } catch (err: any) {
      const description = await extractFunctionError(err);
      toast({ title: 'Link failed', description, variant: 'destructive' });
    } finally {
      setRegistering(false);
    }
  };

  // Duplicate dialog: create a new patient (family member) with forceCreate and record the relation.
  const handleCreateFamilyMember = async (headOfFamily: DuplicateMatch, relation: RelationType) => {
    const phoneCheck = validatePhone(newPatient.phone);
    if (!phoneCheck.valid) {
      toast({ title: phoneCheck.error || 'Invalid phone', variant: 'destructive' });
      return;
    }
    let derivedBirthDate: string | undefined;
    if (newPatient.birthDate) {
      derivedBirthDate = newPatient.birthDate;
    } else if (newPatient.age) {
      const ageNum = parseInt(newPatient.age, 10);
      if (!isNaN(ageNum)) derivedBirthDate = format(subYears(new Date(), ageNum), 'yyyy-MM-dd');
    }

    setRegistering(true);
    try {
      const { data, error } = await supabase.functions.invoke('invite-patient', {
        body: {
          patientName: newPatient.full_name,
          patientEmail: newPatient.email || null,
          phone: phoneCheck.normalized,
          birthDate: derivedBirthDate,
          gender: newPatient.gender || null,
          languageCode: newPatient.languageCode || null,
          patientCode: newPatient.patientCode.trim() || undefined,
          doctorId: cleanUuid(selectedProvider) || cleanUuid(doctorId) || undefined,
          clinicId: (await resolvePracticeClinicId()) || undefined,
          branchId: effectiveBranchId || undefined,
          forceCreate: true,

        },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Failed to create family member');

      const newId = data.userId || data.patientId;
      if (!newId) throw new Error('Patient was created but no ID was returned.');

      // Record the family relation (best-effort — don't block booking on failure).
      try {
        const { data: userRes } = await supabase.auth.getUser();
        await supabase.from('patient_family_relations').insert({
          patient_id: newId,
          related_patient_id: headOfFamily.id,
          relation_type: relation,
          created_by: userRes?.user?.id || null,
        } as any);
        // Also list it in the patient profile's Family tab
        await supabase.from('patient_family_members').insert({
          primary_patient_id: headOfFamily.id,
          related_patient_id: newId,
          relationship: relation,
          clinic_id: clinicId || null,
        } as any);
      } catch (relErr) {
        console.warn('Family relation insert warning:', relErr);
      }

      setShowDuplicateDialog(false);
      setDuplicateMatches([]);
      await finalizeSelectedPatient(newId, derivedBirthDate || '', phoneCheck.normalized, false);
    } catch (err: any) {
      const description = await extractFunctionError(err);
      toast({ title: 'Registration failed', description, variant: 'destructive' });
    } finally {
      setRegistering(false);
    }
  };


  // Repeat booking - copies last booking pattern for same patient
  const handleRepeat = () => {
    toast({ 
      title: 'Repeat Booking', 
      description: 'Copies the same services from last appointment for this patient. Coming soon!' 
    });
  };

  // Take payment: book the appointment, then open the payment screen for it
  const payAfterBookRef = React.useRef(false);
  // Optional lab tests ordered against the new appointment right after booking
  const [addLabTests, setAddLabTests] = useState(false);
  const [labForAppointment, setLabForAppointment] = useState<{ id: string; branchId?: string; doctorId?: string } | null>(null);
  const [posAppointment, setPosAppointment] = useState<SchedulerAppointment | null>(null);
  // Nothing to charge when every booked item is covered by a package
  const fullyPackageCovered =
    totalPrice === 0 &&
    (!!redeemPackageId || (services.length > 0 && services.every(s => s.packageCovered)));

  const handleTakePayment = () => {
    if (fullyPackageCovered) {
      toast({
        title: 'Covered by package',
        description: 'This appointment is paid through the package, so no payment is collected.',
      });
      return;
    }
    payAfterBookRef.current = true;
    void handleSubmit();
  };

  // Handle patient updated - refresh patient data
  const handlePatientUpdated = async () => {
    if (selectedPatient) {
      const { data } = await supabase
        .from('profiles')
        .select('id, full_name, phone, email, birth_date, gender, medical_conditions, allergies')
        .eq('id', selectedPatient.id)
        .single();
      
      if (data) {
        setSelectedPatient(data);
      }
    }
  };

  // Book appointment
  const handleSubmit = async () => {
    if (redeemPackageId && (packageLoading || packageError || !packageInfo ||
      (selectedProcedure && !effectivePackageProcedureIds.includes(selectedProcedure)) ||
      services.some(service => service.patientPackageId === redeemPackageId && !effectivePackageProcedureIds.includes(service.procedureId)))) {
      toast({ title: 'Package service unavailable', description: 'Reopen booking and choose an unused service from this patient package.', variant: 'destructive' });
      return;
    }
    if (businessHours.isLoading || businessHours.isError) {
      toast({ title: businessHours.isLoading ? 'Clinic hours are loading' : 'Could not load clinic hours', description: 'Please wait or reopen booking to retry.', variant: 'destructive' });
      return;
    }
    if (!selectedPatient) {
      toast({ title: 'Please select a patient', variant: 'destructive' });
      return;
    }
    
    // Validate branch when branch selector is shown
    if (showBranchSelector && !selectedBranch) {
      toast({ title: 'Please select a branch', variant: 'destructive' });
      return;
    }
    
    // Check if we have services or current form has a provider.
    // The in-form (draft) service row counts as a service — it is committed
    // further down — so tell the user exactly which field is missing.
    const hasServices = services.length > 0;
    const hasCurrentService = selectedProvider && startTime;

    if (!hasServices && !hasCurrentService) {
      if (!selectedProvider) {
        toast({ title: 'Please select a doctor for this service', variant: 'destructive' });
      } else if (!startTime) {
        toast({
          title: 'Please select a start time',
          description: businessHours.isClosed
            ? `The clinic is marked closed on ${format(selectedDate ?? new Date(), 'EEEE')}. Open this day in Settings → Hours & Booking to book.`
            : timeSlotOptions.length === 0
              ? 'No start times fall inside the configured clinic hours for this date and duration.'
              : undefined,
          variant: 'destructive',
        });
      } else {
        toast({ title: 'Please add at least one service', variant: 'destructive' });
      }
      return;
    }


    // Block back-dated bookings: no slot may start in the past.

    const allSlots = [
      ...services.map(s => ({ time: s.startTime, duration: s.duration })),
      ...(hasCurrentService ? [{ time: startTime, duration }] : []),
    ];
    const pastSlot = allSlots.find(slot => isPastSlot(slot.time));
    if (pastSlot) {
      toast({
        title: 'Time slot already passed',
        description: `${format(parse(pastSlot.time, 'HH:mm', new Date()), 'h:mm a')} is in the past. Please pick a future time slot.`,
        variant: 'destructive',
      });
      return;
    }

    // Block bookings outside the configured clinic hours.
    const offHoursSlot = allSlots.find(slot => isOutsideBusinessHours(slot.time, slot.duration));
    if (offHoursSlot) {
      toast({
        title: 'Outside clinic hours',
        description: `${format(parse(offHoursSlot.time, 'HH:mm', new Date()), 'h:mm a')} is outside the configured clinic working hours.`,
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();

      
      // Resolve clinic_id with fallback chain (prop -> branch -> clinic_admins -> doctor_profiles)
      let resolvedClinicId: string | null = clinicId || null;
      if (!resolvedClinicId && effectiveBranchId) {
        const { data: br } = await supabase.from('clinic_branches').select('clinic_id').eq('id', effectiveBranchId).maybeSingle();
        if ((br as any)?.clinic_id) resolvedClinicId = (br as any).clinic_id;
      }
      if (!resolvedClinicId && user?.id) {
        const { data: ca } = await supabase.from('clinic_admins').select('clinic_id').eq('user_id', user.id).maybeSingle();
        if (ca?.clinic_id) resolvedClinicId = ca.clinic_id;
      }
      if (!resolvedClinicId) {
        const candidateDoctorId = cleanUuid(selectedProvider) || cleanUuid(services[0]?.providerId) || cleanUuid(preselectedDoctor) || cleanUuid(doctorId) || cleanUuid(user?.id);
        if (candidateDoctorId) {
          const { data: dp } = await supabase.from('doctor_profiles').select('clinic_id').eq('user_id', candidateDoctorId).maybeSingle();
          if (dp?.clinic_id) resolvedClinicId = dp.clinic_id;
        }
      }
      if (!resolvedClinicId) {
        toast({ title: 'Cannot determine clinic', description: 'Your account is not linked to a clinic. Please contact admin.', variant: 'destructive' });
        setLoading(false);
        return;
      }

      const resolveValidDoctorId = async (candidateId?: string | null): Promise<string> => {
        const candidate = cleanUuid(candidateId);
        if (candidate) return candidate;

        const preselected = cleanUuid(preselectedDoctor);
        if (preselected) return preselected;

        const docProp = cleanUuid(doctorId);
        if (docProp) return docProp;

        // If logged-in user is a doctor in this clinic:
        if (user?.id && isUuid(user.id)) {
          const { data: dp } = await supabase
            .from('doctor_profiles')
            .select('user_id')
            .eq('user_id', user.id)
            .eq('clinic_id', resolvedClinicId)
            .maybeSingle();
          if (dp?.user_id) return dp.user_id;
        }

        // Fallback to first doctor profile in this clinic:
        if (resolvedClinicId) {
          const { data: firstDoc } = await supabase
            .from('doctor_profiles')
            .select('user_id')
            .eq('clinic_id', resolvedClinicId)
            .limit(1)
            .maybeSingle();
          if (firstDoc?.user_id) return firstDoc.user_id;
        }

        if (user?.id && isUuid(user.id)) return user.id;
        throw new Error('Please select a consulting doctor');
      };

      // ── Tenant-isolation guard ──────────────────────────────────────────
      // Ensure the patient is actively linked to resolvedClinicId in
      // clinic_patient_relationships. If they aren't, link them so the DB
      // validate_appointment_tenant_isolation() trigger passes and the
      // appointment is recorded under the correct clinic and doctor.
      if (selectedPatient?.id && resolvedClinicId) {
        const { data: cprRecord } = await supabase
          .from('clinic_patient_relationships')
          .select('id, relationship_status, deleted_at')
          .eq('patient_id', selectedPatient.id)
          .eq('clinic_id', resolvedClinicId)
          .maybeSingle();

        if (!cprRecord) {
          await supabase
            .from('clinic_patient_relationships')
            .insert({
              clinic_id: resolvedClinicId,
              patient_id: selectedPatient.id,
              relationship_status: 'active',
              consent_given: true,
              branch_id: effectiveBranchId || null,
            } as any);
        } else if (cprRecord.deleted_at || cprRecord.relationship_status !== 'active') {
          await supabase
            .from('clinic_patient_relationships')
            .update({
              deleted_at: null,
              relationship_status: 'active',
              branch_id: effectiveBranchId || null,
            } as any)
            .eq('id', cprRecord.id);
        }
      }
      // ── End tenant-isolation guard ──────────────────────────────────────

      // Derive visit type from the patient's actual history so an existing
      // patient is never stored (and later labelled) as a new/baseline visit.
      const visitHistory = await fetchPatientVisitHistory(selectedPatient.id, resolvedClinicId);
      const derivedClinicalVisitType = clinicalVisitType(visitHistory);
      
      // Build list of appointments to create (track per-row package metadata)
      const appointmentsToCreate: any[] = [];
      const apptMeta: Array<{ packageId: string | null; procedureId: string | null; procedureName: string | null; providerId: string | null }> = [];
      
      // Validate that each service / appointment fits within clinic operational hours
      const itemsToValidate = services.length > 0 ? services : (hasCurrentService ? [{ startTime, duration }] : []);
      for (const item of itemsToValidate) {
        if (isOutsideBusinessHours(item.startTime, item.duration)) {
          toast({
            title: 'Outside Clinic Hours',
            description: `The selected time (${item.startTime}) falls outside clinic working hours on this day.`,
            variant: 'destructive',
          });
          setLoading(false);
          return;
        }
      }

      // Add services from the list
      for (const service of services) {
        const [hours, minutes] = service.startTime.split(':');
        const appointmentDateTime = new Date(selectedDate);
        appointmentDateTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);
        const isFollowUp = service.procedureId === 'follow_up';
        const isProcedure = !!service.procedureId && service.procedureId !== 'consultation' && !isFollowUp;
        const covered = !!service.packageCovered;
        
        const targetDoctorId = await resolveValidDoctorId(service.providerId);
        const safeTherapistId = cleanUuid(service.therapistId);
        const safeRoomId = cleanUuid(service.roomId);

        appointmentsToCreate.push({
          doctor_id: targetDoctorId,
          therapist_id: safeTherapistId,
          patient_id: selectedPatient.id,
          branch_id: effectiveBranchId || null,
          resource_id: safeRoomId,
          appointment_date: appointmentDateTime.toISOString(),
          appointment_type: isProcedure ? 'procedure' : isFollowUp ? 'follow_up' : 'consultation',
          appointment_category: isProcedure ? 'procedure' : 'clinical',
          visit_type: isProcedure ? 'procedure' : derivedClinicalVisitType,
          duration_minutes: service.duration,
          notes: notes || null,
          booking_complaint: bookingComplaint.trim() || null,
          status: 'scheduled',
          payment_status: covered ? 'package_covered' : 'pending',
          created_by: user?.id,
          clinic_id: resolvedClinicId,
        });
        apptMeta.push({
          packageId: covered ? (service.patientPackageId || null) : null,
          procedureId: isProcedure ? service.procedureId : null,
          procedureName: service.procedureName,
          providerId: targetDoctorId,
        });
      }
      
      // Add current form service only if the cart is empty (otherwise it duplicates a service already in `services`)
      if (!hasServices && hasCurrentService && selectedProcedure) {
        const [hours, minutes] = startTime.split(':');
        const appointmentDateTime = new Date(selectedDate);
        appointmentDateTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);
        const isFollowUp = selectedProcedure === 'follow_up';
        const isProcedure = !!selectedProcedure && selectedProcedure !== 'consultation' && !isFollowUp;
        const covered = !!redeemPackageId;
        
        const targetDoctorId = await resolveValidDoctorId(selectedProvider);
        const safeTherapistId = cleanUuid(selectedTherapist);
        const safeRoomId = cleanUuid(selectedRoom);

        appointmentsToCreate.push({
          doctor_id: targetDoctorId,
          therapist_id: safeTherapistId,
          patient_id: selectedPatient.id,
          branch_id: effectiveBranchId || null,
          resource_id: safeRoomId,
          appointment_date: appointmentDateTime.toISOString(),
          appointment_type: isProcedure ? 'procedure' : isFollowUp ? 'follow_up' : 'consultation',
          appointment_category: isProcedure ? 'procedure' : 'clinical',
          visit_type: isProcedure ? 'procedure' : derivedClinicalVisitType,
          duration_minutes: duration,
          notes: notes || null,
          booking_complaint: bookingComplaint.trim() || null,
          status: 'scheduled',
          payment_status: covered ? 'package_covered' : 'pending',
          created_by: user?.id,
          clinic_id: resolvedClinicId,
        });
        const proc = procedures.find(p => p.id === selectedProcedure);
        apptMeta.push({
          packageId: covered ? redeemPackageId : null,
          procedureId: isProcedure ? selectedProcedure : null,
          procedureName: proc?.procedure_name || (selectedProcedure === 'consultation' ? 'Consultation' : selectedProcedure === 'follow_up' ? 'Follow-up Consultation' : null),
          providerId: targetDoctorId,
        });
      }
      
      // If no services added but form is filled, use form data
      if (appointmentsToCreate.length === 0 && hasCurrentService) {
        const [hours, minutes] = startTime.split(':');
        const appointmentDateTime = new Date(selectedDate);
        appointmentDateTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);
        const covered = !!redeemPackageId;
        
        const targetDoctorId = await resolveValidDoctorId(selectedProvider);
        const safeTherapistId = cleanUuid(selectedTherapist);
        const safeRoomId = cleanUuid(selectedRoom);

        appointmentsToCreate.push({
          doctor_id: targetDoctorId,
          therapist_id: safeTherapistId,
          patient_id: selectedPatient.id,
          branch_id: effectiveBranchId || null,
          resource_id: safeRoomId,
          appointment_date: appointmentDateTime.toISOString(),
          appointment_type: 'consultation',
          appointment_category: 'clinical',
          visit_type: derivedClinicalVisitType,
          duration_minutes: duration,
          notes: notes || null,
          booking_complaint: bookingComplaint.trim() || null,
          status: 'scheduled',
          payment_status: covered ? 'package_covered' : 'pending',
          created_by: user?.id,
          clinic_id: resolvedClinicId,
        });
        apptMeta.push({
          packageId: covered ? redeemPackageId : null,
          procedureId: null,
          procedureName: 'Consultation',
          providerId: targetDoctorId,
        });
      }
      
      // Room assignment: fill empty rooms from the branch's default-room setting.
      if ((appointmentsToCreate as any[]).some((a) => !a.resource_id)) {
        const res = await resolveMissingRooms(appointmentsToCreate as any[], effectiveBranchId || null, resolvedClinicId || clinicId || null, mode === 'quick');
        if (!res.ok) {
          const isFastTrackRoom = selectedRoom === 'none' || services.some(s => s.roomId === 'none');
          if (!isFastTrackRoom) {
            toast({ title: (res as { message: string }).message, variant: 'destructive' });
            setLoading(false);
            return;
          }
        } else if ('picked' in res && res.picked.length) {
          toast({ title: `Room assigned: ${res.picked.join(', ')}` });
        }
      }

      // A branch switch may leave explicit cart selections stale; never save those silently.
      const selectedRoomIds = [...new Set(appointmentsToCreate.map(appointment => appointment.resource_id).filter(Boolean))] as string[];
      if (selectedRoomIds.length) {
        const { data: selectedRooms, error: roomError } = await supabase.from('clinic_resources')
          .select('id, clinic_id, branch_id, is_available, resource_type').in('id', selectedRoomIds);
        if (roomError) throw roomError;
        const validIds = new Set((selectedRooms || []).filter(room => room.is_available && room.resource_type === 'room'
          && room.clinic_id === resolvedClinicId && (!effectiveBranchId || !room.branch_id || room.branch_id === effectiveBranchId)).map(room => room.id));
        if (selectedRoomIds.some(id => !validIds.has(id))) {
          toast({ title: 'Please choose an available room at the selected branch for each service', variant: 'destructive' });
          return;
        }
      }

      // Double-booking guard: same therapist, doctor or room at an overlapping time.
      // Offers the next free time for the whole booking, or an explicit double-book.
      {
        const busy: { s: number; e: number; who: string }[][] = [];
        const clashes: string[] = [];
        const { data: overlapSettings, error: overlapSettingsError } = await supabase.from('clinics')
          .select('allow_doctor_branch_overlap').eq('id', resolvedClinicId).single();
        if (overlapSettingsError) throw overlapSettingsError;
        for (const a of appointmentsToCreate as any[]) {
          const start = new Date(a.appointment_date);
          const dayStart = new Date(start); dayStart.setHours(0, 0, 0, 0);
          const dayEnd = new Date(start); dayEnd.setHours(23, 59, 59, 999);
          const people = [cleanUuid(a.doctor_id), cleanUuid(a.therapist_id)].filter(Boolean) as string[];
          const ors = [
            ...people.map((id: string) => `doctor_id.eq.${id}`),
            ...people.map((id: string) => `therapist_id.eq.${id}`),
          ];
          const list: { s: number; e: number; who: string }[] = [];
          if (ors.length) {
            const { data: existing, error: conflictError } = await supabase
              .from('appointments')
              .select('appointment_date, duration_minutes, resource_id, status, clinic_id, branch_id, doctor_id, therapist_id')
              .eq('clinic_id', resolvedClinicId)
              .gte('appointment_date', dayStart.toISOString())
              .lte('appointment_date', dayEnd.toISOString())
              .not('status', 'in', '(cancelled,no_show,rescheduled)')
              .or(ors.join(','));
            if (conflictError) throw conflictError;
            for (const e of (existing || []) as any[]) {
              const doctorOverlapAllowed = permitsDoctorBranchOverlap(overlapSettings?.allow_doctor_branch_overlap === true,
                resolvedClinicId, effectiveBranchId, e);
              const therapistConflict = !!e.therapist_id && people.includes(e.therapist_id)
                || !!a.therapist_id && people.includes(a.therapist_id) && e.doctor_id === a.therapist_id;
              if (doctorOverlapAllowed && !therapistConflict) continue;
              const es = new Date(e.appointment_date).getTime();
              list.push({ s: es, e: es + (e.duration_minutes || 30) * 60000, who: 'doctor/therapist' });
            }
          }
          busy.push(list);
          const st = start.getTime(), en = st + (a.duration_minutes || 30) * 60000;
          list.filter((x) => x.s < en && x.e > st).forEach((x) =>
            clashes.push(`${format(new Date(x.s), 'h:mm a')}–${format(new Date(x.e), 'h:mm a')} (${x.who} already booked)`));
        }

        if (clashes.length) {
          // Find the smallest shift (15-min steps) that frees every appointment in this booking
          const appts = appointmentsToCreate as any[];
          const fits = (shift: number) => appts.every((a, i) => {
            const st = new Date(a.appointment_date).getTime() + shift;
            const en = st + (a.duration_minutes || 30) * 60000;
            const endOfDay = new Date(a.appointment_date); endOfDay.setHours(23, 59, 59, 999);
            if (en > endOfDay.getTime()) return false;
            if (isOutsideBusinessHours(format(new Date(st), 'HH:mm'), a.duration_minutes || 30)) return false;
            return !busy[i].some((x) => x.s < en && x.e > st);
          });
          let shift: number | null = null;
          for (let m = 15; m <= 24 * 60; m += 15) { if (fits(m * 60000)) { shift = m * 60000; break; } }

          const nextStart = shift !== null ? new Date(new Date(appts[0].appointment_date).getTime() + shift) : null;
          const choice = await askClash({
            clashes: [...new Set(clashes)],
            requested: new Date(appts[0].appointment_date),
            next: nextStart,
          });
          if (choice === 'move' && shift !== null && nextStart) {
            appts.forEach((a) => { a.appointment_date = new Date(new Date(a.appointment_date).getTime() + shift!).toISOString(); });
            setStartTime(format(nextStart, 'HH:mm'));
          } else if (choice !== 'double') {
            setLoading(false);
            return;
          }
        }
      }

      // Insert all appointments
      let { data: createdAppointments, error } = await supabase
        .from('appointments')
        .insert(appointmentsToCreate)
        .select('id');
      if (error && /Room already (booked|reserved)/i.test(error.message || '') &&
          window.confirm('This room is already booked at this time. Book anyway with overlap?')) {
        ({ data: createdAppointments, error } = await supabase
          .from('appointments')
          .insert((appointmentsToCreate as any[]).map((a) => ({ ...a, room_overlap_confirmed: true })))
          .select('id'));
      }
      if (error) throw error;
      // Services are inserted just below; wait briefly so the message lists them
      if (createdAppointments?.length) {
        const ids = createdAppointments.map((a) => a.id);
        const firstAppt = (appointmentsToCreate as any[])[0];
        const isPastAppt = firstAppt?.appointment_date && new Date(firstAppt.appointment_date).getTime() <= Date.now();

        // When booking a past appointment, do not send WhatsApp message or reminder notification
        if (!isPastAppt) {
          setTimeout(() => sendBookingConfirmation(ids), 3000);
          // Optional staff reminder (e.g. confirmation call); a failure never undoes the booking.
          createBookingReminder(bookingReminder, {
            clinicId: resolvedClinicId, branchId: effectiveBranchId || null, appointmentId: ids[0],
            appointmentDate: firstAppt.appointment_date, patientId: selectedPatient.id,
            patientName: (selectedPatient as any).full_name ?? null,
          }).catch((e) => console.warn('Reminder not saved', e));
        }
      }

      
      // Insert services for each appointment
      if (createdAppointments && createdAppointments.length > 0) {
        const servicesToInsert: Array<{
          appointment_id: string;
          procedure_id: string | null;
          service_name: string;
          service_category: string | null;
          duration_minutes: number;
          price: number;
        }> = [];
        
        // Map services to their appointments
        for (let i = 0; i < createdAppointments.length; i++) {
          const aptId = createdAppointments[i].id;
          
          // Find the corresponding service data
          if (i < services.length) {
            const service = services[i];
            const procedure = procedures.find(p => p.id === service.procedureId);
            servicesToInsert.push({
              appointment_id: aptId,
              procedure_id: (service.procedureId === 'consultation' || service.procedureId === 'follow_up') ? null : service.procedureId,
              service_name: service.procedureName,
              service_category: procedure?.procedure_category || null,
              duration_minutes: service.duration,
              price: service.packageCovered ? 0 : (service.price || 0),
            });
          } else {
            // This is from the current form (not from services list)
            const procedure = procedures.find(p => p.id === selectedProcedure);
            servicesToInsert.push({
              appointment_id: aptId,
              procedure_id: (selectedProcedure === 'consultation' || selectedProcedure === 'follow_up') ? null : selectedProcedure,
              service_name: procedure?.procedure_name || (selectedProcedure === 'consultation' ? 'Consultation' : selectedProcedure === 'follow_up' ? 'Follow-up Consultation' : 'Procedure'),
              service_category: procedure?.procedure_category || null,
              duration_minutes: duration,
              price: redeemPackageId ? 0 : (procedurePrice || 0),
            });
          }
        }

        
        if (servicesToInsert.length > 0) {
          const { error: servicesError } = await supabase
            .from('appointment_services')
            .insert(servicesToInsert);
          if (servicesError) {
            console.error('Failed to save appointment services:', servicesError);
          }
        }

        // Auto-billing: insert services from booking template's preselected service IDs
        if (preselectedServiceIds?.length) {
          const { data: templateServices } = await supabase
            .from('procedure_services')
            .select('id, procedure_id, service_name, duration_minutes, default_price')
            .in('id', preselectedServiceIds);

          if (templateServices?.length) {
            const templateRows: Array<{
              appointment_id: string;
              procedure_id: string | null;
              service_name: string;
              duration_minutes: number;
              price: number;
            }> = [];
            for (const apt of createdAppointments) {
              for (const svc of templateServices) {
                templateRows.push({
                  appointment_id: apt.id,
                  procedure_id: svc.procedure_id,
                  service_name: svc.service_name,
                  duration_minutes: svc.duration_minutes || 0,
                  price: Number(svc.default_price) || 0,
                });
              }
            }
            const { error: templateError } = await supabase
              .from('appointment_services')
              .insert(templateRows);
            if (templateError) {
              console.error('Failed to save template services:', templateError);
            }
          }
        }
      }



      // Redeem package sessions for any package-covered appointments
      if (createdAppointments && createdAppointments.length > 0) {
        for (let i = 0; i < createdAppointments.length; i++) {
          const meta = apptMeta[i];
          if (!meta?.packageId) continue;
          try {
            const { error: rpcErr } = await supabase.rpc('record_package_session', {
              p_patient_package_id: meta.packageId,
              p_procedure_id: meta.procedureId,
              p_procedure_name: meta.procedureName,
              p_performed_by: meta.providerId,
              p_session_notes: `Redeemed at booking ${createdAppointments[i].id}`,
              p_appointment_id: createdAppointments[i].id,
            });
            if (rpcErr) throw rpcErr;
          } catch (redeemErr: any) {
            toast({
              title: 'Appointment booked, but session could not be redeemed',
              description: redeemErr.message || 'Please redeem manually from the patient profile.',
              variant: 'destructive',
            });
          }
        }
      }
      

      
      // Refresh every package counter (booking panel, profile, reports) right away
      if (apptMeta.some((m) => m?.packageId)) {
        const keys = ['active-patient-packages-for-booking', 'zenoti-package-procedure-ids', 'patient-packages', 'package-session-usage', 'package-sales', 'package-session-tracker', 'pkg-usage-by-proc', 'patient-packages-tab'];
        queryClient.invalidateQueries({ predicate: (q) => keys.some((k) => String(q.queryKey?.[0] ?? '').includes(k)) });
      }

      const count = appointmentsToCreate.length;
      if (createdAppointments?.length) {
        try { await onAppointmentCreated?.(createdAppointments.map(a => a.id)); }
        catch { toast({ title: 'Appointment booked', description: 'Follow-up linking failed. Link the appointment from the follow-up calendar.', variant: 'destructive' }); }
      }
      toast({ 
        title: count > 1 
          ? `${count} appointments booked successfully` 
          : 'Appointment booked successfully',
        duration: BOOKING_SUCCESS_DURATION_MS,
      });
      if (payAfterBookRef.current && createdAppointments && createdAppointments.length > 0) {
        payAfterBookRef.current = false;
        const first: any = appointmentsToCreate[0];
        const start = new Date(first.appointment_date);
        const dur = Number(first.duration_minutes) || 30;
        const names = services.length ? services.map(sv => sv.procedureName).filter(Boolean) : [first.service_name || first.appointment_type || 'Consultation'];
        setPosAppointment({
          id: createdAppointments[0].id,
          mergedIds: createdAppointments.map((a: any) => a.id),
          patientId: selectedPatient!.id,
          patientName: (selectedPatient as any).full_name || 'Patient',
          patientPhone: (selectedPatient as any).phone || undefined,
          serviceType: first.appointment_type || 'procedure',
          serviceName: names.join(' + '),
          services: services.filter(sv => !sv.packageCovered).map(sv => ({ name: sv.procedureName, price: Number(sv.price) || 0 })),
          providerId: first.doctor_id,
          providerName: services[0]?.providerName || '',
          startTime: start,
          endTime: new Date(start.getTime() + dur * 60000),
          durationMinutes: dur,
          status: 'confirmed',
          paymentStatus: 'pending',
          hasSpecialNotes: false,
          branchId: first.branch_id || undefined,
        } as any);
        return;
      }
      payAfterBookRef.current = false;
      if (addLabTests && createdAppointments && createdAppointments.length > 0) {
        setLabForAppointment({
          id: createdAppointments[0].id,
          branchId: (appointmentsToCreate as any[])[0]?.branch_id || undefined,
          doctorId: (appointmentsToCreate as any[])[0]?.doctor_id || undefined,
        });
        return;
      }
      onSuccess?.();
    } catch (error: any) {
      payAfterBookRef.current = false;
      // Structured logging: gather full booking context to aid diagnosis
      const context = {
        patient_id: selectedPatient?.id ?? null,
        clinic_id: clinicId ?? null,
        branch_id: effectiveBranchId ?? null,
        provider_id: selectedProvider ?? null,
        service_count: services?.length ?? 0,
        services_preview: (services || []).slice(0, 5).map((s: any) => ({
          providerId: s.providerId,
          procedureId: s.procedureId,
          startTime: s.startTime,
          duration: s.duration,
          roomId: s.roomId,
        })),
        date: selectedDate?.toISOString?.() ?? null,
        error_code: error?.code ?? null,
        error_details: error?.details ?? null,
        error_hint: error?.hint ?? null,
        supabase_status: error?.status ?? null,
      };
      console.error('[Booking] Failed to create appointment', {
        message: error?.message,
        stack: error?.stack,
        ...context,
      });
      try {
        const { data: { user } } = await supabase.auth.getUser();
        await supabase.from('crash_logs').insert({
          user_id: user?.id ?? null,
          message: `Booking failure: ${error?.message ?? 'unknown'}`,
          error_name: error?.name ?? 'BookingError',
          stack: error?.stack ?? null,
          url: typeof window !== 'undefined' ? window.location.href : null,
          route: 'ZenotiStyleBookingForm',
          user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
          context,
        });
      } catch (logErr) {
        console.error('[Booking] Failed to persist crash log', logErr);
      }
      toast({
        title: 'Failed to book appointment',
        description: getBookingErrorMessage(error),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div ref={setFormContainer} className="flex flex-col h-full min-h-0 w-full overflow-hidden">
      {/* Scrollable content area */}
      <ScrollArea className="flex-1 min-h-0 w-full">
        <div className="flex flex-col lg:flex-row gap-4 p-4 pb-12 w-full min-w-0">
          {/* Left Column - Patient Info (38%) */}
          <div className="w-full lg:w-[38%] min-w-0 space-y-3 shrink-0">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-1.5 h-1.5 rounded-full bg-primary" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Patient</h3>
            </div>
            
            {selectedPatient ? (
              <div className="space-y-3">
                {/* Compact Patient Card */}
                <div className="rounded-lg border bg-muted/30 p-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <span className="text-xs font-bold text-primary">
                        {selectedPatient.full_name?.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground break-words" title={selectedPatient.full_name || ''}>{(() => { const parts = String(selectedPatient.full_name || '').trim().split(/\s+/); return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : (parts[0] || 'Patient'); })()}</p>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-1">
                    <p className="text-xs text-muted-foreground flex items-center gap-1 whitespace-nowrap">
                      <Phone className="w-3 h-3" />
                      {formatPhoneDisplay(selectedPatient.phone) || 'No phone'}
                    </p>
                    <div className="flex items-center gap-1">
                      <Button 
                        variant="ghost" 
                        size="sm"
                        className="h-7 text-xs px-2"
                        onClick={() => setShowEditPatientDialog(true)}
                      >
                        <Pencil className="w-3 h-3 mr-1" />
                        Edit
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        className="h-7 text-xs px-2"
                        onClick={() => setSelectedPatient(null)}
                      >
                        Change
                      </Button>
                    </div>
                  </div>
                </div>
                
                <TemporaryPatientIdReview clinicId={clinicId} branchId={effectiveBranchId} patientId={selectedPatient.id} />
                {/* Quick Actions */}
                <div className={cn('space-y-2', !fullView && 'hidden')}>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Quick Actions</p>
                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="flex-1 h-8 text-xs gap-1.5"
                      onClick={handleRepeat}
                    >
                      <Copy size={14} />
                      Repeat
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="flex-1 h-8 text-xs gap-1.5"
                      onClick={() => setShowNotes(!showNotes)}
                    >
                      <StickyNote size={14} />
                      {showNotes ? 'Hide Note' : 'Add Note'}
                    </Button>
                  </div>
                </div>
                
                {/* Register New Patient - Always visible */}
                <Button 
                  variant="ghost" 
                  size="sm"
                  className="w-full h-7 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
                  onClick={() => {
                    setSelectedPatient(null);
                    setShowRegisterForm(true);
                  }}
                >
                  <UserPlus size={14} />
                  Register Different Patient
                </Button>
              </div>
            ) : showRegisterForm ? (
              <div className="space-y-2 rounded-lg border p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">New Patient</span>
                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => setShowRegisterForm(false)}>
                    <X className="h-3 w-3" />
                  </Button>
                </div>
                
                <div className="grid grid-cols-2 gap-2">
                  <div className="min-w-0">
                    <Label htmlFor="booking-first-name" className="text-xs">First Name *</Label>
                    <Input
                      id="booking-first-name"
                      placeholder="First"
                      value={newPatient.firstName}
                      onChange={(e) => {
                        const firstName = e.target.value;
                        setNewPatient((prev) => ({
                          ...prev,
                          firstName,
                          full_name: composePatientFullName({
                            firstName,
                            middleName: prev.middleName,
                            lastName: prev.lastName,
                          }),
                        }));
                      }}
                      autoComplete="given-name"
                      className="h-8 text-sm"
                    />
                  </div>
                  <div className="min-w-0">
                    <Label htmlFor="booking-middle-name" className="text-xs">Middle Name</Label>
                    <Input
                      id="booking-middle-name"
                      placeholder="Optional"
                      value={newPatient.middleName}
                      onChange={(e) => {
                        const middleName = e.target.value;
                        setNewPatient((prev) => ({
                          ...prev,
                          middleName,
                          full_name: composePatientFullName({
                            firstName: prev.firstName,
                            middleName,
                            lastName: prev.lastName,
                          }),
                        }));
                      }}
                      autoComplete="additional-name"
                      className="h-8 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="booking-last-name" className="text-xs">Last Name</Label>
                  <Input
                    id="booking-last-name"
                    placeholder="Last name"
                    value={newPatient.lastName}
                    onChange={(e) => {
                      const lastName = e.target.value;
                      setNewPatient((prev) => ({
                        ...prev,
                        lastName,
                        full_name: composePatientFullName({
                          firstName: prev.firstName,
                          middleName: prev.middleName,
                          lastName,
                        }),
                      }));
                    }}
                    autoComplete="family-name"
                    className="h-8 text-sm"
                  />
                </div>
                
                <div>
                  <Label className="text-xs">Mobile *</Label>
                  <PhoneInput
                    value={newPatient.phone}
                    onChange={(value) => setNewPatient({ ...newPatient, phone: value })}
                    className="h-8 text-sm"
                  />
                </div>
                
                <div>
                  <Label className="text-xs">Email</Label>
                  <Input 
                    type="email"
                    placeholder="email@example.com"
                    value={newPatient.email}
                    onChange={(e) => setNewPatient({ ...newPatient, email: e.target.value })}
                    className="h-8 text-sm"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-2">
                  {!dobUnknown ? (
                    <div>
                      <Label className="text-xs">Date of Birth {requirePatientDob ? '*' : '(Optional)'}</Label>
                      <DobInput
                        value={newPatient.birthDate}
                        onChange={(iso) => setNewPatient({ ...newPatient, birthDate: iso, age: '' })}
                      />
                    </div>
                  ) : (
                    <div>
                      <Label className="text-xs">Age {requirePatientDob ? '*' : '(Optional)'}</Label>
                      <Input
                        type="number"
                        min={0}
                        max={120}
                        placeholder="e.g. 32"
                        value={newPatient.age}
                        onChange={(e) => setNewPatient({ ...newPatient, age: e.target.value, birthDate: '' })}
                        className="h-8 text-sm"
                      />
                    </div>
                  )}
                  <div>
                    <Label className="text-xs">Gender</Label>
                    <Select value={newPatient.gender} onValueChange={(v) => setNewPatient({ ...newPatient, gender: v })}>
                      <SelectTrigger className="h-8 text-sm">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs">Language</Label>
                    <Select
                      value={newPatient.languageCode}
                      onValueChange={(v) => setNewPatient({ ...newPatient, languageCode: v })}
                    >
                      <SelectTrigger className="h-8 text-sm">
                        <SelectValue placeholder="M / H / E" />
                      </SelectTrigger>
                      <SelectContent>
                        {PATIENT_LANGUAGES.map((l) => (
                          <SelectItem key={l.code} value={l.code}>{`${l.code} – ${l.label}`}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs">Patient ID</Label>
                    <Input
                      className="h-8 text-sm"
                      placeholder="Auto if blank"
                      maxLength={40}
                      value={newPatient.patientCode}
                      onChange={(e) => setNewPatient({ ...newPatient, patientCode: e.target.value })}
                    />
                  </div>
                </div>
                {referralClinicId && (
                  <ReferralFields clinicId={referralClinicId} value={newReferral} onChange={setNewReferral} />
                )}

                <button
                  type="button"
                  className="text-[10px] text-muted-foreground hover:text-foreground underline"
                  onClick={() => {
                    setDobUnknown((v) => !v);
                    setNewPatient((d) => ({ ...d, birthDate: '', age: '' }));
                  }}
                >
                  {dobUnknown ? 'Use date of birth instead' : "Don't know DOB? Enter age"}
                </button>
                
                <Button 
                  className="w-full h-8 text-xs"
                  onClick={handleRegisterPatient}
                  disabled={registering}
                >
                  {registering ? 'Registering...' : 'Register & Select'}
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {/* Search Input */}
                <div className="relative">
                  <Search className="absolute left-2.5 top-2 text-muted-foreground" size={14} />
                  <Input 
                    placeholder="Search name or phone..." 
                    className="pl-8 h-8 text-sm"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searching && (
                    <div className="absolute right-2.5 top-2">
                      <div className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    </div>
                  )}
                </div>
                
                {/* Search Results */}
                {searchResults.length > 0 && (
                  <div className="max-h-32 overflow-y-auto space-y-0.5 border rounded-lg p-1.5">
                    {searchResults.map(patient => (
                      <div
                        key={patient.id}
                        onClick={() => {
                          setSelectedPatient(patient);
                          setSearchQuery('');
                          setSearchResults([]);
                        }}
                        className="p-1.5 rounded hover:bg-muted cursor-pointer"
                      >
                        <div className="font-medium text-xs flex justify-between gap-2"><span>{patient.full_name}</span>{(patient as any)._clinicCode && <span className="font-mono text-primary">{(patient as any)._clinicCode}</span>}</div>
                        <div className="text-xs text-muted-foreground">{formatPhoneDisplay(patient.phone)}</div>
                      </div>
                    ))}
                  </div>
                )}
                
                {searchQuery.length >= 2 && !searching && searchResults.length === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-1">No patients found</p>
                )}
                
                {/* Register New Button */}
                <Button 
                  variant="outline" 
                  size="sm"
                  className="w-full gap-1.5 h-8 text-xs"
                  onClick={() => setShowRegisterForm(true)}
                >
                  <UserPlus size={14} />
                  Register New Patient
                </Button>
              </div>
            )}

            {/* Collapsible Notes - in left column when patient selected */}
            {selectedPatient && showNotes && (
              <div className="space-y-1">
                <Label className="text-xs">Notes</Label>
                <Textarea 
                  placeholder="Special instructions..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  className="resize-none text-sm"
                />
              </div>
            )}
          </div>
          
          {/* Right Column - Appointment Info (62%) */}
          <div className="w-full lg:w-[62%] min-w-0 flex-1 space-y-3">
            <div className={cn('space-y-3', !fullView && 'hidden')}>
              <BookingComplaintField clinicId={clinicId || referralClinicId} value={bookingComplaint} onChange={setBookingComplaint} />
              <BookingReminderField clinicId={clinicId || referralClinicId} value={bookingReminder} onChange={setBookingReminder} />
            </div>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-1.5 h-1.5 rounded-full bg-primary" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Appointment Info</h3>
            </div>

            {/* Active package redeem panel */}
            {selectedPatient?.id && (
              <ActivePackageRedeemSection
                patientId={selectedPatient.id}
                selectedPackageId={redeemPackageId}
                onSelectedPackageChange={setRedeemPackageId}
                clinicId={clinicId}
                doctorId={cleanUuid(selectedProvider)}
                onPackageAttribution={({ doctorId: docId, therapistId: thId }) => {
                  if (docId) setSelectedProvider(docId);
                  if (thId) setSelectedTherapist(thId);
                }}
              />
            )}


            
            {/* Branch Selector - Only show when no specific branch is selected */}
            {showBranchSelector && (
              <div>
                <Label className="text-xs">
                  Branch <span className="text-destructive">*</span>
                </Label>
                <Select value={selectedBranch} onValueChange={setSelectedBranch}>
                  <SelectTrigger className={cn("h-8 text-sm", !selectedBranch && "border-amber-400")}>
                    <MapPin className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" />
                    <SelectValue placeholder="Select Branch" />
                  </SelectTrigger>
                  <SelectContent>
                    {loadingBranches ? (
                      <SelectItem value="loading" disabled>Loading...</SelectItem>
                    ) : branches.length === 0 ? (
                      <SelectItem value="none" disabled>No branches available</SelectItem>
                    ) : (
                      branches.map(branch => (
                        <SelectItem key={branch.id} value={branch.id}>
                          {branch.branch_name}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                {!selectedBranch && (
                  <p className="text-xs text-amber-600 mt-1">Please select a branch for this appointment</p>
                )}
              </div>
            )}
            
            {/* Consulting doctor + performing therapist */}
            <div className={cn('grid gap-3', fullView ? 'grid-cols-2' : 'grid-cols-1')}>
              <div id="booking-consulting-doctor" className={cn(!selectedProvider && selectedProcedure && 'rounded-md ring-2 ring-destructive/60')}>
              <TherapistSelector
                value={selectedProvider}
                onChange={setSelectedProvider}
                branchId={effectiveBranchId}
                clinicId={clinicId}
                kind="doctor"
                autoSelectOnly={mode === 'quick'}
                appointmentDate={selectedDate}
                startTime={startTime}
                duration={duration}
                label="Consulting Doctor"
                required={false}
              />
              {selectedProvider && availability.dayOff && (
                <p className="mt-1 text-[11px] font-medium text-destructive flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {availability.reason || 'Doctor is not scheduled on this day'}
                </p>
              )}
              </div>
              {fullView && <TherapistSelector
                value={selectedTherapist}
                onChange={setSelectedTherapist}
                branchId={effectiveBranchId}
                clinicId={clinicId}
                kind="therapist"
                label="Performed By (Therapist)"
                required={false}
                placeholder="Optional"
              />}
            </div>
            
            {/* Service Selection */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Service</Label>
                  {selectedProcedure && (
                    <button
                      type="button"
                      className="text-[11px] text-muted-foreground hover:text-destructive inline-flex items-center gap-0.5"
                      onClick={() => { setSelectedProcedure(''); setProcedurePrice(0); }}
                      aria-label="Remove selected service"
                    >
                      <X size={11} /> Remove
                    </button>
                  )}
                </div>
                <Select value={selectedProcedure} onValueChange={(v) => { setServiceSearch(''); handleProcedureChange(v); }}>
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue placeholder={redeemPackageId ? 'Select package procedure' : 'Select Service'} />
                  </SelectTrigger>
                  <SelectContent>
                    <div className="sticky top-0 z-10 bg-popover p-1.5 border-b">
                      <div className="relative">
                        <Search className="absolute left-2 top-2 text-muted-foreground" size={13} />
                        <Input
                          autoFocus
                          placeholder="Search services..."
                          value={serviceSearch}
                          onChange={(e) => setServiceSearch(e.target.value)}
                          onKeyDown={(e) => e.stopPropagation()}
                          className="h-7 pl-7 text-xs"
                        />
                      </div>
                    </div>
                    {!redeemPackageId && 'general consultation'.includes(serviceSearch.trim().toLowerCase()) && (
                      <SelectItem value="consultation">General Consultation{(() => { const r = resolveFee(selectedProvider, effectiveBranchId || null); const v = r.consultation_fee ?? defaultConsultationPrice; return v ? ` — ₹${Number(v).toLocaleString('en-IN')}` : ''; })()}</SelectItem>
                    )}
                    {!redeemPackageId && 'follow-up consultation'.includes(serviceSearch.trim().toLowerCase()) && (
                      <SelectItem value="follow_up">Follow-up Consultation{(() => { const r = resolveFee(selectedProvider, effectiveBranchId || null); const v = r.follow_up_fee ?? r.consultation_fee ?? defaultConsultationPrice; return v ? ` — ₹${Number(v).toLocaleString('en-IN')}` : ''; })()}</SelectItem>
                    )}
                    {visibleProcedures.length === 0 && redeemPackageId && (
                      <div className="px-2 py-1.5 text-xs text-muted-foreground">
                        {packageLoading ? 'Loading package services…' : packageError ? 'Could not load package services. Reopen booking to retry.' : 'No unused procedures in this package'}
                      </div>
                    )}
                    {visibleProcedures
                      .filter(p => !serviceSearch.trim() || p.id === selectedProcedure || (p.procedure_name || '').toLowerCase().includes(serviceSearch.trim().toLowerCase()))
                      .map(p => (
                      <SelectItem key={p.id} value={p.id}>
                        <span className="flex w-full items-center justify-between gap-3">
                          <span>{p.procedure_name}</span>
                          <span className="text-xs text-muted-foreground">
                            {redeemPackageId ? 'Covered' : p.base_price > 0 ? `₹${p.base_price.toLocaleString('en-IN')}` : '—'}
                          </span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Price</Label>
                <div className={cn(
                  "h-8 px-3 flex items-center text-sm rounded-md border",
                  redeemPackageId ? "bg-scoring-excellent/10 border-scoring-excellent/30 text-scoring-excellent font-medium" : "bg-muted/50"
                )}>
                  {redeemPackageId
                    ? 'Package covered'
                    : (procedurePrice > 0 ? `₹ ${procedurePrice.toFixed(2)}` : '--')}
                </div>
              </div>
            </div>
            

            
            {/* Time Selection - Compact Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              <div>
                <Label className="text-xs">Start time <span className="text-destructive">*</span></Label>
                <Popover open={timeDropdownOpen} onOpenChange={setTimeDropdownOpen}>
                  <PopoverAnchor asChild>
                    <div className="relative flex items-center">
                      <Input
                        value={timeInputText}
                        placeholder={businessHours.isLoading ? 'Loading clinic hours…' : businessHours.isError ? 'Clinic hours unavailable' : timeSlotOptions.length === 0 ? 'No slots' : 'Select or type time'}
                        onFocus={() => setTimeDropdownOpen(true)}
                        onClick={() => setTimeDropdownOpen(true)}
                        onChange={(e) => setTimeInputText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitManualTime(timeInputText);
                            setTimeDropdownOpen(false);
                          }
                        }}
                        onBlur={() => commitManualTime(timeInputText)}
                        className={`h-8 pr-7 text-sm ${startTime ? '' : 'border-destructive/60'}`}
                      />
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label="Toggle time slots"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setTimeDropdownOpen((o) => !o);
                        }}
                        className="absolute right-2 text-muted-foreground hover:text-foreground"
                      >
                        <ChevronDown className="h-4 w-4 opacity-50" />
                      </button>
                    </div>
                  </PopoverAnchor>
                  <PopoverContent
                    align="start"
                    container={formContainer}
                    onOpenAutoFocus={(e) => e.preventDefault()}
                    onTouchMove={(e) => e.stopPropagation()}
                    onWheel={(e) => e.stopPropagation()}
                    style={{ WebkitOverflowScrolling: 'touch' }}
                    className="w-[240px] p-1 max-h-64 overflow-y-auto touch-pan-y overscroll-contain z-[10000]"
                  >
                    {timeSlotOptions.length === 0 && (
                      <div className="px-2 py-2 text-xs text-muted-foreground">
                        {businessHours.isClosed
                          ? `Clinic is marked closed on ${format(selectedDate ?? new Date(), 'EEEE')}. Update Settings → Hours & Booking to open this day.`
                          : !selectedProvider
                            ? 'No upcoming time slots available for today.'
                            : availability.dayOff
                              ? (availability.reason || 'Doctor is not scheduled on this day.')
                              : !hasAvailability
                                ? 'No working hours saved for this doctor on this day. Add them in Settings → Doctor Schedules.'
                                : 'No start times available inside clinic hours for this date and duration.'}
                      </div>
                    )}
                    {timeSlotOptions.map(time => {
                      const past = isPastSlot(time);
                      const offHours = isOutsideBusinessHours(time, duration);
                      const timeMins = minutesOf(time);
                      const inDoctorWindow = hasAvailability && availability.window && timeMins !== null &&
                        timeMins >= (availability.window.start.getHours() * 60 + availability.window.start.getMinutes()) &&
                        timeMins + duration <= (availability.window.end.getHours() * 60 + availability.window.end.getMinutes());
                      const state = past
                        ? 'past'
                        : offHours
                          ? 'outside'
                          : hasAvailability
                            ? (slotStatusMap.get(time) ?? (inDoctorWindow ? 'available' : 'outside'))
                            : 'available';
                      const disabled = isInternalBookingSlotDisabled({
                        past, outsideBusinessHours: offHours, status: state,
                      });

                      const label =
                        state === 'past' ? ' • past'
                        : state === 'booked' ? ' • booked'
                        : state === 'outside' ? ' • off-hours'
                        : '';

                      return (
                        <button
                          key={time}
                          type="button"
                          disabled={disabled}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setStartTime(time);
                            setTimeDropdownOpen(false);
                          }}
                          className={cn(
                            'w-full text-left px-2 py-1.5 text-sm rounded-sm flex items-center justify-between',
                            disabled
                              ? 'opacity-50 cursor-not-allowed text-muted-foreground'
                              : 'hover:bg-accent hover:text-accent-foreground cursor-pointer',
                            startTime === time && 'bg-accent font-medium',
                          )}
                        >
                          <span>{format(parse(time, 'HH:mm', new Date()), 'h:mm a')}{label}</span>
                        </button>
                      );
                    })}
                  </PopoverContent>
                </Popover>
                {timeSlotOptions.length > 0 && !startTime && (
                  <p className="mt-1 text-[10px] leading-tight text-muted-foreground">
                    Pick a time slot to continue
                  </p>
                )}
                {timeSlotOptions.length === 0 && (
                  <p className="mt-1 text-[10px] leading-tight text-destructive">
                    {businessHours.isClosed
                      ? 'Clinic closed this day — update clinic hours in Settings'
                      : !selectedProvider
                        ? 'Select a doctor to load time slots'
                        : availability.dayOff
                          ? (availability.reason || 'Doctor is not scheduled on this day')
                          : !hasAvailability
                            ? 'No working hours saved for this doctor on this day'
                            : 'No slots in clinic hours'}
                  </p>
                )}

              </div>
              
              <div>
                <Label className="text-xs">Duration</Label>
                <Select value={duration.toString()} onValueChange={(v) => setDuration(parseInt(v))}>
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue placeholder="Duration" />
                  </SelectTrigger>
                  <SelectContent>
                    {DURATION_OPTIONS.map(opt => (
                      <SelectItem key={opt.value} value={opt.value.toString()}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label className="text-xs">End</Label>
                <div className="h-8 px-3 flex items-center text-sm bg-muted/50 rounded-md border text-muted-foreground">
                  {endTime ? format(parse(endTime, 'HH:mm', new Date()), 'h:mm a') : '--:--'}
                </div>
              </div>
            </div>
            
            {/* Room */}
            <div className={cn(!fullView && 'hidden')}>
              <div className="flex items-center justify-between mb-0.5">
                <Label className="text-xs">Room <span className="text-muted-foreground">(Optional)</span></Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-5 text-[10px] px-1.5 text-primary"
                  onClick={async () => {
                    if (!effectiveBranchId || !clinicId) return;
                    const start = parse(startTime, 'HH:mm', selectedDate);
                    if (!Number.isFinite(start.getTime())) return;
                    const drafts = [{ appointment_date: start.toISOString(), duration_minutes: duration, resource_id: null as string | null }];
                    const result = await resolveMissingRooms(drafts, effectiveBranchId, clinicId, mode === 'quick');
                    if (result.ok && drafts[0].resource_id) {
                      handleRoomChange(drafts[0].resource_id, true);
                      toast({ title: `Auto-assigned: ${result.picked.join(', ')}` });
                    } else {
                      toast({ title: 'No rooms available', variant: 'destructive' });
                    }
                  }}
                  disabled={!effectiveBranchId}
                >
                  Auto-assign
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-6 px-2 text-[11px] text-amber-700 dark:text-amber-400 hover:text-amber-800 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                  onClick={() => {
                    handleRoomChange('none', false);
                    setSelectedTherapist('none');
                    toast({ title: '⚡ Fast-Track Enabled', description: 'Room & therapist set to assign at execution.' });
                  }}
                  title="Skip room & therapist selection during peak rush"
                >
                  ⚡ Fast-Track
                </Button>
              </div>
              <RoomSelector
                hideLabel
                value={selectedRoom}
                onChange={handleRoomChange}
                branchId={effectiveBranchId}
                clinicId={clinicId || providerClinicId || undefined}
                procedureId={selectedProcedure}
                onSuggested={(id) => handleRoomChange(id, true)}
                allowSuggestion={!selectedRoom || roomAutoRef.current}
                autoSelectOnly={mode === 'quick'}
                appointmentDate={selectedDate}
                startTime={startTime}
                duration={duration}
              />
            </div>
            
            {/* Add Service Button — in normal flow below the room selector */}
            <div className={cn('pt-2 pb-1', !fullView && 'hidden')}>
              {selectedProcedure && (
                <p className="mb-1 text-[10px] text-muted-foreground">
                  <span className="font-medium text-foreground">Not added yet</span> — press “Add Service” to put this service in the booking.
                </p>
              )}
              <Button
                variant={selectedProcedure ? 'default' : 'outline'}
                className={`w-full gap-1.5 h-9 text-xs ${selectedProcedure ? '' : 'border-dashed'}`}
                onClick={handleAddService}
              >
                <Plus size={14} />
                Add Service
              </Button>
              {selectedProcedure && !selectedProvider && (
                <p className="mt-1 text-[11px] text-destructive">Choose a consulting doctor to add this service.</p>
              )}
            </div>

            
            {/* Services Table - Inline */}
            {services.length > 0 && (
              <div className="space-y-2 w-full min-w-0">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Services ({services.length})
                  </p>
                  <p className="text-xs font-medium">
                    Total: ₹{totalPrice.toFixed(2)}
                  </p>
                </div>
                <div className="border rounded-lg overflow-hidden w-full">
                  <Table className="w-full table-fixed">
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead className="text-xs h-7 py-1 w-[26%] px-2">Service</TableHead>
                        <TableHead className="text-xs h-7 py-1 w-[20%] px-1">Provider</TableHead>
                        <TableHead className="text-xs h-7 py-1 w-[14%] px-1">Time</TableHead>
                        <TableHead className="text-xs h-7 py-1 w-[23%] px-1">Room</TableHead>
                        <TableHead className="text-xs h-7 py-1 w-[11%] px-1 text-right">Price</TableHead>
                        <TableHead className="text-xs h-7 py-1 w-[6%] px-1 text-center"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {services.map(service => (
                        <TableRow key={service.id}>
                          <TableCell className="text-xs py-1 px-2 truncate" title={service.procedureName}>
                            <span className="inline-flex items-center gap-1 max-w-full truncate">
                              <span className="truncate font-medium">{service.procedureName}</span>
                              {service.packageCovered && (
                                <Badge variant="outline" className="h-4 px-1 text-[10px] gap-0.5 border-scoring-excellent/40 text-scoring-excellent shrink-0">
                                  <Package className="h-2.5 w-2.5" /> Package
                                </Badge>
                              )}
                            </span>
                          </TableCell>
                          <TableCell className="text-xs py-1 px-1 truncate" title={service.providerName}>
                            <span className="truncate block">{service.providerName}</span>
                          </TableCell>
                          <TableCell className="text-xs py-1 px-1 whitespace-nowrap">
                            {format(parse(service.startTime, 'HH:mm', new Date()), 'h:mm a')}
                          </TableCell>
                          <TableCell className="text-xs py-1 px-1">
                            <RoomSelector
                              hideLabel
                              value={service.roomId}
                              label={service.procedureName}
                              branchId={effectiveBranchId}
                              clinicId={clinicId || providerClinicId || undefined}
                              procedureId={service.procedureId}
                              triggerClassName="h-7 text-xs px-2 py-0 w-full min-w-0"
                              onChange={(roomId) => setServices(previous => previous.map(item => item.id === service.id ? { ...item, roomId, roomName: roomNames[roomId] || '' } : item))}
                            />
                          </TableCell>
                          <TableCell className="text-xs py-1 px-1 text-right whitespace-nowrap font-medium">
                            {service.packageCovered ? <span className="text-scoring-excellent">Covered</span> : `₹${service.price.toFixed(0)}`}
                          </TableCell>

                          <TableCell className="py-1 px-1 text-center">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive shrink-0"
                              onClick={() => handleRemoveService(service.id)}
                              title="Remove service"
                            >
                              <Trash2 size={13} />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </div>
        </div>
      </ScrollArea>
      
      {/* Footer Actions - 3 buttons */}
      {mode === 'quick' && (
        <Button type="button" variant="ghost" className="h-10 shrink-0" onClick={() => setShowAdvanced(value => !value)}>
          {showAdvanced ? 'Quick Book' : 'More options'}
        </Button>
      )}
      <div className="border-t p-3 flex flex-wrap gap-2 bg-background">
        <Button variant="outline" onClick={onCancel} className="h-9 text-sm px-4">
          Cancel
        </Button>
        <Button
          type="button"
          variant={addLabTests ? 'default' : 'outline'}
          onClick={() => setAddLabTests(v => !v)}
          className={cn('h-9 text-sm px-3 gap-1.5', !fullView && 'hidden')}
          title="After booking, order lab tests for this appointment"
        >
          <FlaskConical size={14} />
          {addLabTests ? 'Lab tests ✓' : '+ Lab tests'}
        </Button>
        <Button 
          variant="outline" 
          onClick={handleTakePayment}
          className={cn('h-9 text-sm px-4 gap-1.5', !fullView && 'hidden')}
          disabled={fullyPackageCovered || !selectedPatient}
          title={fullyPackageCovered ? 'Covered by package — no payment needed' : undefined}
        >
          <CreditCard size={14} />
          {fullyPackageCovered ? 'Package covered' : 'Take Payment'}
        </Button>
        <Button 
          onClick={handleSubmit} 
          disabled={loading || !selectedPatient}
          className="flex-1 h-9 text-sm"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
              Booking...
            </>
          ) : (
            <>
              <CalendarDays className="h-4 w-4 mr-1.5" />
              Book {services.length > 0 ? `${services.length} Service${services.length > 1 ? 's' : ''}` : 'Appointment'}
            </>
          )}
        </Button>
      </div>

      {/* Edit Patient Dialog */}
      {selectedPatient && (
        <EditPatientDialog
          patientId={selectedPatient.id}
          clinicId={clinicId || referralClinicId}
          initialData={{
            full_name: selectedPatient.full_name || '',
            email: selectedPatient.email || null,
            phone: selectedPatient.phone || null,
            birth_date: selectedPatient.birth_date || null,
            gender: selectedPatient.gender || null,
            medical_conditions: selectedPatient.medical_conditions || null,
            allergies: selectedPatient.allergies || null,
          }}
          open={showEditPatientDialog}
          onOpenChange={setShowEditPatientDialog}
          onPatientUpdated={handlePatientUpdated}
        />
      )}

      <DuplicatePatientDialog
        open={showDuplicateDialog}
        onOpenChange={setShowDuplicateDialog}
        matches={duplicateMatches}
        newPatientName={newPatient.full_name}
        newPatientBirthDate={newPatient.birthDate || null}
        newPatientAge={newPatient.age ? parseInt(newPatient.age, 10) : null}
        onLinkExisting={handleLinkExistingDuplicate}
        onCreateFamilyMember={handleCreateFamilyMember}
        loading={registering}
      />

      <AlertDialog open={!!clashInfo} onOpenChange={(o) => { if (!o) resolveClash('cancel'); }}>
        <AlertDialogContent elevated>
          <AlertDialogHeader>
            <AlertDialogTitle>This time is already booked</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-sm">
                <p>
                  {clashInfo && format(clashInfo.requested, 'EEE d MMM, h:mm a')} overlaps:
                </p>
                <ul className="list-disc pl-5 space-y-1 text-foreground">
                  {clashInfo?.clashes.map((c) => <li key={c}>{c}</li>)}
                </ul>
                {clashInfo?.next ? (
                  <div className="rounded-md border border-primary/30 bg-accent p-3">
                    <div className="text-xs text-muted-foreground">Next free time</div>
                    <div className="text-lg font-semibold text-accent-foreground">{format(clashInfo.next, 'h:mm a')}</div>
                  </div>
                ) : (
                  <p className="text-destructive">No free time left on this day.</p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row sm:flex-wrap gap-2 sm:gap-2 [&>*]:w-full sm:[&>*]:w-auto [&>*]:whitespace-normal [&>*]:h-auto [&>*]:min-h-10 [&>*]:m-0">
            <AlertDialogCancel onClick={() => resolveClash('cancel')}>Pick another time</AlertDialogCancel>
            <Button variant="outline" onClick={() => resolveClash('double')}>Double-book anyway</Button>
            {clashInfo?.next && (
              <AlertDialogAction onClick={() => resolveClash('move')}>
                Book at {format(clashInfo.next, 'h:mm a')}
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {labForAppointment && selectedPatient && (
        <LabTestBookingDialog
          open
          onOpenChange={(o) => { if (!o) { setLabForAppointment(null); setAddLabTests(false); onSuccess?.(); } }}
          patientId={selectedPatient.id}
          patientName={(selectedPatient as any).full_name}
          doctorId={labForAppointment.doctorId}
          clinicId={clinicId}
          branchId={labForAppointment.branchId}
          appointmentId={labForAppointment.id}
        />
      )}
      {posAppointment && (
        <POSModal
          appointment={posAppointment}
          onClose={() => { setPosAppointment(null); onSuccess?.(); }}
          onComplete={() => { setPosAppointment(null); onSuccess?.(); }}
        />
      )}
    </div>
  );
};
