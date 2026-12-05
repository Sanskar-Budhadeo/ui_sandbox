import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface StaffRoster {
  id: string;
  clinic_id: string;
  staff_id: string;
  staff_type: 'staff' | 'doctor';
  branch_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_active: boolean;
  effective_from?: string;
  effective_until?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  // Joined data
  branch?: {
    id: string;
    branch_name: string;
    branch_code: string;
  };
  staff_name?: string;
  staff_role?: string;
}

export interface RosterException {
  id: string;
  clinic_id: string;
  roster_id?: string;
  staff_id: string;
  staff_type: 'staff' | 'doctor';
  exception_date: string;
  exception_type: 'leave' | 'holiday' | 'override' | 'extra_shift';
  override_branch_id?: string;
  override_start_time?: string;
  override_end_time?: string;
  reason?: string;
  approved_by?: string;
  approved_at?: string;
  created_at: string;
  // Joined data
  override_branch?: {
    id: string;
    branch_name: string;
  };
}

export interface StaffMember {
  id: string;
  name: string;
  type: 'staff' | 'doctor';
  role?: string;
  email?: string;
}

export function useStaffRoster(clinicId: string | undefined) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch all rosters for clinic
  const rostersQuery = useQuery({
    queryKey: ['staff-rosters', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      
      const { data, error } = await supabase
        .from('staff_rosters')
        .select(`
          *,
          branch:clinic_branches(id, branch_name, branch_code)
        `)
        .eq('clinic_id', clinicId)
        .eq('is_active', true);
      
      if (error) throw error;
      return data as StaffRoster[];
    },
    enabled: !!clinicId,
  });

  // Fetch roster exceptions
  const exceptionsQuery = useQuery({
    queryKey: ['roster-exceptions', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      
      const { data, error } = await supabase
        .from('roster_exceptions')
        .select(`
          *,
          override_branch:clinic_branches(id, branch_name)
        `)
        .eq('clinic_id', clinicId)
        .gte('exception_date', new Date().toISOString().split('T')[0]);
      
      if (error) throw error;
      return data as RosterException[];
    },
    enabled: !!clinicId,
  });

  // Fetch all staff and doctors for clinic
  const staffQuery = useQuery({
    queryKey: ['clinic-staff-doctors', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      
      const staff: StaffMember[] = [];
      
      // Fetch branch staff
      const { data: branchStaff } = await supabase
        .from('branch_staff')
        .select('id, full_name, staff_role, email, branch:clinic_branches!inner(clinic_id)')
        .eq('branch.clinic_id', clinicId)
        .eq('is_active', true);
      
      if (branchStaff) {
        branchStaff
          .filter((s: any) => s.branch?.clinic_id === clinicId)
          .forEach((s: any) => {
            staff.push({
              id: s.id,
              name: s.full_name,
              type: 'staff',
              role: s.staff_role,
              email: s.email,
            });
          });
      }
      
      // Fetch doctors
      const { data: doctors } = await supabase
        .from('doctor_profiles')
        .select('id, user_id, specialization, profiles:user_id(full_name, email)')
        .eq('clinic_id', clinicId);
      
      if (doctors) {
        doctors.forEach((d: any) => {
          staff.push({
            id: d.id,
            name: d.profiles?.full_name || 'Unknown Doctor',
            type: 'doctor',
            role: d.specialization?.[0] || 'Doctor',
            email: d.profiles?.email,
          });
        });
      }
      
      return staff;
    },
    enabled: !!clinicId,
  });

  // Create/Update single roster (by id if present, else insert)
  const upsertRoster = useMutation({
    mutationFn: async (roster: Partial<StaffRoster> & { clinic_id: string; staff_id: string; staff_type: string; branch_id: string; day_of_week: number }) => {
      if (roster.id) {
        const { data, error } = await supabase
          .from('staff_rosters')
          .update({ ...roster, updated_at: new Date().toISOString() } as any)
          .eq('id', roster.id)
          .select()
          .single();
        if (error) throw error;
        return data;
      }
      const { data, error } = await supabase
        .from('staff_rosters')
        .insert({ ...roster, updated_at: new Date().toISOString() } as any)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-rosters', clinicId] });
      toast({ title: 'Roster updated successfully' });
    },
    onError: (error: any) => {
      toast({ title: 'Error updating roster', description: error.message, variant: 'destructive' });
    },
  });

  // Bulk save shifts for one or more weekdays (replaces existing rows for those days)
  const bulkSaveCellShifts = useMutation({
    mutationFn: async (input: {
      clinic_id: string;
      staff_id: string;
      staff_type: 'staff' | 'doctor';
      day_of_weeks: number[];
      shifts: { branch_id: string; start_time: string; end_time: string; shift_label?: string | null }[];
      effective_from?: string | null;
      effective_until?: string | null;
      notes?: string | null;
    }) => {
      // Delete existing rows for these weekdays
      const { error: delErr } = await supabase
        .from('staff_rosters')
        .delete()
        .eq('clinic_id', input.clinic_id)
        .eq('staff_id', input.staff_id)
        .eq('staff_type', input.staff_type)
        .in('day_of_week', input.day_of_weeks);
      if (delErr) throw delErr;

      if (input.shifts.length === 0) return [];

      const rows = input.day_of_weeks.flatMap((dow) =>
        input.shifts.map((s, idx) => ({
          clinic_id: input.clinic_id,
          staff_id: input.staff_id,
          staff_type: input.staff_type,
          branch_id: s.branch_id,
          day_of_week: dow,
          start_time: s.start_time,
          end_time: s.end_time,
          shift_label: s.shift_label ?? (input.shifts.length > 1 ? `Shift ${idx + 1}` : null),
          effective_from: input.effective_from || null,
          effective_until: input.effective_until || null,
          notes: input.notes || null,
          is_active: true,
        }))
      );

      const { data, error } = await supabase.from('staff_rosters').insert(rows).select();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-rosters', clinicId] });
      toast({ title: 'Schedule saved' });
    },
    onError: (error: any) => {
      toast({ title: 'Error saving schedule', description: error.message, variant: 'destructive' });
    },
  });

  // Delete all shifts for a (staff, day_of_week); optionally mark absent for a specific date
  const deleteCellShifts = useMutation({
    mutationFn: async (input: {
      clinic_id: string;
      staff_id: string;
      staff_type: 'staff' | 'doctor';
      day_of_week: number;
      markAbsentDate?: string;
    }) => {
      const { error: delErr } = await supabase
        .from('staff_rosters')
        .delete()
        .eq('clinic_id', input.clinic_id)
        .eq('staff_id', input.staff_id)
        .eq('staff_type', input.staff_type)
        .eq('day_of_week', input.day_of_week);
      if (delErr) throw delErr;

      if (input.markAbsentDate) {
        const { error: excErr } = await supabase.from('roster_exceptions').insert({
          clinic_id: input.clinic_id,
          staff_id: input.staff_id,
          staff_type: input.staff_type,
          exception_date: input.markAbsentDate,
          exception_type: 'leave',
          reason: 'Marked absent',
        });
        if (excErr) throw excErr;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-rosters', clinicId] });
      queryClient.invalidateQueries({ queryKey: ['roster-exceptions', clinicId] });
      toast({ title: 'Schedule removed' });
    },
    onError: (error: any) => {
      toast({ title: 'Error removing schedule', description: error.message, variant: 'destructive' });
    },
  });

  // Delete roster
  const deleteRoster = useMutation({
    mutationFn: async (rosterId: string) => {
      const { error } = await supabase
        .from('staff_rosters')
        .delete()
        .eq('id', rosterId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-rosters', clinicId] });
      toast({ title: 'Roster removed' });
    },
  });

  // Add exception
  const addException = useMutation({
    mutationFn: async (exception: Partial<RosterException> & { clinic_id: string; staff_id: string; staff_type: string; exception_date: string; exception_type: string }) => {
      const { data, error } = await supabase
        .from('roster_exceptions')
        .insert(exception as any)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roster-exceptions', clinicId] });
      toast({ title: 'Exception added' });
    },
    onError: (error: any) => {
      toast({ title: 'Error adding exception', description: error.message, variant: 'destructive' });
    },
  });

  // Delete exception
  const deleteException = useMutation({
    mutationFn: async (exceptionId: string) => {
      const { error } = await supabase
        .from('roster_exceptions')
        .delete()
        .eq('id', exceptionId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roster-exceptions', clinicId] });
      toast({ title: 'Exception removed' });
    },
  });

  return {
    rosters: rostersQuery.data || [],
    exceptions: exceptionsQuery.data || [],
    staff: staffQuery.data || [],
    isLoading: rostersQuery.isLoading || staffQuery.isLoading,
    upsertRoster,
    bulkSaveCellShifts,
    deleteCellShifts,
    deleteRoster,
    addException,
    deleteException,
  };
}
