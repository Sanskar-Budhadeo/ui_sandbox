import { useState, useEffect, useCallback } from 'react';

interface KioskSession {
  kioskId: string;
  deviceCode: string;
  deviceName: string;
  doctorId: string;
  branchId?: string;
  staffId?: string;
  staffUserId?: string;
  staffName?: string;
  staffRole?: string;
  sessionStart: string;
}

export const useKioskAuth = () => {
  const [kioskSession, setKioskSession] = useState<KioskSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Load kiosk session from localStorage
    const sessionData = localStorage.getItem('kiosk_session');
    if (sessionData) {
      try {
        const session = JSON.parse(sessionData);
        setKioskSession(session);
      } catch (error) {
        console.error('Failed to parse kiosk session:', error);
        localStorage.removeItem('kiosk_session');
      }
    }
    setLoading(false);
  }, []);

  const logoutKiosk = () => {
    localStorage.removeItem('kiosk_session');
    setKioskSession(null);
  };

  const validateKioskSession = useCallback(async () => {
    console.log('validateKioskSession: Starting validation, session:', kioskSession);
    
    if (!kioskSession) {
      console.log('validateKioskSession: No kiosk session found');
      return false;
    }

    // Kiosks stay signed in: inactivity only locks the screen (PIN), it never
    // signs the kiosk out. There is no longer a 24-hour cut-off.

    // If staff is assigned, verify Supabase auth session
    if (kioskSession.staffUserId) {
      const { supabase } = await import('@/integrations/supabase/client');
      let { data: { session }, error } = await supabase.auth.getSession();

      if (error) {
        console.error('validateKioskSession: Error getting auth session:', error);
      }

      // After a long idle (screen off, network drop) the token may simply need
      // refreshing — try that before giving up.
      let definitive = !session;
      if (!session) {
        const refreshed = await supabase.auth.refreshSession();
        session = refreshed.data.session;
        // Offline / slow network: keep the kiosk signed in and try again later.
        const status = (refreshed.error as any)?.status;
        definitive = !session && (!refreshed.error || (status >= 400 && status < 500));
        if (!session && !definitive) return true;
      }

      if (!session && definitive) {
        // Genuinely signed out (e.g. password changed). Only now send to login.
        logoutKiosk();
        return false;
      }

      if (!session) return true;
      if (session.user.id !== kioskSession.staffUserId) {
        console.warn('validateKioskSession: Staff auth session mismatch');
        logoutKiosk();
        return false;
      }
    }

    console.log('validateKioskSession: Validation successful');
    return true;
  }, [kioskSession]);

  return {
    kioskSession,
    loading,
    isAuthenticated: !!kioskSession,
    logoutKiosk,
    validateKioskSession,
  };
};
