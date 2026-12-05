import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useActivePractitioner } from '@/contexts/ActivePractitionerContext';
import { PractitionerLockOverlay } from '@/components/practitioner/PractitionerLockOverlay';

/**
 * Reception kiosks sign in once with the shared clinic account; each receptionist
 * then identifies themselves with their own 4-digit PIN so check-ins are
 * attributed to the right person.
 */
export const KioskPractitionerGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { activePractitioner, lock } = useActivePractitioner();
  const [clinicId, setClinicId] = useState<string | null>(null);

  useEffect(() => {
    const resolveClinic = async () => {
      try {
        const raw = localStorage.getItem('kiosk_session');
        const session = raw ? JSON.parse(raw) : null;
        if (session?.clinicId) {
          setClinicId(session.clinicId);
          return;
        }
        if (session?.branchId) {
          const { data } = await supabase
            .from('clinic_branches')
            .select('clinic_id')
            .eq('id', session.branchId)
            .maybeSingle();
          if (data?.clinic_id) setClinicId(data.clinic_id);
        }
      } catch {
        /* no kiosk session yet */
      }
    };
    resolveClinic();
  }, []);

  // Ask who is at the desk as soon as the kiosk opens.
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

export default KioskPractitionerGate;
