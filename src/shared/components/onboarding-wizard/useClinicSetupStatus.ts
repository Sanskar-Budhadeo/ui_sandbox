import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { ClinicSetupStatus } from '@/clinic-admin/components/setup-wizard/types';

export const useClinicSetupStatus = (clinicId: string | null) => {
  const { clinic } = useClinic();
  const [status, setStatus] = useState<ClinicSetupStatus>({
    hasBranches: false,
    branchCount: 0,
    hasKiosks: false,
    kioskCount: 0,
    hasStaff: false,
    staffCount: 0,
    hasDoctors: false,
    doctorCount: 0,
    hasSchedules: false,
    scheduleCount: 0,
    hasAdminRoles: false,
    adminCount: 0,
    hasConfiguration: false,
    hasMasters: false,
    procedureTypeCount: 0,
    procedureCount: 0,
    serviceCount: 0,
    medicineCount: 0,
    completionPercentage: 0,
    isComplete: false,
    loading: true,
    fetchError: false,
  });

  const calculateCompletion = useCallback((data: Partial<ClinicSetupStatus>): number => {
    let score = 0;
    const weights = {
      branches: 14,
      owner: 12,
      doctors: 14,
      adminRoles: 6,
      staff: 10,
      kiosks: 6,
      schedules: 10,
      configuration: 14,
      masters: 8,
      patients: 6,
    };

    if (data.branchCount && data.branchCount > 0) score += weights.branches;
    if (data.ownerCount && data.ownerCount > 0) score += weights.owner;
    if (data.doctorCount && data.doctorCount > 0) score += weights.doctors;
    if (data.adminCount && data.adminCount > 1) score += weights.adminRoles; // more than just owner
    if (data.staffCount && data.staffCount > 0) score += weights.staff;
    if (data.kioskCount && data.kioskCount > 0) score += weights.kiosks;
    if (data.scheduleCount && data.scheduleCount > 0) score += weights.schedules;
    if (data.hasConfiguration) score += weights.configuration;
    if (data.hasMasters) score += weights.masters;
    if (data.patientCount && data.patientCount > 0) score += weights.patients;

    return Math.min(100, score);
  }, []);

  const fetchStatus = useCallback(async () => {
    if (!clinicId) {
      setStatus(prev => ({ ...prev, loading: false }));
      return;
    }

    try {
      // Scope services to this clinic's own procedures instead of counting the
      // whole (RLS-heavy) table.
      const { data: clinicProcedureRows } = await supabase
        .from('clinic_procedures')
        .select('id')
        .eq('clinic_id', clinicId);
      const clinicProcedureIds = (clinicProcedureRows || []).map((p) => p.id);

      const [
        branchesResult,
        kiosksResult,
        staffResult,
        doctorsResult,
        schedulesResult,
        adminsResult,
        ownersResult,
        patientsResult,
        procTypesResult,
        servicesResult,
        medicinesResult,
      ] = await Promise.all([
        supabase
          .from('clinic_branches')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId),
        supabase
          .from('kiosk_devices')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId)
          .eq('status', 'active'),
        supabase
          .from('branch_staff')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId)
          .eq('is_active', true),
        supabase
          .from('doctor_profiles')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId),
        supabase
          .from('staff_rosters')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId)
          .eq('is_active', true),
        supabase
          .from('clinic_admins')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId),
        supabase
          .from('clinic_admins')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId)
          .eq('admin_role', 'owner'),
        supabase
          .from('clinic_patient_relationships')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId)
          .is('deleted_at', null),
        supabase
          .from('procedure_types')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId),
        clinicProcedureIds.length
          ? supabase
              .from('procedure_services')
              .select('id', { count: 'exact', head: true })
              .in('procedure_id', clinicProcedureIds)
          : Promise.resolve({ count: 0, error: null } as { count: number; error: null }),
        supabase
          .from('medications')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId),
      ]);

      const branchCount = branchesResult.count || 0;
      const kioskCount = kiosksResult.count || 0;
      const staffCount = staffResult.count || 0;
      const doctorCount = doctorsResult.count || 0;
      const scheduleCount = schedulesResult.count || 0;
      const adminCount = adminsResult.count || 0;
      let ownerCount = ownersResult.count || 0;

      // Fallback check for owner in doctor_profiles if not in clinic_admins
      if (ownerCount === 0) {
        const { count: docOwnerCount } = await supabase
          .from('doctor_profiles')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId)
          .eq('is_clinic_owner', true);
        if (docOwnerCount) ownerCount = docOwnerCount;
      }

      const patientCount = patientsResult.count || 0;
      const procedureTypeCount = procTypesResult.count || 0;
      const procedureCount = clinicProcedureIds.length;

      const serviceCount = servicesResult.count || 0;
      const medicineCount = medicinesResult.count || 0;

      // Read the settings of the clinic being set up (not the signed-in user's
      // own clinic), otherwise Review never reflects what the wizard saved.
      const { data: targetClinic } = await supabase
        .from('clinics')
        .select('settings')
        .eq('id', clinicId)
        .maybeSingle();
      const clinicSettings = (targetClinic?.settings ?? clinic?.settings) as
        | Record<string, any>
        | undefined;
      const hasConfiguration = !!(clinicSettings && Object.keys(clinicSettings).length > 0);
      const hasMasters = (procedureTypeCount + procedureCount + serviceCount + medicineCount) > 0;

      const statusData: Partial<ClinicSetupStatus> = {
        branchCount,
        kioskCount,
        staffCount,
        doctorCount,
        scheduleCount,
        adminCount,
        ownerCount,
        patientCount,
        hasConfiguration,
        hasMasters,
      };

      const completionPercentage = calculateCompletion(statusData);
      const isComplete = branchCount > 0 && doctorCount > 0;

      setStatus({
        hasBranches: branchCount > 0,
        branchCount,
        hasOwner: ownerCount > 0,
        ownerCount,
        hasPatients: patientCount > 0,
        patientCount,
        hasKiosks: kioskCount > 0,
        kioskCount,
        hasStaff: staffCount > 0,
        staffCount,
        hasDoctors: doctorCount > 0,
        doctorCount,
        hasSchedules: scheduleCount > 0,
        scheduleCount,
        hasAdminRoles: adminCount > 1,
        adminCount,
        hasConfiguration,
        hasMasters,
        procedureTypeCount,
        procedureCount,
        serviceCount,
        medicineCount,
        completionPercentage,
        isComplete,
        loading: false,
        fetchError: false,
      });
    } catch (error) {
      console.error('Error fetching clinic setup status:', error);
      setStatus(prev => ({ ...prev, loading: false, fetchError: true }));
    }
  }, [clinicId, clinic?.settings, calculateCompletion]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  // Resume only on genuinely required steps. Optional steps (admin roles,
  // staff, kiosks, schedules) must not drag the wizard backwards, and a failed
  // status read must not send everyone to Doctors.
  const getFirstIncompleteStep = useCallback((): number => {
    if (status.loading || status.fetchError) return 1;
    if (!status.hasBranches) return 2;
    if (!status.hasDoctors) return 3;
    if (!status.hasConfiguration) return 8;
    if (!status.hasMasters) return 9;
    return 10; // Review
  }, [status]);

  return {
    ...status,
    refetch: fetchStatus,
    getFirstIncompleteStep,
  };
};
