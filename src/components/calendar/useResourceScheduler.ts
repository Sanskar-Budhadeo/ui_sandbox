import { applyCalendarEnrichment } from '@/components/calendar/utils/applyCalendarEnrichment';
import { sendRescheduleNotification } from '@/lib/booking/scheduleNotification';
import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { completeScanSession } from '@/lib/scan-session';
import { useToast } from '@/hooks/use-toast';
import { useClinicSettings } from '@/hooks/useClinicSettings';
import { useBillingSettings } from '@/components/billing/nonGst/useBillingSettings';
import { resolveServicePrice } from '@/components/billing/invoice/resolveServicePrice';
import { clinicConsultationPrice, isFollowUpService } from '@/lib/consultationPricing';
import { normalizeInvoiceItems } from '@/components/billing/invoice/normalizeInvoiceItems';
import { loadPackageVisitCoverage, isCoveredVisitItem } from '@/lib/billing/packageVisitBilling';
import { appointmentRef } from '@/lib/displayRef';
import { 
  Resource, 
  SchedulerAppointment, 
  ViewMode, 
  PaymentStatus,
  AppointmentService,
  deriveAppointmentStatus 
} from './types';
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek } from 'date-fns';

interface UseResourceSchedulerProps {
  selectedDate: Date;
  viewMode: ViewMode;
  branchId?: string;
  doctorId?: string;
  clinicId?: string;
  refreshKey?: number;
  /** Load the whole Mon–Sun week (Week view) instead of a single day. */
  weekRange?: boolean;
}

/**
 * Marks doctor columns as unavailable when the doctor has a roster configured
 * but is not scheduled to work on the selected date (or is on leave).
 * Doctors with no roster rows at all stay available (roster not configured yet).
 */
async function applyScheduleAvailability(
  practitioners: Resource[],
  date: Date,
  branchId?: string,
  clinicId?: string
): Promise<Resource[]> {
  if (practitioners.length === 0) return practitioners;
  try {
    const allUserIds = practitioners.map(d => d.id);
    const dayOfWeek = date.getDay();
    const dayKey = format(date, 'yyyy-MM-dd');

    const doctorResources = practitioners.filter(p => p.role === 'doctor');
    const staffResources = practitioners.filter(p => p.role !== 'doctor');

    const doctorUserIds = doctorResources.map(d => d.id);
    const staffUserIds = staffResources.map(s => s.id);

    const [
      { data: doctorProfiles },
      { data: branchStaffRows },
      { data: exceptions },
    ] = await Promise.all([
      doctorUserIds.length > 0
        ? supabase.from('doctor_profiles').select('id, user_id').in('user_id', doctorUserIds)
        : Promise.resolve({ data: [] }),
      staffUserIds.length > 0
        ? supabase.from('branch_staff').select('id, user_id, branch_id').in('user_id', staffUserIds).eq('is_active', true)
        : Promise.resolve({ data: [] }),
      supabase
        .from('roster_exceptions')
        .select('staff_id, exception_type, override_start_time, override_end_time, reason')
        .in('staff_id', allUserIds)
        .eq('exception_date', dayKey),
    ]);

    const profileToUser = new Map((doctorProfiles || []).map((row) => [row.id, row.user_id]));
    const userToProfile = new Map((doctorProfiles || []).map((row) => [row.user_id, row.id]));
    const profileIds = Array.from(profileToUser.keys());

    const staffUserToBranchStaff = new Map((branchStaffRows || []).map((row) => [row.user_id, row.id]));
    const staffUserToBranch = new Map((branchStaffRows || []).map((row) => [row.user_id, row.branch_id]));
    const branchStaffIds = Array.from(new Set((branchStaffRows || []).map((row) => row.id)));

    const [
      { data: doctorSchedules },
      { data: staffRosters },
    ] = await Promise.all([
      profileIds.length > 0
        ? supabase
            .from('doctor_branch_schedules')
            .select('doctor_id, day_of_week, start_time, end_time, is_active, branch_id, effective_from, effective_until')
            .in('doctor_id', profileIds)
        : Promise.resolve({ data: [] }),
      branchStaffIds.length > 0
        ? (supabase as any)
            .from('staff_rosters')
            .select('staff_id, branch_id, day_of_week, start_time, end_time, is_active')
            .in('staff_id', branchStaffIds)
        : Promise.resolve({ data: [] }),
    ]);

    const onLeave = new Map<string, string>();
    const overrideWorkingHours = new Map<string, { startMinutes: number; endMinutes: number }>();
    (exceptions || []).forEach((e: any) => {
      if (e.exception_type && e.exception_type !== 'override') {
        onLeave.set(e.staff_id, e.reason || 'On leave');
      } else if (e.exception_type === 'override' && e.override_start_time && e.override_end_time) {
        const [sh, sm] = e.override_start_time.split(':').map(Number);
        const [eh, em] = e.override_end_time.split(':').map(Number);
        overrideWorkingHours.set(e.staff_id, {
          startMinutes: (sh || 0) * 60 + (sm || 0),
          endMinutes: (eh || 0) * 60 + (em || 0),
        });
      }
    });

    const isSpecificBranch = !!branchId && branchId !== 'all';

    return practitioners.map((p) => {
      // 1. Leave check
      if (onLeave.has(p.id)) {
        return { ...p, isAvailable: false, unavailableReason: onLeave.get(p.id) || 'On leave' };
      }

      // 2. Override check
      if (overrideWorkingHours.has(p.id)) {
        return { ...p, isAvailable: true, workingHours: overrideWorkingHours.get(p.id) };
      }

      // 3. Availability by role
      if (p.role === 'doctor') {
        const profId = userToProfile.get(p.id);
        const allDocSchedules = (doctorSchedules || []).filter((s: any) => s.doctor_id === profId);

        if (allDocSchedules.length > 0) {
          if (isSpecificBranch) {
            const branchSchedules = allDocSchedules.filter(
              (s: any) => !s.branch_id || s.branch_id === branchId
            );

            if (branchSchedules.length > 0) {
              const activeToday = branchSchedules.filter(
                (s: any) =>
                  s.is_active &&
                  Number(s.day_of_week) === dayOfWeek &&
                  (!s.effective_from || s.effective_from <= dayKey) &&
                  (!s.effective_until || s.effective_until >= dayKey)
              );

              if (activeToday.length > 0) {
                let minStart = Infinity;
                let maxEnd = -Infinity;
                activeToday.forEach((s: any) => {
                  const [sh, sm] = (s.start_time || '09:00').split(':').map(Number);
                  const [eh, em] = (s.end_time || '23:00').split(':').map(Number);
                  minStart = Math.min(minStart, (sh || 0) * 60 + (sm || 0));
                  maxEnd = Math.max(maxEnd, (eh || 0) * 60 + (em || 0));
                });
                return {
                  ...p,
                  isAvailable: true,
                  workingHours: { startMinutes: minStart, endMinutes: maxEnd },
                };
              } else {
                return { ...p, isAvailable: false, unavailableReason: 'Not scheduled for this day' };
              }
            } else {
              return { ...p, isAvailable: false, unavailableReason: 'Not scheduled for this branch' };
            }
          } else {
            // All branches view
            const activeToday = allDocSchedules.filter(
              (s: any) =>
                s.is_active &&
                Number(s.day_of_week) === dayOfWeek &&
                (!s.effective_from || s.effective_from <= dayKey) &&
                (!s.effective_until || s.effective_until >= dayKey)
            );

            if (activeToday.length > 0) {
              let minStart = Infinity;
              let maxEnd = -Infinity;
              activeToday.forEach((s: any) => {
                const [sh, sm] = (s.start_time || '09:00').split(':').map(Number);
                const [eh, em] = (s.end_time || '23:00').split(':').map(Number);
                minStart = Math.min(minStart, (sh || 0) * 60 + (sm || 0));
                maxEnd = Math.max(maxEnd, (eh || 0) * 60 + (em || 0));
              });
              return {
                ...p,
                isAvailable: true,
                workingHours: { startMinutes: minStart, endMinutes: maxEnd },
              };
            } else {
              return { ...p, isAvailable: false, unavailableReason: 'Not scheduled for this day' };
            }
          }
        }

        // Doctor has no configured schedules anywhere in the clinic yet:
        return p;
      } else {
        // Staff / Therapist practitioner
        const bsId = staffUserToBranchStaff.get(p.id);
        const allStaffRosters = (staffRosters || []).filter((r: any) => r.staff_id === bsId);

        if (allStaffRosters.length > 0) {
          if (isSpecificBranch) {
            const branchRosters = allStaffRosters.filter(
              (r: any) => !r.branch_id || r.branch_id === branchId
            );

            if (branchRosters.length > 0) {
              const activeToday = branchRosters.filter(
                (r: any) => r.is_active !== false && Number(r.day_of_week) === dayOfWeek
              );

              if (activeToday.length > 0) {
                let minStart = Infinity;
                let maxEnd = -Infinity;
                activeToday.forEach((r: any) => {
                  const [sh, sm] = (r.start_time || '09:00').split(':').map(Number);
                  const [eh, em] = (r.end_time || '18:00').split(':').map(Number);
                  minStart = Math.min(minStart, (sh || 0) * 60 + (sm || 0));
                  maxEnd = Math.max(maxEnd, (eh || 0) * 60 + (em || 0));
                });
                return {
                  ...p,
                  isAvailable: true,
                  workingHours: { startMinutes: minStart, endMinutes: maxEnd },
                };
              } else {
                return { ...p, isAvailable: false, unavailableReason: 'Not scheduled for this day' };
              }
            } else {
              return { ...p, isAvailable: false, unavailableReason: 'Not scheduled for this branch' };
            }
          } else {
            // All branches view
            const activeToday = allStaffRosters.filter(
              (r: any) => r.is_active !== false && Number(r.day_of_week) === dayOfWeek
            );

            if (activeToday.length > 0) {
              let minStart = Infinity;
              let maxEnd = -Infinity;
              activeToday.forEach((r: any) => {
                const [sh, sm] = (r.start_time || '09:00').split(':').map(Number);
                const [eh, em] = (r.end_time || '18:00').split(':').map(Number);
                minStart = Math.min(minStart, (sh || 0) * 60 + (sm || 0));
                maxEnd = Math.max(maxEnd, (eh || 0) * 60 + (em || 0));
              });
              return {
                ...p,
                isAvailable: true,
                workingHours: { startMinutes: minStart, endMinutes: maxEnd },
              };
            } else {
              return { ...p, isAvailable: false, unavailableReason: 'Not scheduled for this day' };
            }
          }
        }

        // No staff rosters configured: check branch assignment
        const staffBranch = staffUserToBranch.get(p.id);
        if (isSpecificBranch && staffBranch && staffBranch !== branchId) {
          return { ...p, isAvailable: false, unavailableReason: 'Not scheduled for this branch' };
        }

        return p;
      }
    });
  } catch (e) {
    console.warn('Schedule availability lookup failed:', e);
    return practitioners;
  }
}

export function useResourceScheduler({
  selectedDate,
  viewMode,
  branchId,
  doctorId,
  clinicId,
  refreshKey = 0,
  weekRange = false,
}: UseResourceSchedulerProps) {
  const { toast } = useToast();
  const { procedureTaxPercent, productTaxPercent } = useBillingSettings();
  const [loading, setLoading] = useState(true);
  const [resources, setResources] = useState<Resource[]>([]);
  const [appointments, setAppointments] = useState<SchedulerAppointment[]>([]);
  // Guards against out-of-order resource fetches (e.g. the clinic id resolves a
  // tick after mount and the earlier single-doctor fetch resolves last, wiping
  // the clinic-wide provider list).
  const resourceFetchSeq = useRef(0);

  // Fetch resources (doctors or rooms based on view mode)
  const fetchResources = useCallback(async () => {
    const seq = ++resourceFetchSeq.current;
    const commit = (next: Resource[]) => {
      if (seq === resourceFetchSeq.current) setResources(next);
    };
    try {
      if (viewMode === 'by_provider') {
        if (clinicId) {
          // Clinic-wide: use SECURITY DEFINER RPC so staff RLS doesn't block doctor list
          const { data: providers, error: rpcErr } = await supabase
            .rpc('get_calendar_providers', {
              _clinic_id: clinicId,
              _branch_id: branchId && branchId !== 'all' ? branchId : null,
            });

          if (rpcErr) {
            console.error('get_calendar_providers RPC failed, falling back:', rpcErr);
          }

          // Therapists / technicians are practitioners too - show them as their
          // own columns so procedures can be scheduled against them.
          // All active branch staff (therapists, nurses, front desk, branch admins…).
          // Via a SECURITY DEFINER RPC because staff RLS only lets a therapist see their own row.
          const { data: therapistRows } = await (supabase as any).rpc('get_calendar_branch_staff', {
            _clinic_id: clinicId,
            _branch_id: branchId && branchId !== 'all' ? branchId : null,
          });

          const doctorIds = new Set((providers || []).map((p: any) => p.id));
          const seenTherapists = new Set<string>();
          const therapistResources: Resource[] = (therapistRows || [])
            .filter((t: any) => {
              const key = t.user_id || t.full_name;
              if (!key || doctorIds.has(t.user_id) || seenTherapists.has(key)) return false;
              seenTherapists.add(key);
              return !!t.user_id;
            })
            .map((t: any) => ({
              id: t.user_id,
              name: t.full_name || 'Staff',
              type: 'doctor' as const,
              role: 'therapist' as const,
              roleLabel: String(t.staff_role || 'staff').replace(/_/g, ' '),
              isAvailable: true,
            }));

          if ((providers && providers.length > 0) || therapistResources.length > 0) {
            const doctorResources: Resource[] = (providers || []).map((p: any) => ({
              id: p.id,
              name: p.full_name || 'Doctor',
              type: 'doctor' as const,
              role: 'doctor' as const,
              isAvailable: true,
              avatarUrl: p.avatar_url || undefined,
            }));
            commit(
              await applyScheduleAvailability(
                [...doctorResources, ...therapistResources],
                selectedDate,
                branchId,
                clinicId
              )
            );
          } else if (doctorId) {
            const { data: profile } = await supabase
              .from('profiles')
              .select('id, full_name, avatar_url')
              .eq('id', doctorId)
              .single();
            if (profile) {
              commit(await applyScheduleAvailability([{
                id: profile.id,
                name: profile.full_name || 'Doctor',
                type: 'doctor',
                role: 'doctor',
                isAvailable: true,
                avatarUrl: profile.avatar_url || undefined,
              }], selectedDate, branchId, clinicId));
            } else {
              commit([]);
            }
          } else {
            commit([]);
          }
        } else {
          // Single doctor view (doctor portal)
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) return;

          const targetId = doctorId || user.id;
          const { data: profile } = await supabase
            .from('profiles')
            .select('id, full_name, avatar_url')
            .eq('id', targetId)
            .single();

          if (profile) {
            commit(await applyScheduleAvailability([{
              id: profile.id,
              name: profile.full_name || 'Doctor',
              type: 'doctor',
              role: 'doctor',
              isAvailable: true,
              avatarUrl: profile.avatar_url || undefined,
            }], selectedDate, branchId, clinicId));
          }
        }
      } else {
        // Fetch rooms — always scoped to the current clinic so rooms from
        // other clinics the user can read (e.g. Demo) never leak in.
        if (!clinicId) { commit([]); return; }
        let query = supabase
          .from('clinic_resources')
          .select('id, resource_name, resource_type, is_available, description')
          .eq('resource_type', 'room')
          .eq('clinic_id', clinicId)
          .eq('is_active', true)
          .is('deleted_at', null);

        if (branchId && branchId !== 'all') {
          query = query.or(`branch_id.eq.${branchId},branch_id.is.null`);
        }

        const { data: rooms, error } = await query;

        if (error) throw error;

        commit(rooms?.map(room => ({
          id: room.id,
          name: room.resource_name,
          type: 'room' as const,
          isAvailable: room.is_available
        })) || []);
      }
    } catch (error) {
      console.error('Error fetching resources:', error);
    }
  }, [viewMode, branchId, doctorId, clinicId, selectedDate]);

  // Fetch appointments for the selected date
  const fetchAppointments = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const dayStart = (weekRange ? startOfWeek(selectedDate, { weekStartsOn: 1 }) : startOfDay(selectedDate)).toISOString();
      const dayEnd = (weekRange ? endOfWeek(selectedDate, { weekStartsOn: 1 }) : endOfDay(selectedDate)).toISOString();

      const { data: rpcData, error } = await supabase.rpc('get_calendar_appointments', {
        _clinic_id: clinicId ?? null,
        _branch_id: branchId && branchId !== 'all' ? branchId : null,
        _doctor_id: doctorId ?? null,
        _day_start: dayStart,
        _day_end: dayEnd,
      });

      if (error) throw error;

      const rows: any[] = Array.isArray(rpcData)
        ? (rpcData as any[]).map((r: any) => r?.get_calendar_appointments ?? r)
        : [];

      const mappedAppointments: SchedulerAppointment[] = rows.map((apt: any) => {
        const startTime = new Date(apt.appointment_date);
        const endTime = new Date(startTime.getTime() + (apt.duration_minutes || 30) * 60000);

        const branchCode = apt.branch?.branch_code || 'APT';
        const appointmentNumber = appointmentRef(startTime, apt.branch?.branch_code);

        const previousVisitCount = apt.patient?.previous_visits || 0;

        const aptServices = (apt.services || []) as Array<{
          service_name: string;
          service_category: string;
          price: number;
        }>;

        const serviceNames = aptServices.length > 0 ? aptServices.map(s => s.service_name) : null;
        const primaryServiceName = serviceNames && serviceNames.length > 0
          ? serviceNames[0]
          : (apt.appointment_type || 'Appointment');

        const services: AppointmentService[] = aptServices.map(s => ({
          name: s.service_name,
          price: Number(s.price) || 0,
          category: s.service_category,
        }));

        const totalServicePrice = services.reduce((sum, s) => sum + s.price, 0);

        return {
          id: apt.id,
          patientId: apt.patient_id,
          patientName: apt.patient?.full_name || 'Unknown',
          patientPhone: apt.patient?.phone || undefined,
          serviceType: apt.appointment_type,
          serviceName: primaryServiceName,
          mergedServiceNames: serviceNames || [primaryServiceName],
          providerId: apt.doctor_id,
          providerName: apt.doctor?.full_name || 'Doctor',
          resourceId: apt.resource_id || undefined,
          resourceName: apt.resource?.resource_name || undefined,
          startTime,
          endTime,
          durationMinutes: apt.duration_minutes || 30,
          status: deriveAppointmentStatus(
            apt.status,
            apt.checked_in_at,
            apt.service_started_at,
            apt.service_completed_at,
            apt.payment_status,
            apt.ai_scan_status,
            apt.linked_analysis_id
          ),
          paymentStatus: (apt.payment_status as PaymentStatus) || 'pending',
          hasSpecialNotes: apt.has_special_notes || false,
          notes: apt.notes || undefined,
          branchId: apt.branch_id || undefined,
          branchCode,
          appointmentNumber,
          previousVisits: previousVisitCount,
          receiptNumber: apt.receipt_no || undefined,
          consultationType: previousVisitCount > 0 ? 'follow_up' : 'new',
          checkedInAt: apt.checked_in_at ? new Date(apt.checked_in_at) : undefined,
          serviceStartedAt: apt.service_started_at ? new Date(apt.service_started_at) : undefined,
          serviceCompletedAt: apt.service_completed_at ? new Date(apt.service_completed_at) : undefined,
          aiScanStatus: apt.ai_scan_status as any,
          aiScanStartedAt: apt.ai_scan_started_at ? new Date(apt.ai_scan_started_at) : undefined,
          aiScanCompletedAt: apt.ai_scan_completed_at ? new Date(apt.ai_scan_completed_at) : undefined,
          linkedAnalysisId: apt.linked_analysis_id || undefined,
          hasPriorDoctorVisit: apt.has_prior_doctor_visit || false,
          appointmentCategory: (apt.appointment_category as any) || 'clinical',
          visitType: (apt.visit_type as any) || 'baseline',
          procedureSessionId: apt.procedure_session_id || undefined,
          procedureId: (apt as any).procedure_id || (apt as any).service_id || undefined,
          invoiceId: (apt as any).invoice_id || undefined,
          invoice_id: (apt as any).invoice_id || undefined,
          createdById: apt.created_by || undefined,
          createdByName: apt.creator?.full_name || undefined,
          services,
          totalServicePrice,
          loyaltyTier: (apt.patient?.loyalty_tier as any) || null,
          hasActiveMembership: !!apt.patient?.has_active_membership,
          activePackage: apt.patient?.active_package
            ? {
                name: apt.patient.active_package.name,
                completedSessions: apt.patient.active_package.completed_sessions || 0,
                totalSessions: apt.patient.active_package.total_sessions || 0,
              }
            : null,
          noShowRisk: apt.no_show_risk
            ? {
                riskLevel: apt.no_show_risk.risk_level as any,
                riskScore: apt.no_show_risk.risk_score,
                riskFactors: apt.no_show_risk.risk_factors,
              }
            : null,
        };
      });

      // One server call adds bill status (KAN-61), package balance due today
      // (KAN-25/41) and the clinic's own patient ID for every card on screen.
      try {
        const aptIds = mappedAppointments.map((a) => a.id).filter(Boolean);
        if (aptIds.length > 0) {
          const { data: enrich, error: enrichErr } = await (supabase as any).rpc('get_calendar_day_enrichment', {
            _appointment_ids: aptIds,
          });
          if (enrichErr) throw enrichErr;
          applyCalendarEnrichment(mappedAppointments, (enrich as any[]) || []);
        }
      } catch (e) {
        console.warn('Calendar card details lookup failed', e);
      }

      // Room slots booked for services added to the same visit.
      try {
        const ids = mappedAppointments.map((a) => a.id).filter(Boolean);
        if (ids.length > 0) {
          const { data: rb } = await (supabase as any)
            .from('resource_bookings')
            .select('appointment_id, resource_id, booking_date, start_time, end_time, notes')
            .in('appointment_id', ids.slice(0, 300))
            .neq('status', 'cancelled');
          const byAppt = new Map<string, any[]>();
          (rb || []).forEach((b: any) => {
            const list = byAppt.get(b.appointment_id) || [];
            list.push({
              resourceId: b.resource_id,
              startTime: new Date(`${b.booking_date}T${b.start_time}`),
              endTime: new Date(`${b.booking_date}T${b.end_time}`),
              label: b.notes || undefined,
            });
            byAppt.set(b.appointment_id, list);
          });
          mappedAppointments.forEach((a) => { const l = byAppt.get(a.id); if (l) a.roomSlots = l; });
        }
      } catch (e) {
        console.warn('Room slots lookup failed', e);
      }

      // Merge consecutive appointments for the same patient/provider
      const mergedAppointments = mergeConsecutiveAppointments(mappedAppointments);
      setAppointments(mergedAppointments);
    } catch (error: any) {
      // Silently swallow aborts caused by rapid re-renders / unmounts /
      // request timeouts — the query will re-fire on the next effect and
      // toast noise here is more misleading than helpful.
      const isAbort =
        error?.name === 'AbortError' ||
        (typeof error?.message === 'string' && error.message.toLowerCase().includes('abort'));
      if (isAbort) return;
      console.error('Error fetching appointments:', error);
      toast({
        title: 'Failed to load appointments',
        variant: 'destructive'
      });
    }
  }, [selectedDate, branchId, doctorId, clinicId, toast, weekRange]);

  // Merge consecutive appointments for the same patient and provider into single card
  const mergeConsecutiveAppointments = (
    appointmentsList: SchedulerAppointment[]
  ): SchedulerAppointment[] => {
    if (appointmentsList.length <= 1) return appointmentsList;

    // Sort by provider, then patient, then start time
    const sorted = [...appointmentsList].sort((a, b) => {
      if (a.providerId !== b.providerId) return a.providerId.localeCompare(b.providerId);
      if (a.patientId !== b.patientId) return a.patientId.localeCompare(b.patientId);
      return a.startTime.getTime() - b.startTime.getTime();
    });

    const merged: SchedulerAppointment[] = [];
    let current = { ...sorted[0] };

    for (let i = 1; i < sorted.length; i++) {
      const next = sorted[i];
      
      // Check if same patient, same provider, and consecutive/overlapping times
      const isSamePatient = current.patientId === next.patientId;
      const isSameProvider = current.providerId === next.providerId;
      const isConsecutive = current.endTime.getTime() === next.startTime.getTime();
      const isSameStartTime = current.startTime.getTime() === next.startTime.getTime();
      // Don't merge cancelled or no-show appointments (allow completed to merge)
      const bothActive = !['cancelled', 'no_show'].includes(current.status) && 
                        !['cancelled', 'no_show'].includes(next.status);
      
      if (isSamePatient && isSameProvider && (isConsecutive || isSameStartTime) && bothActive) {
        // Collect all service names
        const currentServices = current.mergedServiceNames || [current.serviceName];
        const allServices = [...currentServices, next.serviceName];
        
        // Merge: extend current appointment's end time and duration
        // For same-start-time: take max end time; for consecutive: extend
        current = {
          ...current,
          endTime: isSameStartTime 
            ? new Date(Math.max(current.endTime.getTime(), next.endTime.getTime()))
            : next.endTime,
          durationMinutes: isSameStartTime
            ? Math.max(current.durationMinutes, next.durationMinutes)
            : current.durationMinutes + next.durationMinutes,
          // Keep notes from both if present
          notes: [current.notes, next.notes].filter(Boolean).join(' | ') || undefined,
          // Track merged appointment IDs for later operations
          mergedIds: [...(current.mergedIds || [current.id]), next.id],
          // Combine service names (deduplicate if same service)
          serviceName: [...new Set(allServices)].join(' + '),
          mergedServiceNames: allServices
        };
      } else {
        // Not consecutive, push current and start fresh
        merged.push(current);
        current = { ...next };
      }
    }
    merged.push(current);

    return merged;
  };

  // Update appointment status
  const updateAppointmentStatus = useCallback(async (
    appointmentId: string,
    action: 'check_in' | 'start_service' | 'complete_service' | 'mark_paid' | 'cancel' | 'no_show' | 'undo_check_in' | 'start_ai_scan' | 'complete_ai_scan' | 'start_consultation' | 'reset' | 'mark_completed' | 'mark_amended' | 'tentative' | 'confirm' | 'drop' | 'undo_complete',
    extra?: { reason?: string }
  ) => {
    try {
      const now = new Date().toISOString();
      let updateData: Record<string, any> = {};

      // Fetch current state for audit logging and check-in validation
      const { data: currentAppointment } = await supabase
        .from('appointments')
        .select('status, payment_status, checked_in_at, clinic_id')
        .eq('id', appointmentId)
        .single();

      // Check if transitioning FROM completed/cancelled/no-show state - need to reset status field
      const isFromCompleted = ['completed', 'cancelled', 'no_show', 'dropped', 'voided'].includes(currentAppointment?.status || '');

      switch (action) {
        case 'check_in':
          updateData = { 
            checked_in_at: now,
            // If coming from completed, reset the status and timestamps
            ...(isFromCompleted && { status: 'scheduled', service_started_at: null, service_completed_at: null })
          };
          break;
        case 'undo_check_in':
          updateData = { checked_in_at: null, ai_scan_status: null, ai_scan_started_at: null };
          break;
        case 'start_ai_scan':
          updateData = { 
            ai_scan_status: 'pending', 
            ai_scan_started_at: now,
            ...(isFromCompleted && { status: 'scheduled', service_completed_at: null })
          };
          break;
        case 'complete_ai_scan': {
          // Try to link the most recent scan session for this appointment so
          // the calendar's "View Scan Report" lookup is O(1) and never shows
          // a stale "marked complete but no report" state when one exists.
          const { data: linkedSession } = await supabase
            .from('patient_scan_sessions')
            .select('id')
            .eq('appointment_id', appointmentId)
            .order('completion_percentage', { ascending: false })
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          // Resolve the latest analysis produced for this session so we can
          // stamp linked_analysis_id — isScanReallyComplete() requires it to
          // consider the scan actually done.
          let resolvedAnalysisId: string | null = null;
          if (linkedSession?.id) {
            const { data: analysisRow } = await supabase
              .from('analysis_results')
              .select('id')
              .eq('session_id', linkedSession.id)
              .order('created_at', { ascending: false })
              .limit(1)
              .maybeSingle();
            resolvedAnalysisId = (analysisRow as any)?.id ?? null;
          }

          updateData = {
            // With a report → genuinely completed. Without one → staff moved
            // on manually, recorded as "skipped" so the card reads "Scan Skipped".
            ai_scan_status: resolvedAnalysisId ? 'completed' : 'skipped',
            ai_scan_completed_at: now,
            status: 'scan_done',
            ...(linkedSession?.id && { ai_scan_session_id: linkedSession.id, scan_session_id: linkedSession.id }),
            ...(resolvedAnalysisId && { linked_analysis_id: resolvedAnalysisId }),
            ...(isFromCompleted && { service_completed_at: null })
          };

          // Delegate the session-side completion (status/completed_at/
          // completion% + this same appointment stamping) to the centralized
          // writer so both paths stay in sync.
          if (linkedSession?.id) {
            await completeScanSession(linkedSession.id, { analysisId: resolvedAnalysisId });
          }
          break;
        }
        case 'start_consultation':
          updateData = {
            status: 'consultation_started',
            consultation_started_at: now,
            ...(isFromCompleted && { service_completed_at: null })
          };
          break;
        case 'start_service':
          updateData = { 
            service_started_at: now,
            ...(isFromCompleted && { status: 'scheduled', service_completed_at: null })
          };
          break;
        case 'complete_service':
          // Procedure/service finished — awaiting payment. Distinct from scan completion.
          updateData = { status: 'pay_pending', service_completed_at: now };
          break;
        case 'mark_paid':
          updateData = { payment_status: 'paid' };
          break;
        case 'cancel':
          updateData = { status: 'cancelled' };
          break;
        case 'no_show':
          updateData = { status: 'no_show' };
          break;
        case 'mark_completed':
          // Full visit/procedure completion — stamp service_completed_at if not already set
          updateData = { status: 'completed', service_completed_at: now };
          break;
        case 'mark_amended':
          updateData = { status: 'amended' };
          break;
        case 'tentative':
          updateData = { status: 'tentative' };
          break;
        case 'confirm':
          updateData = { status: 'confirmed', confirmed_at: now };
          break;
        case 'drop':
          updateData = {
            status: 'dropped',
            dropped_at: now,
            drop_reason: extra?.reason ?? null,
          };
          break;
        case 'undo_complete':
          updateData = {
            status: 'in_progress',
            service_completed_at: null,
          };
          break;
        case 'reset':
          updateData = { 
            status: 'scheduled',
            payment_status: 'pending',
            checked_in_at: null, 
            service_started_at: null, 
            service_completed_at: null,
            ai_scan_status: null,
            ai_scan_started_at: null,
            ai_scan_completed_at: null,
            ai_scan_session_id: null,
            scan_session_id: null
          };
          break;
      }
      
      // Clinical workflow steps require check-in. If patient was not yet checked in, auto-stamp check-in timestamp
      const clinicalAdvancementActions = [
        'start_ai_scan',
        'complete_ai_scan',
        'start_consultation',
        'start_service',
        'complete_service',
        'mark_completed'
      ];
      if (clinicalAdvancementActions.includes(action) && !currentAppointment?.checked_in_at && !updateData.checked_in_at) {
        updateData.checked_in_at = now;
      }

      // Stamp confirmed_by / dropped_by from current user when relevant
      const { data: { user: actor } } = await supabase.auth.getUser();
      if (actor) {
        if (action === 'confirm') updateData.confirmed_by = actor.id;
        if (action === 'drop')    updateData.dropped_by = actor.id;
      }

      const { error } = await supabase
        .from('appointments')
        .update(updateData as any)
        .eq('id', appointmentId)
        .eq('clinic_id', currentAppointment?.clinic_id ?? '');

      if (error) throw error;

      // Audit logging
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('audit_logs').insert([{
          user_id: user.id,
          action_type: action,
          entity_type: 'appointment',
          entity_id: appointmentId,
          old_values: currentAppointment as any,
          new_values: updateData as any,
          metadata: { source: 'calendar_status_change' } as any
        }]);
      }

      // TC-9: mandatory consumables are deducted once, server-side, by the
      // auto_deduct_required_consumables trigger (respects Auto-Track and writes the Stock Ledger).

      // Auto-create draft invoice when service is completed OR when an AI scan
      // is completed. Scan completion should generate a consultation/scan invoice
      // so front-desk can collect payment even before the doctor marks the
      // full procedure complete.
      if (action === 'complete_service' || action === 'complete_ai_scan') {

        try {
          // Check if invoice already exists for this appointment
          const { data: existingInvoice } = await supabase
            .from('invoices')
            .select('id')
            .eq('token_id', appointmentId)
            .eq('clinic_id', currentAppointment?.clinic_id || '')
            .neq('invoice_type', 'package')
            .not('status', 'in', '(cancelled,void,refunded)')
            .limit(1)
            .maybeSingle();

          if (!existingInvoice) {
            // Fetch appointment details for invoice
            const { data: apt } = await supabase
              .from('appointments')
              .select('patient_id, doctor_id, clinic_id, branch_id, appointment_type, procedure_id')
              .eq('id', appointmentId)
              .eq('clinic_id', currentAppointment?.clinic_id || '')
              .single();

            if (apt?.clinic_id && apt.patient_id) {
              const coverage = await loadPackageVisitCoverage(apt.clinic_id, apt.patient_id, appointmentId);
              const { data: coveredProcedures } = coverage.procedureIds.length
                ? await supabase.from('clinic_procedures').select('procedure_name')
                    .eq('clinic_id', apt.clinic_id).in('id', coverage.procedureIds)
                : { data: [] };
              const coveredNames = (coveredProcedures || []).map(p => p.procedure_name);
              // Fetch services
              const { data: services } = await supabase
                .from('appointment_services')
                .select('service_name, price, procedure_id')
                .eq('appointment_id', appointmentId);

              // Fetch consumables
              const { data: consumables } = await supabase
                .from('appointment_consumables')
                .select('inventory_item_id, quantity_used, charged_price, unit_cost')
                .eq('appointment_id', appointmentId);

              // Fetch consumable names
              const consumableIds = (consumables || []).map(c => c.inventory_item_id);
              let consumableNames: Record<string, string> = {};
              if (consumableIds.length > 0) {
                const { data: items } = await supabase
                  .from('inventory_items')
                  .select('id, item_name')
                  .in('id', consumableIds);
                (items || []).forEach(i => { consumableNames[i.id] = i.item_name; });
              }

              const svcTaxPct = Number(procedureTaxPercent) || 0;
              const prodTaxPct = Number(productTaxPercent) || 0;

              // Calculate totals
              let serviceItems = await Promise.all((services || []).filter(s =>
                !isCoveredVisitItem(coverage, { item_type: 'service', item_id: s.procedure_id, item_name: s.service_name }, coveredNames)
              ).map(async s => {
                let price = Number(s.price) || 0;
                let itemName = s.service_name;
                // Booked rows sometimes carry ₹0 (scan services, imported rows).
                // Resolve a real price so the invoice never shows ₹0.00.
                if (price <= 0) {
                  const resolved = await resolveServicePrice(s.service_name, apt.clinic_id);
                  if (resolved.price > 0) {
                    price = resolved.price;
                  }
                }
                const tax = price * (svcTaxPct / 100);
                return {
                  item_type: 'service' as const,
                  item_id: s.procedure_id,
                  item_name: itemName,
                  quantity: 1,
                  unit_price: price,
                  tax_percent: svcTaxPct,
                  tax_amount: tax,
                  total_amount: price + tax,
                };
              }));

              // Fallback: no appointment_services rows. Resolve the price
              // from the appointment snapshot (appointment_type name → clinic_procedures.base_price
              // scoped to this clinic). Consultation-type appointments fall back to ₹500.
              if (serviceItems.length === 0 && !coverage.covered) {
                const typeName = (apt.appointment_type || '').trim();
                let fallbackPrice = 0;
                let fallbackName = typeName || 'Consultation';

                if (apt.procedure_id) {
                  const { data: primary } = await supabase.from('clinic_procedures')
                    .select('procedure_name, base_price')
                    .eq('id', apt.procedure_id).eq('clinic_id', apt.clinic_id).maybeSingle();
                  if (primary) {
                    fallbackName = primary.procedure_name;
                    fallbackPrice = Number(primary.base_price) || 0;
                  }
                }

                if (!apt.procedure_id && typeName && apt.clinic_id) {
                  const { data: proc } = await supabase
                    .from('clinic_procedures')
                    .select('procedure_name, base_price')
                    .eq('clinic_id', apt.clinic_id)
                    .eq('is_active', true)
                    .ilike('procedure_name', typeName)
                    .order('base_price', { ascending: false })
                    .limit(1)
                    .maybeSingle();
                  if (proc && Number(proc.base_price) > 0) {
                    fallbackPrice = Number(proc.base_price);
                    fallbackName = proc.procedure_name;
                  }
                }

                // Broader keyword-based fallbacks for common appointment types
                // where a matching clinic_procedures row may not exist.
                if (!apt.procedure_id && fallbackPrice === 0 && typeName) {
                  const t = typeName.toLowerCase();
                  const isFollowUp = isFollowUpService(t);
                  if (isFollowUp || t.includes('consultation') || t.includes('consult')) {
                    if (apt.clinic_id) {
                      const { data: cData } = await supabase
                        .from('clinics')
                        .select('settings')
                        .eq('id', apt.clinic_id)
                        .maybeSingle();
                      const cs = (cData?.settings as Record<string, any>) || {};
                      if (isFollowUp) {
                        fallbackPrice = clinicConsultationPrice(typeName, cs) ?? 0;
                      } else {
                        const cp = cs.default_consultation_price ?? cs.consultation_price ?? cs.consultation_fee;
                        fallbackPrice = Number(cp) > 0 ? Number(cp) : 500;
                      }
                    } else {
                      fallbackPrice = isFollowUp ? 0 : 500;
                    }
                  } else if (t.includes('targeted skin')) {
                    fallbackPrice = 400;
                  } else if (t.includes('facial') && t.includes('scan')) {
                    fallbackPrice = 600;
                  } else if (t.includes('hair') && t.includes('scan')) {
                    fallbackPrice = 600;
                  } else if (t.includes('scan') || t.includes('analysis')) {
                    fallbackPrice = 500;
                  }
                }


                if (fallbackPrice > 0) {
                  const tax = fallbackPrice * (svcTaxPct / 100);
                  serviceItems = [{
                    item_type: 'service' as const,
                    item_id: apt.procedure_id,
                    item_name: fallbackName,
                    quantity: 1,
                    unit_price: fallbackPrice,
                    tax_percent: svcTaxPct,
                    tax_amount: tax,
                    total_amount: fallbackPrice + tax,
                  }];
                }
              }

              const consumableItems = (consumables || []).map(c => {
                const qty = c.quantity_used || 1;
                const unit = Number(c.charged_price || c.unit_cost) || 0;
                const base = qty * unit;
                const tax = base * (prodTaxPct / 100);
                return {
                  item_type: 'consumable' as const,
                  item_name: consumableNames[c.inventory_item_id] || 'Consumable',
                  quantity: qty,
                  unit_price: unit,
                  tax_percent: prodTaxPct,
                  tax_amount: tax,
                  total_amount: base + tax,
                };
              });

              // Guard: resolve ₹0 rates and recompute line totals before the
              // header totals are derived, so an auto-invoice can never be
              // stored with ₹0.00 rate/amount lines.
              const allItems = await normalizeInvoiceItems(
                [...serviceItems, ...consumableItems],
                apt.clinic_id,
              );
              const subtotal = allItems.reduce((sum, i) => sum + ((i.quantity || 1) * (i.unit_price || 0)), 0);
              const taxAmount = allItems.reduce((sum, i) => sum + (i.tax_amount || 0), 0);
              const totalAmount = subtotal + taxAmount;

              // Never create a header-only invoice: with no billable lines the
              // document renders "No line items on this invoice" once the
              // cashier settles an amount against it at POS. Let POS create the
              // invoice instead, with its own itemised lines.
              if (allItems.length === 0) {
                console.warn('[auto-invoice] Skipped: appointment has no billable services or consumables', appointmentId);
              } else {
              // Create invoice (invoice_number auto-generated by DB trigger).
              // Note: a DB trigger on invoice_items will re-aggregate these
              // header totals from the items themselves on insert, so the
              // values below are a best-effort initial seed.
              const { data: newInvoice, error: invError } = await supabase
                .from('invoices')
                .insert({
                  invoice_number: '', // trigger will generate
                  patient_id: apt.patient_id,
                  doctor_id: apt.doctor_id,
                  clinic_id: apt.clinic_id || '',
                  branch_id: apt.branch_id,
                  token_id: appointmentId,
                  status: 'pending',
                  payment_status: 'pending',
                  subtotal: subtotal,
                  tax_amount: taxAmount,
                  cgst_total: taxAmount / 2,
                  sgst_total: taxAmount / 2,
                  tax_percent: svcTaxPct,
                  total_amount: totalAmount,
                  paid_amount: 0,
                  
                  created_by: user?.id,
                })
                .select('id')
                .single();

              if (!invError && newInvoice) {
                await supabase
                  .from('invoice_items')
                  .insert(allItems.map(item => ({
                    invoice_id: newInvoice.id,
                    ...item,
                  })));
              }

              if (invError) {
                console.error('Auto-invoice creation failed:', invError);
              }
              }

            }
          }
        } catch (invoiceErr) {
          console.error('Auto-invoice error:', invoiceErr);
        }
      }

      // Post commissions once the appointment's invoice is marked paid.
      if (action === 'mark_paid') {
        try {
          const { data: paidInv } = await supabase
            .from('invoices')
            .select('id')
            .eq('token_id', appointmentId)
            .maybeSingle();
          if (paidInv?.id) {
            supabase.functions.invoke('post-invoice-commissions', {
              body: { invoice_id: paidInv.id, run_type: 'invoice_finalize' },
            }).catch((e) => console.warn('post-invoice-commissions failed:', e));
          }
        } catch (e) {
          console.warn('commission post lookup failed:', e);
        }
      }

      // Refresh appointments
      await fetchAppointments();

      toast({
        title: `Appointment ${action.replace(/_/g, ' ')} successful`
      });
    } catch (error: any) {
      toast({
        title: 'Failed to update appointment',
        description: error.message,
        variant: 'destructive'
      });
    }
  }, [fetchAppointments, toast]);

  // Check for conflicts before booking
  const checkConflict = useCallback((
    resourceId: string,
    startTime: Date,
    endTime: Date,
    excludeAppointmentId?: string
  ): SchedulerAppointment | null => {
    const conflict = appointments.find(apt => {
      if (excludeAppointmentId && apt.id === excludeAppointmentId) return false;
      if (apt.status === 'cancelled' || apt.status === 'no_show') return false;
      
      const isProviderMatch = apt.providerId === resourceId;
      const isResourceMatch = apt.resourceId === resourceId;
      
      if (!isProviderMatch && !isResourceMatch) return false;

      // Check time overlap
      return startTime < apt.endTime && endTime > apt.startTime;
    });

    return conflict || null;
  }, [appointments]);

  // Reschedule an appointment to a new time/resource
  const rescheduleAppointment = useCallback(async (
    appointmentId: string,
    newResourceId: string | null,
    newStartTime: Date,
    currentViewMode: ViewMode,
    notifyPatient = true
  ): Promise<boolean> => {
    try {
      const apt = appointments.find(a => a.id === appointmentId);
      if (!apt) {
        toast({ title: 'Appointment not found', variant: 'destructive' });
        return false;
      }

      const newEndTime = new Date(newStartTime.getTime() + apt.durationMinutes * 60000);

      // Check for conflicts at new time/resource
      const conflictResourceId = newResourceId || (currentViewMode === 'by_provider' ? apt.providerId : apt.resourceId);
      let allowOverlap = false;
      if (conflictResourceId) {
        const conflict = checkConflict(conflictResourceId, newStartTime, newEndTime, appointmentId);
        if (conflict) {
          const what = currentViewMode === 'by_room' ? 'This room is already booked for' : 'This time overlaps';
          if (!window.confirm(`${what} ${conflict.patientName}'s appointment. Double-book anyway?`)) return false;
          allowOverlap = true;
        }
      }

      // Build update data
      const updateData: Record<string, any> = {
        appointment_date: newStartTime.toISOString()
      };

      // Update resource based on view mode
      if (newResourceId) {
        if (currentViewMode === 'by_room') {
          updateData.resource_id = newResourceId;
        } else {
          updateData.doctor_id = newResourceId;
        }
      }

      const { error } = await supabase.rpc('move_clinic_appointments', {
        p_clinic_id: clinicId ?? '',
        p_moves: [{ appointment_id: appointmentId, expected_start: apt.startTime.toISOString(), start_time: newStartTime.toISOString(), doctor_id: updateData.doctor_id, resource_id: updateData.resource_id, allow_overlap: allowOverlap }],
      });

      if (error) throw error;

      await fetchAppointments();
      toast({ title: 'Appointment rescheduled' });
      if (notifyPatient && newStartTime.getTime() !== apt.startTime.getTime()) {
        try {
          const result = await sendRescheduleNotification(appointmentId, newStartTime.toISOString());
          if (!result.sent) toast({ title: 'Appointment saved', description: result.reason || 'Patient notification was not sent.' });
        } catch {
          toast({ title: 'Appointment saved; notification not confirmed', description: 'Check WhatsApp delivery before sending again.', variant: 'destructive' });
        }
      }
      return true;
    } catch (error: any) {
      toast({
        title: 'Failed to reschedule',
        description: error.message,
        variant: 'destructive'
      });
      return false;
    }
  }, [appointments, checkConflict, fetchAppointments, toast, clinicId]);

  // Resize appointment duration (drag-bottom-edge handler)
  const resizeAppointment = useCallback(async (
    appointmentId: string,
    newDurationMinutes: number,
  ): Promise<boolean> => {
    try {
      const apt = appointments.find((a) => a.id === appointmentId);
      if (!apt) return false;

      const clamped = Math.max(5, Math.min(newDurationMinutes, 8 * 60));
      if (clamped === apt.durationMinutes) return true;

      const newEnd = new Date(apt.startTime.getTime() + clamped * 60000);
      const conflictResId = apt.resourceId || apt.providerId;
      if (conflictResId) {
        const conflict = checkConflict(conflictResId, apt.startTime, newEnd, appointmentId);
        if (conflict) {
          toast({
            title: 'Cannot extend',
            description: `Would overlap ${conflict.patientName}'s appointment`,
            variant: 'destructive',
          });
          return false;
        }
      }

      const { error } = await supabase
        .from('appointments')
        .update({ duration_minutes: clamped })
        .eq('id', appointmentId);
      if (error) throw error;

      await fetchAppointments();
      toast({ title: 'Duration updated', description: `${clamped} minutes` });
      return true;
    } catch (e: any) {
      toast({ title: 'Failed to resize', description: e.message, variant: 'destructive' });
      return false;
    }
  }, [appointments, checkConflict, fetchAppointments, toast]);

  const currentContextKey = `${selectedDate.toISOString().slice(0, 10)}-${viewMode}-${branchId}-${doctorId}-${clinicId}-${weekRange}`;
  const prevContextKey = useRef<string | null>(null);

  // Initial fetch + refresh when refreshKey changes (silent background update if context hasn't changed)
  useEffect(() => {
    const isNewContext = prevContextKey.current !== currentContextKey;
    prevContextKey.current = currentContextKey;

    const loadData = async () => {
      if (isNewContext) {
        setLoading(true);
      }
      try {
        await Promise.all([fetchResources(), fetchAppointments()]);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [fetchResources, fetchAppointments, refreshKey, currentContextKey]);

  // Keep cards in sync with background changes (auto no-show cron, other staff,
  // edge functions). Without this the calendar shows stale status colors until
  // the user manually reloads. Use a ref to avoid re-subscribing on every render.
  const fetchAppointmentsRef = useRef(fetchAppointments);
  useEffect(() => {
    fetchAppointmentsRef.current = fetchAppointments;
  }, [fetchAppointments]);

  const dateKey = selectedDate.toISOString().slice(0, 10);
  useEffect(() => {
    const run = () => { fetchAppointmentsRef.current?.(); };
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase
        .channel(`appointments-calendar-${dateKey}-${Math.random().toString(36).slice(2, 8)}`)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'appointments' }, run)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'appointments' }, run)
        // KAN-61/62: a bill paid from another screen must refresh the card.
        .on('postgres_changes', { event: '*', schema: 'public', table: 'invoices' }, run)
        .subscribe();
    } catch (e) {
      console.warn('[useResourceScheduler] realtime subscribe failed', e);
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') run();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', run);

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') run();
    }, 60_000);

    return () => {
      try { if (channel) supabase.removeChannel(channel); } catch {}
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', run);
      window.clearInterval(interval);
    };
  }, [dateKey]);


  return {
    loading,
    resources,
    appointments,
    fetchAppointments,
    updateAppointmentStatus,
    checkConflict,
    rescheduleAppointment,
    resizeAppointment,
  };
}
