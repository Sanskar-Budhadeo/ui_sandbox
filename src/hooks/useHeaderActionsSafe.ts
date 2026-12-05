import { useContext } from 'react';
import { DoctorHeaderActionsContext } from '@/doctor/components/layout/DoctorLayout';
import { StaffHeaderActionsContext } from '@/staff/components/StaffLayout';
import { useClinicAdminHeaderActions } from '@/clinic-admin/hooks/useClinicAdminHeaderActions';

/**
 * A portal-agnostic header actions hook.
 * Works in Doctor, Clinic Admin, and Staff layouts by detecting which context is available.
 * Falls back to no-ops if no context is available.
 */
export const useHeaderActionsSafe = () => {
  const doctorContext = useContext(DoctorHeaderActionsContext);
  const staffContext = useContext(StaffHeaderActionsContext);
  const clinicAdminContext = useClinicAdminHeaderActions();

  const hasDoctorContext = doctorContext.setActions !== undefined && 
    doctorContext.setActions.toString() !== '() => {}';

  const hasStaffContext = staffContext.setActions !== undefined &&
    staffContext.setActions.toString() !== '() => {}';

  const hasClinicAdminContext = clinicAdminContext.setActions !== undefined &&
    clinicAdminContext.setActions.toString() !== '() => {}';

  if (hasDoctorContext) {
    return {
      setActions: doctorContext.setActions,
      clearActions: doctorContext.clearActions,
    };
  }

  if (hasStaffContext) {
    return {
      setActions: staffContext.setActions,
      clearActions: staffContext.clearActions,
    };
  }

  if (hasClinicAdminContext) {
    return {
      setActions: clinicAdminContext.setActions,
      clearActions: clinicAdminContext.clearActions,
    };
  }

  return {
    setActions: (_node: React.ReactNode) => {},
    clearActions: () => {},
  };
};
