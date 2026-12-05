import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export const WALK_INS_QUERY_KEY = 'staff-walk-ins';

export type WalkInStatus = 'new' | 'contacted' | 'booked' | 'converted' | 'closed';

export interface WalkIn {
  id: string;
  clinic_id: string | null;
  branch_id: string | null;
  full_name: string;
  phone: string | null;
  email: string | null;
  gender: string | null;
  date_of_birth: string | null;
  purpose: string | null;
  interested_services: string[] | null;
  source: string | null;
  notes: string | null;
  status: WalkInStatus;
  converted_patient_id: string | null;
  appointment_id: string | null;
  booked_at: string | null;
  first_contact_at: string | null;
  converted_at: string | null;
  created_at: string;
}

export const WALK_IN_STAGES: { status: WalkInStatus; label: string }[] = [
  { status: 'new', label: 'Waiting' },
  { status: 'contacted', label: 'Contacted' },
  { status: 'booked', label: 'Booked' },
  { status: 'converted', label: 'Registered' },
  { status: 'closed', label: 'Closed' },
];

interface UseWalkInsOptions {
  clinicId?: string | null;
  branchId?: string | null;
  /** How many days back to include. Defaults to 14. */
  days?: number;
  enabled?: boolean;
}

export const useWalkIns = ({ clinicId, branchId, days = 14, enabled = true }: UseWalkInsOptions) => {
  const queryClient = useQueryClient();

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: [WALK_INS_QUERY_KEY] });
  }, [queryClient]);

  const query = useQuery({
    queryKey: [WALK_INS_QUERY_KEY, clinicId ?? null, branchId ?? null, days],
    enabled: enabled && !!clinicId,
    staleTime: 30_000,
    queryFn: async (): Promise<WalkIn[]> => {
      const since = new Date();
      since.setDate(since.getDate() - days);

      let q = supabase
        .from('patient_enquiries')
        .select(
          'id, clinic_id, branch_id, full_name, phone, email, gender, date_of_birth, purpose, interested_services, source, notes, status, converted_patient_id, appointment_id, booked_at, first_contact_at, converted_at, created_at'
        )
        .eq('clinic_id', clinicId!)
        .gte('created_at', since.toISOString())
        .order('created_at', { ascending: false })
        .limit(300);

      if (branchId && branchId !== 'all') q = q.eq('branch_id', branchId);

      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as unknown as WalkIn[];
    },
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: WalkInStatus; notes?: string }) => {
      const { error } = await supabase
        .from('patient_enquiries')
        .update({
          status,
          ...(status === 'contacted' ? { first_contact_at: new Date().toISOString() } : {}),
          ...(notes !== undefined ? { notes } : {}),
        })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => invalidate(),
    onError: (err: any) => toast.error(err?.message || 'Could not update walk-in'),
  });

  const markBooked = useMutation({
    mutationFn: async ({ id, appointmentId }: { id: string; appointmentId?: string | null }) => {
      const { error } = await supabase
        .from('patient_enquiries')
        .update({
          status: 'booked',
          booked_at: new Date().toISOString(),
          ...(appointmentId ? { appointment_id: appointmentId } : {}),
        })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => invalidate(),
    onError: (err: any) => toast.error(err?.message || 'Could not mark as booked'),
  });

  const registerWalkIn = useMutation({
    mutationFn: async ({ walkIn, gender, dateOfBirth }: { walkIn: WalkIn; gender?: string; dateOfBirth?: string }) => {
      if (!walkIn.full_name?.trim() || !walkIn.phone?.trim()) {
        throw new Error('Name and phone are required to register a patient');
      }
      const { data: doctors } = await supabase
        .from('doctor_profiles')
        .select('user_id')
        .eq('clinic_id', walkIn.clinic_id!)
        .limit(1);
      const doctorId = doctors?.[0]?.user_id;
      if (!doctorId) throw new Error('No doctor found for this clinic');

      const { data: regResult, error: regError } = await supabase.functions.invoke('kiosk-patient-register', {
        body: {
          action_type: 'register_new',
          doctor_id: doctorId,
          branch_id: walkIn.branch_id || undefined,
          source: 'walk_in_conversion',
          patient_data: {
            full_name: walkIn.full_name,
            phone: walkIn.phone,
            email: walkIn.email || undefined,
            gender: gender || walkIn.gender || undefined,
            birth_date: dateOfBirth || walkIn.date_of_birth || undefined,
          },
        },
      });
      if (regError) throw regError;

      const patientId = regResult?.patient_id || regResult?.user_id || regResult?.patient?.id;
      if (!patientId) throw new Error('Registration did not return a patient');

      const { error } = await supabase
        .from('patient_enquiries')
        .update({
          status: 'converted',
          converted_patient_id: patientId,
          converted_at: new Date().toISOString(),
        })
        .eq('id', walkIn.id);
      if (error) throw error;

      return patientId as string;
    },
    onSuccess: () => {
      invalidate();
      toast.success('Patient registered');
    },
    onError: (err: any) => toast.error(err?.message || 'Registration failed'),
  });

  return {
    walkIns: query.data || [],
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    refetch: query.refetch,
    setStatus,
    markBooked,
    registerWalkIn,
  };
};
