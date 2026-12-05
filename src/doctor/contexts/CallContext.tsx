import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface CallState {
  isActive: boolean;
  isConnecting: boolean;
  isMuted: boolean;
  callStatus: 'idle' | 'connecting' | 'ringing' | 'in-progress' | 'completed' | 'failed' | 'busy' | 'no-answer';
  callDuration: number;
  patientName: string;
  patientPhone: string;
  patientId?: string;
  callSid?: string;
}

interface CallContextType {
  callState: CallState;
  makeCall: (phone: string, patientName: string, patientId?: string) => Promise<void>;
  endCall: () => void;
  toggleMute: () => void;
}

const initialCallState: CallState = {
  isActive: false,
  isConnecting: false,
  isMuted: false,
  callStatus: 'idle',
  callDuration: 0,
  patientName: '',
  patientPhone: '',
};

const CallContext = createContext<CallContextType>({
  callState: initialCallState,
  makeCall: async () => {},
  endCall: () => {},
  toggleMute: () => {},
});

export const useCall = () => useContext(CallContext);

export const CallProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [callState, setCallState] = useState<CallState>(initialCallState);
  const deviceRef = useRef<any>(null);
  const activeCallRef = useRef<any>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const callStartTimeRef = useRef<Date | null>(null);

  const startTimer = useCallback(() => {
    callStartTimeRef.current = new Date();
    timerRef.current = setInterval(() => {
      if (callStartTimeRef.current) {
        const elapsed = Math.floor((Date.now() - callStartTimeRef.current.getTime()) / 1000);
        setCallState(prev => ({ ...prev, callDuration: elapsed }));
      }
    }, 1000);
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const logCall = useCallback(async (
    status: string, 
    duration: number, 
    patientPhone: string, 
    patientId?: string, 
    callSid?: string
  ) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('doctor_profiles')
        .select('clinic_id')
        .eq('user_id', user.id)
        .single();

      if (!profile?.clinic_id) return;

      await supabase.from('call_logs').insert({
        clinic_id: profile.clinic_id,
        doctor_id: user.id,
        patient_id: patientId || null,
        patient_phone: patientPhone,
        call_sid: callSid || null,
        call_status: status,
        call_duration: duration,
        call_direction: 'outbound',
        ended_at: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Failed to log call:', err);
    }
  }, []);

  const makeCall = useCallback(async (phone: string, patientName: string, patientId?: string) => {
    if (callState.isActive || callState.isConnecting) {
      toast.error('A call is already in progress');
      return;
    }

    setCallState({
      ...initialCallState,
      isConnecting: true,
      callStatus: 'connecting',
      patientName,
      patientPhone: phone,
      patientId,
    });

    try {
      // Get Twilio access token
      const { data: tokenData, error: tokenError } = await supabase.functions.invoke('twilio-voice-token');

      if (tokenError || !tokenData?.token) {
        throw new Error(tokenData?.error || tokenError?.message || 'Failed to get voice token');
      }

      // Dynamically import Twilio Voice SDK
      const { Device } = await import('@twilio/voice-sdk');

      const device = new Device(tokenData.token, {
        logLevel: 1,
      } as any);

      deviceRef.current = device;

      await device.register();

      // Make the call
      const call = await device.connect({
        params: {
          To: phone,
          From: tokenData.callerNumber || '',
        },
      });

      activeCallRef.current = call;

      setCallState(prev => ({
        ...prev,
        isConnecting: false,
        isActive: true,
        callStatus: 'ringing',
      }));

      call.on('accept', () => {
        setCallState(prev => ({ ...prev, callStatus: 'in-progress' }));
        startTimer();
      });

      call.on('ringing', () => {
        setCallState(prev => ({ ...prev, callStatus: 'ringing' }));
      });

      call.on('disconnect', () => {
        const duration = callStartTimeRef.current
          ? Math.floor((Date.now() - callStartTimeRef.current.getTime()) / 1000)
          : 0;
        
        stopTimer();
        logCall('completed', duration, phone, patientId, call.parameters?.CallSid);
        
        setCallState({
          ...initialCallState,
          callStatus: 'completed',
        });
        
        // Reset to idle after a moment
        setTimeout(() => setCallState(initialCallState), 2000);
        
        device.destroy();
        deviceRef.current = null;
        activeCallRef.current = null;
      });

      call.on('cancel', () => {
        stopTimer();
        logCall('failed', 0, phone, patientId);
        setCallState(initialCallState);
        device.destroy();
        deviceRef.current = null;
        activeCallRef.current = null;
      });

      call.on('error', (error: any) => {
        console.error('Call error:', error);
        stopTimer();
        logCall('failed', 0, phone, patientId);
        toast.error('Call failed: ' + (error.message || 'Unknown error'));
        setCallState(initialCallState);
        device.destroy();
        deviceRef.current = null;
        activeCallRef.current = null;
      });

    } catch (error: any) {
      console.error('Failed to initiate call:', error);
      toast.error(error.message || 'Failed to start call');
      setCallState(initialCallState);
      
      if (deviceRef.current) {
        deviceRef.current.destroy();
        deviceRef.current = null;
      }
    }
  }, [callState.isActive, callState.isConnecting, startTimer, stopTimer, logCall]);

  const endCall = useCallback(() => {
    if (activeCallRef.current) {
      activeCallRef.current.disconnect();
    }
    if (deviceRef.current) {
      deviceRef.current.destroy();
      deviceRef.current = null;
    }
    stopTimer();
    setCallState(initialCallState);
    activeCallRef.current = null;
  }, [stopTimer]);

  const toggleMute = useCallback(() => {
    if (activeCallRef.current) {
      const newMuted = !callState.isMuted;
      activeCallRef.current.mute(newMuted);
      setCallState(prev => ({ ...prev, isMuted: newMuted }));
    }
  }, [callState.isMuted]);

  return (
    <CallContext.Provider value={{ callState, makeCall, endCall, toggleMute }}>
      {children}
    </CallContext.Provider>
  );
};
