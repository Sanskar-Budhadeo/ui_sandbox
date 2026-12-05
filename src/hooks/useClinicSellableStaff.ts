/**
 * useClinicSellableStaff — unified staff directory for pickers.
 * Returns every clinic member that can sell or perform work:
 *  - doctors (doctor_profiles + their profile)
 *  - staff (staff_members)
 *  - clinic admins (clinic_admins + profile)
 *
 * De-duplicated by user_id. Each entry exposes role flags so callers can
 * filter to doctors-only, therapists-only, or all.
 */
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { isTherapistRole } from '@/lib/booking/therapistOptions';

export interface SellableStaff {
  user_id: string;
  name: string;
  role: string;          // doctor | therapist | nurse | front_desk | admin | other
  is_doctor: boolean;
  is_therapist: boolean;
  email?: string | null;
}

export function useClinicSellableStaff(clinicId?: string | null) {
  return useQuery({
    queryKey: ['clinic-sellable-staff', clinicId],
    enabled: !!clinicId,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<SellableStaff[]> => {
      const sb: any = supabase;
      const branchesRes = await Promise.resolve(sb.from('clinic_branches').select('id, doctor_id').eq('clinic_id', clinicId)).catch(() => ({ data: [] }));
      const branchList = (branchesRes.data || []) as any[];
      const branchIds = branchList.map((b) => b.id).filter(Boolean);

      const branchStaffPromise = branchIds.length > 0
        ? Promise.resolve(
            sb.from('branch_staff')
              .select('user_id, full_name, email, staff_role, is_active')
              .or(`clinic_id.eq.${clinicId},branch_id.in.(${branchIds.join(',')})`)
          ).catch(() => ({ data: [] }))
        : Promise.resolve(
            sb.from('branch_staff')
              .select('user_id, full_name, email, staff_role, is_active')
              .eq('clinic_id', clinicId)
          ).catch(() => ({ data: [] }));

      const [dps, staffMembers, admins, branchStaff, rpcStaff, calProviders] = await Promise.all([
        Promise.resolve(sb.from('doctor_profiles').select('user_id, specialization').eq('clinic_id', clinicId)).catch(() => ({ data: [] })),
        Promise.resolve(sb.from('staff_members').select('user_id, full_name, email, role').eq('clinic_id', clinicId)).catch(() => ({ data: [] })),
        Promise.resolve(sb.from('clinic_admins').select('user_id').eq('clinic_id', clinicId)).catch(() => ({ data: [] })),
        branchStaffPromise,
        Promise.resolve(sb.rpc('get_calendar_branch_staff', { _clinic_id: clinicId })).catch(() => ({ data: [] })),
        Promise.resolve(sb.rpc('get_calendar_providers', { _clinic_id: clinicId })).catch(() => ({ data: [] })),
      ]);

      const seenStaffUsers = new Set<string>();
      const combinedStaffList: { user_id: string; full_name?: string; email?: string; role?: string }[] = [];

      (staffMembers.data || []).forEach((r: any) => {
        if (r.user_id && !seenStaffUsers.has(r.user_id)) {
          seenStaffUsers.add(r.user_id);
          combinedStaffList.push({ user_id: r.user_id, full_name: r.full_name, email: r.email, role: r.role });
        }
      });

      ((branchStaff.data || []) as any[])
        .filter((r) => r.user_id && r.is_active !== false)
        .forEach((r) => {
          if (!seenStaffUsers.has(r.user_id)) {
            seenStaffUsers.add(r.user_id);
            combinedStaffList.push({ user_id: r.user_id, full_name: r.full_name, email: r.email, role: r.staff_role });
          }
        });

      ((rpcStaff.data || []) as any[])
        .filter((r) => r.user_id)
        .forEach((r) => {
          if (!seenStaffUsers.has(r.user_id)) {
            seenStaffUsers.add(r.user_id);
            combinedStaffList.push({ user_id: r.user_id, full_name: r.full_name, role: r.staff_role });
          }
        });

      const staff = { data: combinedStaffList };

      // Map provider names from calendar RPC as fallback for doctors when profile reads are restricted
      const calProviderMap = new Map<string, string>();
      ((calProviders.data || []) as any[]).forEach((cp: any) => {
        if (cp.id) {
          if (cp.full_name) calProviderMap.set(cp.id, cp.full_name);
        }
      });

      const ids = new Set<string>();
      dps.data?.forEach((r: any) => r.user_id && ids.add(r.user_id));
      staff.data.forEach((r: any) => r.user_id && ids.add(r.user_id));
      admins.data?.forEach((r: any) => r.user_id && ids.add(r.user_id));
      branchList.forEach((b: any) => b.doctor_id && ids.add(b.doctor_id));
      ((calProviders.data || []) as any[]).forEach((cp: any) => cp.id && ids.add(cp.id));

      const idList = Array.from(ids);
      if (idList.length === 0) return [];

      const { data: profiles } = await Promise.resolve(
        supabase
          .from('profiles')
          .select('id, full_name, email')
          .in('id', idList)
      ).catch(() => ({ data: [] }));

      const profileMap = new Map<string, any>();
      profiles?.forEach((p: any) => profileMap.set(p.id, p));

      const doctorIds = new Set<string>();
      dps.data?.forEach((r: any) => r.user_id && doctorIds.add(r.user_id));
      ((calProviders.data || []) as any[]).forEach((cp: any) => cp.id && doctorIds.add(cp.id));

      const staffMap = new Map<string, any>();
      staff.data?.forEach((r: any) => staffMap.set(r.user_id, r));
      const adminIds = new Set(admins.data?.map((r: any) => r.user_id) || []);

      const result: SellableStaff[] = idList.map((uid) => {
        const p = profileMap.get(uid);
        const s = staffMap.get(uid);
        const isDoctor = doctorIds.has(uid);
        const role = isDoctor ? 'doctor'
          : (s?.role || (adminIds.has(uid) ? 'admin' : 'other')).toLowerCase().trim();
        const isTherapist = !isDoctor && isTherapistRole(role);

        const rawName = p?.full_name?.trim() || calProviderMap.get(uid)?.trim() || s?.full_name?.trim() || p?.email?.split('@')[0] || `User ••${uid.slice(-4)}`;
        const name = isDoctor && !rawName.toLowerCase().startsWith('dr') ? `Dr. ${rawName}` : rawName;

        return {
          user_id: uid,
          name,
          role,
          is_doctor: isDoctor,
          is_therapist: isTherapist,
          email: p?.email || s?.email || null,
        };
      });

      return result.sort((a, b) => a.name.localeCompare(b.name));
    },
  });
}
