import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useStaffRoster } from '@/hooks/useStaffRoster';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { UserListPanel, UnifiedUser } from '../components/user-management/UserListPanel';
import { UserDetailPanel } from '../components/user-management/UserDetailPanel';

export default function UnifiedUserManagement() {
  const { clinicId } = useClinicAdminAuth();
  const [selectedUser, setSelectedUser] = useState<UnifiedUser | null>(null);
  const rosterData = useStaffRoster(clinicId || undefined);

  // Fetch branch staff
  const staffQuery = useQuery({
    queryKey: ['unified-staff', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('branch_staff')
        .select('*, branch:clinic_branches!inner(id, branch_name, clinic_id)')
        .eq('branch.clinic_id', clinicId)
        .eq('is_active', true);
      if (error) throw error;
      return (data || []).filter((s: any) => s.branch?.clinic_id === clinicId);
    },
    enabled: !!clinicId,
  });

  // Fetch doctors (fetch profiles separately to avoid join-related RLS issues hiding rows)
  const doctorsQuery = useQuery({
    queryKey: ['unified-doctors', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data: docs, error } = await supabase
        .from('doctor_profiles')
        .select('*')
        .eq('clinic_id', clinicId);
      if (error) throw error;
      const userIds = (docs || []).map((d: any) => d.user_id).filter(Boolean);
      let profileMap = new Map<string, any>();
      if (userIds.length) {
        const { data: profs } = await supabase
          .from('profiles')
          .select('id, full_name, email, phone, avatar_url')
          .in('id', userIds);
        profileMap = new Map((profs || []).map((p: any) => [p.id, p]));
      }
      return (docs || []).map((d: any) => ({ ...d, profiles: profileMap.get(d.user_id) || null }));
    },
    enabled: !!clinicId,
  });

  // Merge into unified list
  const users: UnifiedUser[] = [
    ...(doctorsQuery.data || []).map((d: any) => ({
      id: d.id,
      user_id: d.user_id,
      full_name: d.profiles?.full_name || 'Unknown Doctor',
      email: d.profiles?.email || '',
      phone: d.profiles?.phone || d.phone || null,
      type: 'doctor' as const,
      role_label: d.is_verified === false ? 'Doctor (Pending verification)' : (d.specialization?.[0] || 'Doctor'),
      specialty: d.specialization?.join(', '),
      branch_name: undefined,
      is_active: true,
      avatar_url: d.profiles?.avatar_url || null,
      raw: d,
    })),
    ...(staffQuery.data || []).map((s: any) => ({
      id: s.id,
      user_id: s.user_id,
      full_name: s.full_name,
      email: s.email || '',
      phone: s.phone || null,
      type: 'staff' as const,
      role_label: s.staff_role || 'Staff',
      branch_name: s.branch?.branch_name,
      is_active: s.is_active,
      avatar_url: null,
      raw: s,
    })),
  ];

  const isLoading = staffQuery.isLoading || doctorsQuery.isLoading;

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" asChild>
          <Link to="/clinic-admin/role-permissions">Role Permissions Matrix</Link>
        </Button>
      </div>
      <div className="flex h-[calc(100vh-10rem)] gap-0 border rounded-lg overflow-hidden bg-background">
        <UserListPanel
          users={users}
          isLoading={isLoading}
          selectedUser={selectedUser}
          onSelectUser={setSelectedUser}
        />
        <UserDetailPanel
          user={selectedUser}
          clinicId={clinicId}
          rosterData={rosterData}
        />
      </div>
    </div>
  );
}
