import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/shared/hooks';

interface GPProfile {
  id: string;
  user_id: string;
  full_name: string;
  medical_license_number: string | null;
  specialization: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  is_verified: boolean;
  is_active: boolean;
}

export const useGPAuth = () => {
  const { user, loading: authLoading } = useAuth();
  const [isGP, setIsGP] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [gpProfile, setGPProfile] = useState<GPProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    
    if (!user) {
      setIsGP(false);
      setIsAdmin(false);
      setGPProfile(null);
      setLoading(false);
      return;
    }

    const checkGPStatus = async () => {
      try {
        const { data: isGPResult } = await supabase.rpc('is_gp', { p_user_id: user.id });
        
        if (isGPResult) {
          setIsGP(true);
          const { data: profile } = await supabase
            .from('gp_profiles')
            .select('*')
            .eq('user_id', user.id)
            .single();
          setGPProfile(profile as GPProfile | null);
        } else {
          // Not a GP — check if admin
          const { data: adminRow } = await supabase
            .from('admin_users')
            .select('user_id')
            .eq('user_id', user.id)
            .maybeSingle();

          if (adminRow) {
            setIsAdmin(true);
            setIsGP(true);
            const { data: profile } = await supabase
              .from('profiles')
              .select('full_name, email')
              .eq('id', user.id)
              .maybeSingle();

            setGPProfile({
              id: `virtual-gp-${user.id}`,
              user_id: user.id,
              full_name: (profile as any)?.full_name || 'Administrator',
              medical_license_number: null,
              specialization: 'Administrator',
              phone: null,
              email: (profile as any)?.email || user.email || null,
              address: null,
              is_verified: true,
              is_active: true,
            });
          } else {
            // Fallback: check clinic_admins
            const { data: clinicAdminRow } = await supabase
              .from('clinic_admins')
              .select('clinic_id')
              .eq('user_id', user.id)
              .maybeSingle();

            if (clinicAdminRow) {
              setIsAdmin(true);
              setIsGP(true);
              const { data: profile } = await supabase
                .from('profiles')
                .select('full_name, email')
                .eq('id', user.id)
                .maybeSingle();

              setGPProfile({
                id: `virtual-gp-${user.id}`,
                user_id: user.id,
                full_name: (profile as any)?.full_name || 'Clinic Administrator',
                medical_license_number: null,
                specialization: 'Clinic Administrator',
                phone: null,
                email: (profile as any)?.email || user.email || null,
                address: null,
                is_verified: true,
                is_active: true,
              });
            }
          }
        }
      } catch (error) {
        console.error('Error checking GP status:', error);
      } finally {
        setLoading(false);
      }
    };

    checkGPStatus();
  }, [user?.id, authLoading]);

  return { user, isGP, isAdmin, gpProfile, loading };
};
