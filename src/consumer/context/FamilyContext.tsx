import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/consumer/hooks/useAuth';

export interface FamilyMember {
  patientId: string;
  fullName: string;
  relationship: string;
  isSelf: boolean;
  avatarUrl?: string | null;
}

interface FamilyContextValue {
  members: FamilyMember[];
  activePatientId: string | null;
  activeMember: FamilyMember | null;
  isViewingDependent: boolean;
  setActivePatientId: (id: string) => void;
  refetchMembers: () => void;
}

const STORAGE_KEY = 'medikno.activePatientId';

const FamilyContext = createContext<FamilyContextValue>({
  members: [],
  activePatientId: null,
  activeMember: null,
  isViewingDependent: false,
  setActivePatientId: () => {},
  refetchMembers: () => {},
});

export const FamilyProvider = ({ children }: { children: React.ReactNode }) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);

  const { data: links, refetch } = useQuery({
    queryKey: ['family-members', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('patient_family_members')
        .select('related_patient_id, relationship')
        .eq('primary_patient_id', user!.id);
      if (error) throw error;

      const ids = (data ?? []).map((r: any) => r.related_patient_id);
      if (!ids.length) return [] as FamilyMember[];

      const { data: profs } = await supabase
        .from('profiles')
        .select('id, full_name, avatar_url')
        .in('id', ids);
      const nameMap = new Map((profs ?? []).map((p: any) => [p.id, p.full_name]));
      const avatarMap = new Map((profs ?? []).map((p: any) => [p.id, p.avatar_url]));

      return (data ?? []).map((r: any) => ({
        patientId: r.related_patient_id,
        fullName: nameMap.get(r.related_patient_id) ?? 'Family member',
        relationship: r.relationship ?? 'family',
        isSelf: false,
        avatarUrl: avatarMap.get(r.related_patient_id) ?? null,
      })) as FamilyMember[];
    },
    enabled: !!user?.id,
  });

  const { data: selfProfile } = useQuery({
    queryKey: ['self-profile-name', user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('profiles')
        .select('full_name, avatar_url')
        .eq('id', user!.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user?.id,
  });

  const members = useMemo<FamilyMember[]>(() => {
    if (!user?.id) return [];
    return [
      {
        patientId: user.id,
        fullName: selfProfile?.full_name || 'Me',
        relationship: 'self',
        isSelf: true,
        avatarUrl: (selfProfile as any)?.avatar_url ?? null,
      },
      ...(links ?? []),
    ];
  }, [user?.id, selfProfile, links]);

  // Restore / validate the stored selection
  useEffect(() => {
    if (!user?.id) {
      setActiveId(null);
      return;
    }
    const stored = localStorage.getItem(STORAGE_KEY);
    const valid = stored && members.some(m => m.patientId === stored);
    setActiveId(valid ? stored! : user.id);
  }, [user?.id, members]);

  const setActivePatientId = (id: string) => {
    localStorage.setItem(STORAGE_KEY, id);
    setActiveId(id);
    // Any patient-scoped query should refetch under the new identity
    queryClient.invalidateQueries();
  };

  const activePatientId = activeId ?? user?.id ?? null;
  const activeMember = members.find(m => m.patientId === activePatientId) ?? null;

  return (
    <FamilyContext.Provider
      value={{
        members,
        activePatientId,
        activeMember,
        isViewingDependent: !!activePatientId && !!user?.id && activePatientId !== user.id,
        setActivePatientId,
        refetchMembers: () => void refetch(),
      }}
    >
      {children}
    </FamilyContext.Provider>
  );
};

export const useFamily = () => useContext(FamilyContext);
