import React, { createContext, useContext, useEffect, useState } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { useGreenApiVoip } from '@/hooks/useGreenApiVoip';
import { IncomingCallToast, WhatsAppCallModal } from '@/components/voip';
import { supabase } from '@/integrations/supabase/client';
import type { CallInfo, CallState } from '@/lib/green-api-calls';
import { useAuth } from '@/contexts/AuthContext';

interface WhatsAppVoipContextValue {
  callState: CallState;
  callInfo: CallInfo | null;
  duration: number;
  isMuted: boolean;
  callsEnabled: boolean;
  isConfigured: boolean;
  dial: (phone: string, patientName?: string) => Promise<void>;
  accept: () => Promise<void>;
  reject: () => Promise<void>;
  hangUp: () => Promise<void>;
  toggleMute: () => void;
}

const WhatsAppVoipContext = createContext<WhatsAppVoipContextValue | null>(null);

export const WhatsAppVoipProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { clinic } = useClinic();
  const { session, loading: authLoading } = useAuth();
  const [config, setConfig] = useState<{
    instance_id: string | null;
    api_token: string | null;
    api_url: string | null;
    calls_enabled: boolean;
  }>({
    instance_id: null,
    api_token: null,
    api_url: null,
    calls_enabled: false,
  });

  useEffect(() => {
    let cancelled = false;
    if (!clinic?.id || authLoading || !session?.access_token) {
      setConfig({ instance_id: null, api_token: null, api_url: null, calls_enabled: false });
      return;
    }

    const fetchConfig = async () => {
      setConfig({ instance_id: null, api_token: null, api_url: null, calls_enabled: false });
      try {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (cancelled || sessionError || !sessionData.session?.access_token) return;
        let activeSession = sessionData.session;
        if (activeSession.expires_at && activeSession.expires_at <= Date.now() / 1000 + 30) {
          const refreshed = await supabase.auth.refreshSession();
          if (cancelled || refreshed.error || !refreshed.data.session?.access_token) return;
          activeSession = refreshed.data.session;
        }
        const invokeConfig = (token: string) => supabase.functions.invoke(
          `clinic-whatsapp-calls-config?clinic_id=${encodeURIComponent(clinic.id)}`,
          { method: 'GET', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } },
        );
        let { data, error } = await invokeConfig(activeSession.access_token);
        // A revoked/expired access token gets one refresh, never an unbounded retry.
        if (!cancelled && error?.context?.status === 401) {
          const refreshed = await supabase.auth.refreshSession();
          if (cancelled || refreshed.error || !refreshed.data.session?.access_token) return;
          ({ data, error } = await invokeConfig(refreshed.data.session.access_token));
        }

        if (error || !data) {
          return;
        }

        if (!cancelled && data?.configured && data?.calls_enabled) {
          setConfig({
            instance_id: data.instance_id,
            api_token: data.api_token,
            api_url: data.api_url || 'https://api.green-api.com',
            calls_enabled: true,
          });
        }
      } catch (err) {
        console.warn('VoIP config load notice:', err);
      }
    };

    fetchConfig();
    return () => {
      cancelled = true;
    };
  }, [clinic?.id, authLoading, session?.access_token]);

  const voip = useGreenApiVoip({
    idInstance: config.calls_enabled ? config.instance_id : null,
    apiToken: config.calls_enabled ? config.api_token : null,
    apiUrl: config.api_url,
    clinicId: clinic?.id,
  });

  const value: WhatsAppVoipContextValue = {
    ...voip,
    callsEnabled: config.calls_enabled,
    isConfigured: Boolean(config.instance_id && config.api_token),
  };

  return (
    <WhatsAppVoipContext.Provider value={value}>
      {children}
      {config.calls_enabled && (
        <>
          <IncomingCallToast
            callState={voip.callState}
            callInfo={voip.callInfo}
            onAccept={voip.accept}
            onReject={voip.reject}
          />
          <WhatsAppCallModal
            callState={voip.callState}
            callInfo={voip.callInfo}
            duration={voip.duration}
            isMuted={voip.isMuted}
            onToggleMute={voip.toggleMute}
            onHangUp={voip.hangUp}
          />
        </>
      )}
    </WhatsAppVoipContext.Provider>
  );
};

export const useWhatsAppVoip = (): WhatsAppVoipContextValue => {
  const ctx = useContext(WhatsAppVoipContext);
  if (!ctx) {
    return {
      callState: 'idle',
      callInfo: null,
      duration: 0,
      isMuted: false,
      callsEnabled: false,
      isConfigured: false,
      dial: async () => {},
      accept: async () => {},
      reject: async () => {},
      hangUp: async () => {},
      toggleMute: () => {},
    };
  }
  return ctx;
};

