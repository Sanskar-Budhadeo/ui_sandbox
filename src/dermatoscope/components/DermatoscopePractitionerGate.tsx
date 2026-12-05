import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/shared/hooks/useDoctorAuth';
import { useActivePractitioner } from '@/contexts/ActivePractitionerContext';
import { PractitionerLockOverlay } from '@/components/practitioner/PractitionerLockOverlay';

/**
 * Dermatoscope devices are often shared: one clinic email signs in once, then
 * each doctor picks their profile and unlocks with their own PIN. After
 * inactivity the device locks (PIN again) instead of signing out.
 */
export const DermatoscopePractitionerGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, doctorProfile } = useDoctorAuth();
  const { activePractitioner, lock } = useActivePractitioner();
  const [clinicId, setClinicId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const resolve = async () => {
      const direct = (doctorProfile as any)?.clinic_id as string | undefined;
      if (direct) { setClinicId(direct); return; }
      if (!user?.id) return;
      const { data: ca } = await supabase
        .from('clinic_admins')
        .select('clinic_id')
        .eq('user_id', user.id)
        .limit(1)
        .maybeSingle();
      if (alive && (ca as any)?.clinic_id) { setClinicId((ca as any).clinic_id); return; }
      const { data: rpc } = await supabase.rpc('current_user_clinic_id' as any);
      if (alive && typeof rpc === 'string') setClinicId(rpc);
    };
    resolve();
    return () => { alive = false; };
  }, [user?.id, doctorProfile]);

  // Ask who is using the scope as soon as the app opens.
  useEffect(() => {
    if (!activePractitioner) lock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      {children}
      <PractitionerLockOverlay clinicId={clinicId} />
    </>
  );
};

export default DermatoscopePractitionerGate;
