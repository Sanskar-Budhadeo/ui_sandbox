import { isBlockedInternalBookingTime } from '@/lib/appointments/internalBookingTime';
import { BOOKING_SUCCESS_DURATION_MS } from '@/lib/booking/notificationTiming';
import { sendBookingConfirmation } from '@/lib/booking/sendBookingConfirmation';
import { validatePhone } from '@/lib/phone';
import { BookingComplaintField } from './BookingComplaintField';
import { BookingReminderField } from './BookingReminderField';
import { emptyBookingReminder, createBookingReminder } from '@/lib/staffReminders';
import { getExclusiveBranches } from '@/lib/branchServiceFilter';
import { toast as sonnerToast } from 'sonner';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { usePatientDobRequirement } from '@/hooks/usePatientDobRequirement';
import { format } from 'date-fns';
import { Loader2, CalendarDays } from 'lucide-react';
import { checkBookingLimit } from '@/clinic-admin/hooks/useBranchLimits';
import { getBookingErrorMessage } from '@/lib/appointments/bookingErrors';

import { PatientSearchSection } from './PatientSearchSection';
import { ActivePackageRedeemSection } from './ActivePackageRedeemSection';
import { NewPatientSection } from './NewPatientSection';
import { TherapistSelector } from './TherapistSelector';
import { StaffPicker } from '@/components/staff/StaffPicker';
import { Label } from '@/components/ui/label';
import { RoomSelector } from './RoomSelector';
import { DateTimeSelector } from './DateTimeSelector';
import { DurationSelector } from './DurationSelector';
import { NotesSection } from './NotesSection';
import { BookingSummary } from './BookingSummary';
import { PreviousVisitSection } from './PreviousVisitSection';
import { type AppointmentCategory } from './CategorySelector';
import { VisitTypeSelector, type VisitType } from './VisitTypeSelector';
import { ServiceSelector, type ServiceOption } from './ServiceSelector';
import {
  Patient,
  Therapist,
  Room,
  NewPatientData,
  AppointmentType,
  appointmentSchema,
} from './appointmentSchema';

export type AppointmentFormMode = 
  | 'internal'      // Full form for internal staff/doctors
  | 'public'        // Public booking (new patient fields)
  | 'consumer'      // Consumer app (clinic/doctor selection)
  | 'quick';        // Quick booking with minimal fields

const isUuid = (val: unknown): boolean =>
  typeof val === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

const cleanUuid = (val: unknown): string | null =>
  isUuid(val) && val !== 'none' ? (val as string) : null;

export interface UnifiedAppointmentFormProps {
  // Mode determines which sections to show
  mode?: AppointmentFormMode;
  
  // Pre-fill options
  preselectedPatient?: Patient | null;
  preselectedDoctor?: string;
  preselectedDate?: Date;
  preselectedTime?: string;
  preselectedRoom?: string;
  preselectedBranch?: string;
  preselectedClinic?: string;
  
  // Configuration
  showTherapistSelector?: boolean;
  showRoomSelector?: boolean;
  showProcedureSelector?: boolean;
  showDurationSelector?: boolean;
  showNotesSection?: boolean;
  showSummary?: boolean;
  showCalendar?: boolean;
  showTimeSlots?: boolean;
  showPreviousVisitSection?: boolean;
  
  // Callbacks
  onSubmit?: (data: any) => void;
  onCancel?: () => void;
  onSuccess?: () => void;
  
  // UI
  submitLabel?: string;
  className?: string;
  scrollable?: boolean;

  // Restrict service dropdown to a specific set of procedure IDs (e.g. package redemption)
  allowedProcedureIds?: string[];
}


export const UnifiedAppointmentForm: React.FC<UnifiedAppointmentFormProps> = ({
  mode = 'internal',
  preselectedPatient = null,
  preselectedDoctor,
  preselectedDate,
  preselectedTime = '',
  preselectedRoom,
  preselectedBranch: preselectedBranchProp,
  preselectedClinic,
  showTherapistSelector = true,
  showRoomSelector = true,
  showProcedureSelector = true,
  showDurationSelector = true,
  showNotesSection = true,
  showSummary = true,
  showCalendar = true,
  showTimeSlots = true,
  showPreviousVisitSection = true,
  onSubmit,
  onCancel,
  onSuccess,
  submitLabel = 'Book Appointment',
  className = '',
  scrollable = false,
  allowedProcedureIds,
}) => {

  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  
  // Form state
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(preselectedPatient);
  const [newPatientData, setNewPatientData] = useState<NewPatientData>({
    full_name: '',
    phone: '',
    email: '',
    birth_date: '',
    age: null,
    gender: '',
  } as NewPatientData);
  const [selectedTherapist, setSelectedTherapist] = useState<string>(preselectedDoctor || '');
  const [selectedRoom, setSelectedRoom] = useState<string>(preselectedRoom || '');
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(preselectedDate || new Date());
  const [selectedTime, setSelectedTime] = useState<string>(preselectedTime);
  const [appointmentType, setAppointmentType] = useState<AppointmentType>('consultation');
  const [category, setCategory] = useState<AppointmentCategory>('clinical');
  const [visitType, setVisitType] = useState<VisitType>('baseline');
  const visitTypeTouchedRef = useRef(false);
  const handleVisitTypeChange = (v: VisitType) => { visitTypeTouchedRef.current = true; setVisitType(v); };
  const [duration, setDuration] = useState<number>(30);
  const [selectedProcedure, setSelectedProcedure] = useState<string>('');
  const [selectedServiceId, setSelectedServiceId] = useState<string>('consultation');
  const [selectedService, setSelectedService] = useState<ServiceOption | null>(null);
  // Auto-switch: a service offered at only one branch pins the booking to that branch.
  const [autoBranch, setAutoBranch] = useState<string | null>(null);
  const preselectedBranch = autoBranch ?? preselectedBranchProp;
  useEffect(() => {
    const pid = (selectedService as any)?.procedure_id;
    if (!pid) { setAutoBranch(null); return; }
    let off = false;
    getExclusiveBranches(pid).then(async (ids) => {
      if (off) return;
      const current = preselectedBranchProp && preselectedBranchProp !== 'all' ? preselectedBranchProp : null;
      if (ids.length === 1 && current !== ids[0]) {
        setAutoBranch(ids[0]);
        const { data } = await supabase.from('clinic_branches').select('branch_name').eq('id', ids[0]).maybeSingle();
        sonnerToast.info(`This service is only offered at ${data?.branch_name || 'one branch'} — booking switched to that branch.`);
      } else setAutoBranch(null);
    });
    return () => { off = true; };
  }, [(selectedService as any)?.procedure_id, preselectedBranchProp]);
  const [notes, setNotes] = useState<string>('');
  const [bookingComplaint, setBookingComplaint] = useState('');
  const [bookingReminder, setBookingReminder] = useState(emptyBookingReminder);
  const [hasPriorVisit, setHasPriorVisit] = useState<'yes' | 'no' | null>(null);
  const [priorPrescriptionFiles, setPriorPrescriptionFiles] = useState<File[]>([]);
  const [priorPrescriptionsNotAvailable, setPriorPrescriptionsNotAvailable] = useState(false);
  const [redeemPackageId, setRedeemPackageId] = useState<string | null>(null);
  const [therapistData, setTherapistData] = useState<Therapist | null>(null);
  const [roomData, setRoomData] = useState<Room | null>(null);
  // Dedicated therapist (performer) — separate from the consulting doctor (selectedTherapist)
  const [performingTherapistId, setPerformingTherapistId] = useState<string | null>(null);

  // Fetch procedure IDs included in the redeemed package (filters service dropdown)
  const { data: packageProcedureIds = [] } = useQuery({
    queryKey: ['package-procedure-ids', redeemPackageId],
    enabled: !!redeemPackageId,
    queryFn: async () => {
      const { data: pp } = await supabase
        .from('patient_packages')
        .select('package_id, invoice_id')
        .eq('id', redeemPackageId!)
        .maybeSingle();
      const pkgId = (pp as any)?.package_id || redeemPackageId!;
      const ids = new Set<string>();

      const { data: pkg } = await supabase
        .from('treatment_packages')
        .select('included_procedures, service_groups')
        .eq('id', pkgId)
        .maybeSingle();

      const included = (pkg as any)?.included_procedures;
      if (Array.isArray(included)) {
        included.forEach((it: any) => {
          const pid = it?.procedure_id || it?.id;
          if (pid) ids.add(pid);
        });
      }
      if (ids.size === 0 && Array.isArray((pkg as any)?.service_groups)) {
        (pkg as any).service_groups.forEach((grp: any) => {
          const procs = Array.isArray(grp.procedures) ? grp.procedures : (Array.isArray(grp.services) ? grp.services : []);
          procs.forEach((p: any) => {
            const pid = p?.procedure_id || p?.id;
            if (pid) ids.add(pid);
          });
        });
      }
      if (ids.size === 0 && (pp as any)?.invoice_id) {
        const { data: invItems } = await supabase
          .from('invoice_items')
          .select('ref_id')
          .eq('invoice_id', (pp as any).invoice_id);
        (invItems || []).forEach((it: any) => {
          if (it.ref_id) ids.add(it.ref_id);
        });
      }
      if (ids.size === 0) {
        const { data } = await supabase
          .from('treatment_package_items')
          .select('procedure_id')
          .eq('package_id', pkgId);
        (data || []).forEach((r: any) => { if (r.procedure_id) ids.add(r.procedure_id); });
      }
      return Array.from(ids);
    },
  });

  // Effective allowed procedure IDs: parent prop wins, else package-derived
  const effectiveAllowedProcedureIds = useMemo(() => {
    if (allowedProcedureIds && allowedProcedureIds.length > 0) return allowedProcedureIds;
    if (redeemPackageId && packageProcedureIds.length > 0) return packageProcedureIds;
    return undefined;
  }, [allowedProcedureIds, redeemPackageId, packageProcedureIds]);
  const [resolvedClinicId, setResolvedClinicId] = useState<string | undefined>(preselectedClinic);
  const { requirePatientDob, dobPolicyLoading, dobPolicyError } = usePatientDobRequirement(resolvedClinicId);

  useEffect(() => {
    let cancelled = false;
    const resolveClinic = async () => {
      if (preselectedClinic) {
        setResolvedClinicId(preselectedClinic);
        return;
      }
      if (preselectedBranch && preselectedBranch !== 'all') {
        const { data: br } = await supabase
          .from('clinic_branches')
          .select('clinic_id')
          .eq('id', preselectedBranch)
          .maybeSingle();
        if (!cancelled && (br as any)?.clinic_id) {
          setResolvedClinicId((br as any).clinic_id);
          return;
        }
      }
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.id || cancelled) return;

      const { data: staff } = await supabase
        .from('branch_staff')
        .select('clinic_id, branch_id')
        .eq('user_id', user.id)
        .limit(1).maybeSingle();
      if (!cancelled && staff?.clinic_id) {
        setResolvedClinicId(staff.clinic_id);
        return;
      }
      if (!cancelled && staff?.branch_id) {
        const { data: br } = await supabase
          .from('clinic_branches')
          .select('clinic_id')
          .eq('id', staff.branch_id)
          .maybeSingle();
        if (!cancelled && br?.clinic_id) {
          setResolvedClinicId(br.clinic_id);
          return;
        }
      }
      const { data: ca } = await supabase
        .from('clinic_admins')
        .select('clinic_id')
        .eq('user_id', user.id)
        .maybeSingle();
      if (!cancelled && ca?.clinic_id) {
        setResolvedClinicId(ca.clinic_id);
        return;
      }
      const candidate = selectedTherapist || user.id;
      if (candidate) {
        const { data: dp } = await supabase
          .from('doctor_profiles')
          .select('clinic_id')
          .eq('user_id', candidate)
          .maybeSingle();
        if (!cancelled && dp?.clinic_id) {
          setResolvedClinicId(dp.clinic_id);
          return;
        }
      }
    };
    resolveClinic();
    return () => { cancelled = true; };
  }, [preselectedClinic, preselectedBranch, selectedTherapist]);

  // If the current service is no longer allowed (e.g. after toggling redeem on),
  // clear it so the user must pick from the package.
  useEffect(() => {
    if (!effectiveAllowedProcedureIds) return;
    if (selectedService?.kind === 'procedure') {
      const pid = selectedService.procedure_id || selectedService.id;
      if (pid && !effectiveAllowedProcedureIds.includes(pid)) {
        setSelectedService(null);
        setSelectedServiceId('');
        setSelectedProcedure('');
      }
    } else if (selectedService) {
      // Non-procedure services (consultation/follow_up) are not in the package — clear them
      setSelectedService(null);
      setSelectedServiceId('');
    }
  }, [effectiveAllowedProcedureIds, selectedService]);
  
  // Sync preselected values
  useEffect(() => {
    if (preselectedDoctor) setSelectedTherapist(preselectedDoctor);
    if (preselectedRoom) setSelectedRoom(preselectedRoom);
    if (preselectedDate) setSelectedDate(preselectedDate);
    if (preselectedTime) setSelectedTime(preselectedTime);
    if (preselectedPatient) setSelectedPatient(preselectedPatient);
  }, [preselectedDoctor, preselectedRoom, preselectedDate, preselectedTime, preselectedPatient]);
  
  // Fetch therapist data when selected
  useEffect(() => {
    const fetchTherapist = async () => {
      if (!selectedTherapist) {
        setTherapistData(null);
        return;
      }
      const { data } = await supabase
        .from('profiles')
        .select('id, full_name, avatar_url')
        .eq('id', selectedTherapist)
        .single();
      setTherapistData(data as Therapist | null);
    };
    fetchTherapist();
  }, [selectedTherapist]);
  
  // Fetch room data when selected
  useEffect(() => {
    const fetchRoom = async () => {
      if (!selectedRoom || selectedRoom === 'none') {
        setRoomData(null);
        return;
      }
      const { data } = await supabase
        .from('clinic_resources')
        .select('id, resource_name, resource_type')
        .eq('id', selectedRoom)
        .single();
      setRoomData(data as Room | null);
    };
    fetchRoom();
  }, [selectedRoom]);
  
  // Keep appointment_type in sync when Visit Type changes for consultation services
  useEffect(() => {
    if (!selectedService) return;
    if (selectedService.kind === 'consultation') {
      setAppointmentType(visitType === 'follow_up' ? 'follow_up' : 'consultation');
    }
  }, [visitType, selectedService]);

  // Auto-suggest follow-up when the selected patient has prior visits (default stays Baseline)
  const [hasPriorVisits, setHasPriorVisits] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      if (!selectedPatient?.id || !preselectedClinic) { setHasPriorVisits(false); return; }
      const { count } = await supabase
        .from('appointments')
        .select('id', { count: 'exact', head: true })
        .eq('patient_id', selectedPatient.id).eq('clinic_id', preselectedClinic)
        .in('status', ['completed', 'amended', 'pay_pending']);
      if (!cancelled) setHasPriorVisits((count || 0) > 0);
    };
    check();
    return () => { cancelled = true; };
  }, [selectedPatient?.id, preselectedClinic]);

  // A patient with no completed prior visit can only have a baseline visit,
  // and a patient with prior visits defaults to follow-up (still overridable).
  useEffect(() => {
    if (!hasPriorVisits && visitType === 'follow_up') setVisitType('baseline');
    if (hasPriorVisits && !visitTypeTouchedRef.current && visitType === 'baseline') setVisitType('follow_up');
  }, [hasPriorVisits, visitType]);

  // Unified Service handler: drives category, appointment_type, duration, procedure_id
  const handleServiceChange = (svc: ServiceOption) => {
    setSelectedService(svc);
    setSelectedServiceId(svc.id);
    setDuration(svc.duration);

    if (svc.kind === 'procedure') {
      setCategory('procedure');
      setAppointmentType('procedure');
      setSelectedProcedure(svc.procedure_id || svc.id);
    } else {
      setCategory('clinical');
      setAppointmentType(svc.id === 'follow_up' || visitType === 'follow_up' ? 'follow_up' : 'consultation');
      setSelectedProcedure('');
      if (svc.id === 'follow_up' && visitType !== 'follow_up') setVisitType('follow_up');
      if (svc.id === 'consultation' && visitType === 'follow_up') setVisitType('baseline');
    }
  };
  
  // Validate form
  const validateForm = () => {
    const errors: string[] = [];
    
    if (mode === 'public') {
      if (!newPatientData.full_name) errors.push('Patient name is required');
      const phoneCheck = validatePhone(newPatientData.phone);
      if (!phoneCheck.valid) errors.push(phoneCheck.error || 'Invalid patient phone');
      if (!newPatientData.gender) errors.push('Gender is required');
      if (requirePatientDob && !newPatientData.birth_date && (newPatientData.age == null || (newPatientData.age as any) === '')) {
        errors.push('Date of birth or age is required');
      }
    } else if (!selectedPatient) {
      errors.push('Please select a patient');
    }
    
    if (showTherapistSelector && !selectedTherapist) {
      errors.push('Please select a therapist');
    }
    
    if (!selectedDate) {
      errors.push('Please select a date');
    }
    
    if (!selectedTime) {
      errors.push('Please select a time');
    }

    if (!selectedService) {
      errors.push('Please select a service');
    }
    
    return errors;
  };
  
  // Handle form submission
  const handleSubmit = async () => {
    const errors = validateForm();
    if (errors.length > 0) {
      toast({
        title: 'Please complete all required fields',
        description: errors.join(', '),
        variant: 'destructive',
      });
      return;
    }
    
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      // Resolve clinic_id with fallback chain
      let resolvedClinicId: string | null = preselectedClinic || null;
      const branchForClinic = preselectedBranch && preselectedBranch !== 'all' ? preselectedBranch : null;
      if (!resolvedClinicId && branchForClinic) {
        const { data: br } = await supabase.from('clinic_branches').select('clinic_id').eq('id', branchForClinic).maybeSingle();
        if ((br as any)?.clinic_id) resolvedClinicId = (br as any).clinic_id;
      }
      if (!resolvedClinicId && user?.id) {
        const { data: ca } = await supabase.from('clinic_admins').select('clinic_id').eq('user_id', user.id).maybeSingle();
        if (ca?.clinic_id) resolvedClinicId = ca.clinic_id;
      }
      if (!resolvedClinicId) {
        const candidate = selectedTherapist || user?.id;
        if (candidate) {
          const { data: dp } = await supabase.from('doctor_profiles').select('clinic_id').eq('user_id', candidate).maybeSingle();
          if (dp?.clinic_id) resolvedClinicId = dp.clinic_id;
        }
      }
      if (!resolvedClinicId) {
        console.error('[UnifiedAppointmentForm] clinic_id resolution failed', {
          preselectedClinic, preselectedBranch, selectedTherapist, userId: user?.id,
        });
        toast({ title: 'Cannot determine clinic', description: 'Your account is not linked to a clinic. Please contact admin.', variant: 'destructive' });
        setLoading(false);
        return;
      }
      
      // Build appointment datetime
      const [hours, minutes] = selectedTime.split(':');
      const appointmentDateTime = new Date(selectedDate!);
      appointmentDateTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);

      // Prevent booking slots in the past according to clinic time
      if (isBlockedInternalBookingTime(appointmentDateTime, selectedTime)) {
        toast({
          title: 'Invalid time slot',
          description: 'This time slot has already finished. Please select a current or upcoming slot.',
          variant: 'destructive',
        });
        setLoading(false);
        return;
      }
      
      // Prepare appointment data
      const appointmentData = {
        doctor_id: cleanUuid(selectedTherapist) || cleanUuid(preselectedDoctor) || user?.id,
        therapist_id: cleanUuid(performingTherapistId),
        patient_id: selectedPatient?.id || null,
        branch_id: branchForClinic,
        clinic_id: resolvedClinicId,
        resource_id: cleanUuid(selectedRoom),
        appointment_date: appointmentDateTime.toISOString(),
        appointment_type: appointmentType,
        booking_complaint: bookingComplaint.trim() || null,
        appointment_category: category,
        visit_type: visitType,
        scan_intent: category === 'clinical'
          ? (visitType === 'follow_up' ? 'follow_up_scan' : 'baseline_scan')
          : null,
        duration_minutes: duration,
        procedure_id: selectedService?.kind === 'procedure' ? (selectedService.procedure_id || selectedProcedure || null) : null,
        notes: mode === 'public' 
          ? `Online Booking - ${newPatientData.full_name} (${newPatientData.phone})${notes ? ` - ${notes}` : ''}`
          : (notes || null),
        status: 'scheduled',
        payment_status: redeemPackageId ? 'package_covered' : 'pending',
        has_special_notes: !!notes,
        created_by: user?.id,
        has_prior_doctor_visit: hasPriorVisit === 'yes' ? true : hasPriorVisit === 'no' ? false : null,
        prior_prescriptions_status: hasPriorVisit === 'yes' 
          ? (priorPrescriptionsNotAvailable ? 'not_available' : (priorPrescriptionFiles.length > 0 ? 'uploaded' : null))
          : null,
      };

      // Enforce per-branch daily booking limit (Other Settings)
      if (branchForClinic) {
        const limitCheck = await checkBookingLimit(branchForClinic, appointmentDateTime.toISOString());
        if (!limitCheck.allowed) {
          toast({ title: 'Booking limit reached', description: limitCheck.reason, variant: 'destructive' });
          setLoading(false);
          return;
        }
      }

      // Custom submit handler
      if (onSubmit) {
        await onSubmit({
          ...appointmentData,
          newPatient: mode === 'public' ? { ...newPatientData, phone: validatePhone(newPatientData.phone).normalized } : null,
          priorPrescriptionFiles: hasPriorVisit === 'yes' && !priorPrescriptionsNotAvailable ? priorPrescriptionFiles : [],
          redeemPackageId,
        });
      } else {
        // Tenant-isolation guard: ensure patient has active relationship with resolvedClinicId
        if (selectedPatient?.id && resolvedClinicId) {
          const { data: cprRecord } = await supabase
            .from('clinic_patient_relationships')
            .select('id, relationship_status, deleted_at')
            .eq('patient_id', selectedPatient.id)
            .eq('clinic_id', resolvedClinicId)
            .maybeSingle();

          if (!cprRecord) {
            await supabase.from('clinic_patient_relationships').insert({
              clinic_id: resolvedClinicId,
              patient_id: selectedPatient.id,
              relationship_status: 'active',
              consent_given: true,
              branch_id: branchForClinic || null,
            } as any);
          } else if (cprRecord.deleted_at || cprRecord.relationship_status !== 'active') {
            await supabase.from('clinic_patient_relationships').update({
              deleted_at: null,
              relationship_status: 'active',
              branch_id: branchForClinic || null,
            } as any).eq('id', cprRecord.id);
          }
        }

        // Default: insert into appointments table
        let { data: insertedAppt, error } = await supabase.from('appointments').insert(appointmentData).select('id').single();
        if (error && /Room already (booked|reserved)/i.test(error.message || '') &&
            window.confirm('This room is already booked at this time. Book anyway with overlap?')) {
          ({ data: insertedAppt, error } = await supabase.from('appointments').insert({ ...appointmentData, room_overlap_confirmed: true } as any).select('id').single());
        }
        if (error) throw error;
        const isPastAppt = appointmentData?.appointment_date && new Date(appointmentData.appointment_date).getTime() <= Date.now();
        if (insertedAppt?.id && !isPastAppt) {
          setTimeout(() => sendBookingConfirmation([insertedAppt.id]), 3000);
          if (mode !== 'public') {
            createBookingReminder(bookingReminder, {
              clinicId: resolvedClinicId, branchId: branchForClinic, appointmentId: insertedAppt.id,
              appointmentDate: appointmentData.appointment_date, patientId: selectedPatient?.id ?? null,
              patientName: (selectedPatient as any)?.full_name ?? null,
            }).catch((e) => console.warn('Reminder not saved', e));
          }
        }

        // Upload prior prescription files
        if (hasPriorVisit === 'yes' && !priorPrescriptionsNotAvailable && priorPrescriptionFiles.length > 0 && insertedAppt) {
          const patientId = selectedPatient?.id || user?.id;
          for (const file of priorPrescriptionFiles) {
            const fileExt = file.name.split('.').pop()?.toLowerCase() || 'pdf';
            const filePath = `patient-documents/${patientId}/prior-prescriptions/${crypto.randomUUID()}.${fileExt}`;
            
            await supabase.storage.from('scans').upload(filePath, file, {
              cacheControl: '3600',
              contentType: file.type,
            });

            const { data: urlData } = supabase.storage.from('scans').getPublicUrl(filePath);

            await supabase.from('patient_documents').insert({
              patient_id: patientId,
              doctor_id: cleanUuid(selectedTherapist) || cleanUuid(preselectedDoctor) || user?.id,
              clinic_id: resolvedClinicId,
              document_name: file.name,
              document_type: file.type.startsWith('image/') ? 'image' : 'pdf',
              document_category: 'prior_prescription',
              file_url: urlData?.publicUrl || '',
              file_size: file.size,
              mime_type: file.type,
              is_active: true,
            });
          }
        }

        // Send pre-visit questionnaire via WhatsApp
        const patientPhone = selectedPatient?.phone || newPatientData.phone;
        const patientName = selectedPatient?.full_name || newPatientData.full_name;
        if (insertedAppt && patientPhone) {
          try {
            await supabase.functions.invoke('send-questionnaire-whatsapp', {
              body: {
                appointment_id: insertedAppt.id,
                patient_phone: patientPhone,
                clinic_id: resolvedClinicId,
                patient_name: patientName,
              },
            });
          } catch (whatsappErr) {
            console.error('Failed to send questionnaire WhatsApp:', whatsappErr);
            // Non-blocking - appointment was already created
          }
        }


        // Redeem package session if selected
        if (insertedAppt && redeemPackageId) {
          try {
            const { error: rpcErr } = await supabase.rpc('record_package_session', {
              p_patient_package_id: redeemPackageId,
              p_procedure_id: appointmentData.procedure_id || null,
              p_procedure_name: selectedService?.label || null,
              p_performed_by: performingTherapistId || selectedTherapist || user?.id || null,
              p_session_notes: `Redeemed at booking ${insertedAppt.id}`,
              p_appointment_id: insertedAppt.id,
            });
            if (rpcErr) throw rpcErr;
            toast({ title: 'Package session redeemed' });
          } catch (redeemErr: any) {
            toast({
              title: 'Appointment booked, but session could not be redeemed',
              description: redeemErr.message || 'Please redeem manually from the patient profile.',
              variant: 'destructive',
            });
          }
        }
      }
      
      toast({ title: 'Appointment booked successfully', duration: BOOKING_SUCCESS_DURATION_MS });
      onSuccess?.();
      resetForm();
    } catch (error: any) {
      toast({
        title: 'Failed to book appointment',
        description: getBookingErrorMessage(error),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };
  
  const resetForm = () => {
    if (!preselectedPatient) setSelectedPatient(null);
    if (!preselectedDoctor) setSelectedTherapist('');
    if (!preselectedRoom) setSelectedRoom('');
    if (!preselectedDate) setSelectedDate(new Date());
    if (!preselectedTime) setSelectedTime('');
    setNewPatientData({ full_name: '', phone: '', email: '', birth_date: '', age: null, gender: '' } as NewPatientData);
    setAppointmentType('consultation');
    setCategory('clinical');
    setVisitType('baseline');
    setDuration(30);
    setSelectedProcedure('');
    setSelectedServiceId('consultation');
    setSelectedService(null);
    setNotes('');
    setHasPriorVisit(null);
    setPriorPrescriptionFiles([]);
    setPriorPrescriptionsNotAvailable(false);
  };
  
  const canSubmit = () => {
    if (selectedDate && selectedTime) {
      const [hours, minutes] = selectedTime.split(':').map(Number);
      if (!Number.isNaN(hours) && !Number.isNaN(minutes)) {
        const dt = new Date(selectedDate);
        dt.setHours(hours, minutes, 0, 0);
        if (isBlockedInternalBookingTime(dt, selectedTime)) return false;
      }
    }
    if (mode === 'public') {
      const hasDobOrAge = !!newPatientData.birth_date || (newPatientData.age != null && (newPatientData.age as any) !== '');
      return !!(newPatientData.full_name && newPatientData.phone && newPatientData.gender && (!requirePatientDob || hasDobOrAge) && !dobPolicyLoading && !dobPolicyError && selectedTherapist && selectedDate && selectedTime);
    }
    return !!(selectedPatient && (!showTherapistSelector || selectedTherapist) && selectedDate && selectedTime);
  };
  
  // Ultra-compact layout when summary and notes are hidden
  const isCompactMode = !showSummary && !showNotesSection;
  
  const formContent = (
    <div className={isCompactMode ? "p-3 space-y-3" : "p-4 space-y-4"}>
      {/* Patient Section */}
      {mode === 'public' ? (
        <NewPatientSection
          data={newPatientData}
          onChange={setNewPatientData}
          requirePatientDob={requirePatientDob}
        />
      ) : (
        <PatientSearchSection
          selectedPatient={selectedPatient}
          onPatientSelect={setSelectedPatient}
          doctorId={selectedTherapist}
          clinicId={resolvedClinicId || preselectedClinic}
          showAsCard={!isCompactMode}
          readOnly={mode === 'consumer'}
        />
      )}

      {mode !== 'public' && selectedPatient?.id && (
        <ActivePackageRedeemSection
          patientId={selectedPatient.id}
          selectedPackageId={redeemPackageId}
          onSelectedPackageChange={setRedeemPackageId}
          clinicId={resolvedClinicId || preselectedClinic}
          onPackageAttribution={({ doctorId, therapistId }) => {
            if (doctorId) setSelectedTherapist(doctorId);
            if (therapistId) setPerformingTherapistId(therapistId);
          }}
        />
      )}
      
      {/* Provider & Room Section - Flat layout in compact mode */}
      {(showTherapistSelector || showRoomSelector) && (
        isCompactMode ? (
          <div className="space-y-2">
            {showTherapistSelector && (
              <div className="grid grid-cols-2 gap-2">
                <TherapistSelector
                  value={selectedTherapist}
                  onChange={setSelectedTherapist}
                  branchId={preselectedBranch}
                  clinicId={preselectedClinic}
                  label="Doctor"
                />
                {preselectedClinic && (
                  <div className="space-y-1">
                    <Label className="text-xs font-medium text-muted-foreground">Therapist</Label>
                    <StaffPicker
                      clinicId={preselectedClinic}
                      value={performingTherapistId}
                      onChange={setPerformingTherapistId}
                      filter="therapist"
                      placeholder="Select therapist (optional)"
                    />
                  </div>
                )}
              </div>
            )}
            {showRoomSelector && (
              <RoomSelector
                value={selectedRoom}
                onChange={setSelectedRoom}
                branchId={preselectedBranch}
                clinicId={preselectedClinic}
              />
            )}
          </div>
        ) : (
          <div className="rounded-lg border bg-muted/30 p-3 space-y-3">
            <p className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground">Provider & Room</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {showTherapistSelector && (
                <TherapistSelector
                  value={selectedTherapist}
                  onChange={setSelectedTherapist}
                  branchId={preselectedBranch}
                  clinicId={preselectedClinic}
                  label="Doctor"
                />
              )}
              {showTherapistSelector && preselectedClinic && (
                <div className="space-y-1">
                  <Label className="text-xs font-medium text-muted-foreground">Therapist</Label>
                  <StaffPicker
                    clinicId={preselectedClinic}
                    value={performingTherapistId}
                    onChange={setPerformingTherapistId}
                    filter="therapist"
                    placeholder="Select therapist (optional)"
                  />
                </div>
              )}
              {showRoomSelector && (
                <RoomSelector
                  value={selectedRoom}
                  onChange={setSelectedRoom}
                  branchId={preselectedBranch}
                  clinicId={preselectedClinic}
                />
              )}
            </div>
          </div>
        )
      )}
      
      {/* Appointment Details Section */}
      <BookingComplaintField clinicId={resolvedClinicId || preselectedClinic} value={bookingComplaint} onChange={setBookingComplaint} />
      {mode !== 'public' && <BookingReminderField clinicId={resolvedClinicId || preselectedClinic} value={bookingReminder} onChange={setBookingReminder} />}
      {isCompactMode ? (
        <div className="space-y-2">
          <ServiceSelector
            value={selectedServiceId}
            onChange={handleServiceChange}
            doctorId={selectedTherapist}
            clinicId={resolvedClinicId || preselectedClinic}
            branchId={preselectedBranch}
            allowedProcedureIds={effectiveAllowedProcedureIds}
            allowFollowUp={hasPriorVisits}
          />
          <div className="grid grid-cols-2 gap-2">
            <VisitTypeSelector value={visitType} onChange={handleVisitTypeChange} suggestFollowUp={hasPriorVisits} disableFollowUp={!hasPriorVisits} />
            {showDurationSelector && (
              <DurationSelector value={duration} onChange={setDuration} />
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-lg border bg-muted/30 p-3 space-y-3">
          <p className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground">Appointment Details</p>
          <ServiceSelector
            value={selectedServiceId}
            onChange={handleServiceChange}
            doctorId={selectedTherapist}
            clinicId={resolvedClinicId || preselectedClinic}
            branchId={preselectedBranch}
            allowedProcedureIds={effectiveAllowedProcedureIds}
            allowFollowUp={hasPriorVisits}
          />

          <div className="grid grid-cols-2 gap-3">
            <VisitTypeSelector value={visitType} onChange={handleVisitTypeChange} suggestFollowUp={hasPriorVisits} disableFollowUp={!hasPriorVisits} />
            {showDurationSelector && (
              <DurationSelector value={duration} onChange={setDuration} />
            )}
          </div>
        </div>
      )}
      
      {/* Date & Time */}
      {(showCalendar || showTimeSlots) && (
        <DateTimeSelector
          date={selectedDate}
          allowElapsedToday={false}
          time={selectedTime}
          onDateChange={setSelectedDate}
          onTimeChange={setSelectedTime}
          doctorId={selectedTherapist}
          branchId={preselectedBranch && preselectedBranch !== 'all' ? preselectedBranch : undefined}
          showCalendar={showCalendar}
          showTimeInput={!showTimeSlots}
        />
      )}
      
      {/* Notes */}
      {showNotesSection && (
        <NotesSection
          value={notes}
          onChange={setNotes}
          label={mode === 'public' ? 'Reason for Visit' : 'Special Instructions'}
        />
      )}
      
      {/* Previous Visit */}
      {showPreviousVisitSection && (
        <PreviousVisitSection
          hasPriorVisit={hasPriorVisit}
          onHasPriorVisitChange={setHasPriorVisit}
          prescriptionFiles={priorPrescriptionFiles}
          onFilesChange={setPriorPrescriptionFiles}
          notAvailable={priorPrescriptionsNotAvailable}
          onNotAvailableChange={setPriorPrescriptionsNotAvailable}
        />
      )}
      
      {/* Summary */}
      {showSummary && (
        <BookingSummary
          date={selectedDate}
          time={selectedTime}
          patient={selectedPatient}
          newPatient={mode === 'public' ? newPatientData : null}
          therapist={therapistData}
          room={roomData}
          appointmentType={appointmentType}
          duration={duration}
        />
      )}
      
      {/* Actions */}
      <div className={isCompactMode ? "flex gap-2 pt-1" : "flex gap-2 pt-2"}>
        {onCancel && (
          <Button variant="outline" onClick={onCancel} className="flex-1" size={isCompactMode ? "sm" : "default"}>
            Cancel
          </Button>
        )}
        <Button 
          onClick={handleSubmit} 
          disabled={loading || !canSubmit()}
          className={onCancel ? 'flex-1' : 'w-full'}
          size={isCompactMode ? "sm" : "default"}
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Booking...
            </>
          ) : (
            <>
              <CalendarDays className="h-4 w-4 mr-2" />
              {submitLabel}
            </>
          )}
        </Button>
      </div>
    </div>
  );
  
  if (scrollable) {
    return (
      <ScrollArea className={`h-[calc(100vh-200px)] pr-4 ${className}`}>
        {formContent}
      </ScrollArea>
    );
  }
  
  return <div className={className}>{formContent}</div>;
};
