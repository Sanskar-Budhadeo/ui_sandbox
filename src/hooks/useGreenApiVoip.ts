import { useEffect, useRef, useState, useCallback } from 'react';
import { GreenApiVoipClient, CallsConnection, RingingSynthesizer } from '@/lib/green-api-calls';
import type { CallInfo, CallState } from '@/lib/green-api-calls';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { isDevEnvironment } from '@/lib/env/supabaseEnvironment';

export interface UseGreenApiVoipConfig {
  idInstance?: string | null;
  apiToken?: string | null;
  apiUrl?: string | null;
  clinicId?: string | null;
}

export function useGreenApiVoip(config: UseGreenApiVoipConfig) {
  const [callState, setCallState] = useState<CallState>('idle');
  const [callInfo, setCallInfo] = useState<CallInfo | null>(null);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);

  const clientRef = useRef<GreenApiVoipClient | null>(null);
  const connRef = useRef<CallsConnection | null>(null);
  const ringerRef = useRef(new RingingSynthesizer());
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeCallRecordRef = useRef<{ callId?: string; direction: 'inbound' | 'outbound'; phone?: string; name?: string; start: number } | null>(null);

  // Initialize or teardown calls connection when credentials change
  useEffect(() => {
    if (!config.idInstance || !config.apiToken) {
      if (connRef.current) {
        connRef.current.close();
        connRef.current = null;
      }
      clientRef.current = null;
      setCallState('idle');
      return;
    }

    const client = new GreenApiVoipClient({
      idInstance: config.idInstance,
      apiTokenInstance: config.apiToken,
      apiUrl: config.apiUrl || 'https://api.green-api.com',
      clinicId: config.clinicId || undefined,
    });
    clientRef.current = client;

    const conn = client.connectCalls();
    connRef.current = conn;

    const onState = (e: any) => {
      const { state, info } = e.detail;
      setCallState(state);
      setCallInfo((prev) => (info ? { ...prev, ...info } : prev));

      if (state === 'out-call') {
        ringerRef.current.startRingback();
      } else if (state === 'inc-call') {
        ringerRef.current.startRingtone();
      } else if (state === 'on-call') {
        ringerRef.current.stop();
        if (!timerRef.current) {
          timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
        }
      } else if (state === 'idle') {
        ringerRef.current.stop();
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }

        // Log completed call to communication_logs if we had an active call
        if (activeCallRecordRef.current && config.clinicId) {
          const rec = activeCallRecordRef.current;
          const finalDuration = Math.round((Date.now() - rec.start) / 1000);

          supabase.from('communication_logs').insert({
            clinic_id: config.clinicId,
            channel: 'whatsapp_call',
            message_type: 'voice_call',
            call_id: rec.callId || `call_${Date.now()}`,
            call_direction: rec.direction,
            call_duration_seconds: finalDuration,
            call_status: finalDuration > 0 ? 'completed' : 'missed',
            recipient_phone: rec.phone || null,
            recipient_name: rec.name || null,
            status: finalDuration > 0 ? 'delivered' : 'failed',
          }).then(({ error }) => { if (error) console.error('WhatsApp call log could not be saved', error.code); }, () => console.error('WhatsApp call log could not be saved'));

          activeCallRecordRef.current = null;
        }

        setDuration(0);
        setCallInfo(null);
      }
    };

    const onIncoming = (e: any) => {
      const info = e.detail as CallInfo;
      setCallInfo(info);
      activeCallRecordRef.current = {
        callId: info.id,
        direction: 'inbound',
        phone: info.phone,
        name: info.name,
        start: Date.now(),
      };
    };

    const onRemoteStream = (e: any) => {
      let audio = document.getElementById('green-api-remote-audio') as HTMLAudioElement;
      if (!audio) {
        audio = document.createElement('audio');
        audio.id = 'green-api-remote-audio';
        audio.autoplay = true;
        audio.setAttribute('playsinline', '');
        audio.volume = 1.0;
        document.body.appendChild(audio);
      }
      audio.srcObject = e.detail;
      audio.play().catch((err) => {
        console.warn('[VoIP] Audio play notice:', err);
      });
    };

    conn.addEventListener('state', onState);
    conn.addEventListener('incoming-call', onIncoming);
    conn.addEventListener('remote-stream-ready', onRemoteStream);

    return () => {
      ringerRef.current.stop();
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      conn.removeEventListener('state', onState);
      conn.removeEventListener('incoming-call', onIncoming);
      conn.removeEventListener('remote-stream-ready', onRemoteStream);
      conn.close();
      connRef.current = null;
    };
  }, [config.idInstance, config.apiToken, config.apiUrl, config.clinicId]);

  const dial = useCallback(
    async (phone: string, patientName?: string) => {
      if (!clientRef.current || !connRef.current) {
        throw new Error('VoIP softphone is not connected to WhatsApp instance');
      }

      if (callState !== 'idle') {
        toast.info('A WhatsApp call is already in progress');
        return;
      }

      const raw = phone.replace(/\D/g, '');
      const fullPhone = raw.length === 10 ? `91${raw}` : raw;
      const chatId = `${fullPhone}@c.us`;

      // Pre-create and unlock audio element in user interaction gesture
      let audio = document.getElementById('green-api-remote-audio') as HTMLAudioElement;
      if (!audio) {
        audio = document.createElement('audio');
        audio.id = 'green-api-remote-audio';
        audio.autoplay = true;
        audio.setAttribute('playsinline', '');
        audio.volume = 1.0;
        document.body.appendChild(audio);
      }
      audio.play().catch(() => {});

      activeCallRecordRef.current = {
        direction: 'outbound',
        phone: fullPhone,
        name: patientName,
        start: Date.now(),
      };

      setCallInfo({
        phone: fullPhone,
        name: patientName,
        direction: 'outbound',
      });
      setCallState('out-call');
      ringerRef.current.startRingback();

      try {
        // Call rule: dial REST first, then fetch ICE servers and start WebRTC audio bridge
        await clientRef.current.dial(chatId);
        const iceServers = await clientRef.current.getIceServers();
        await connRef.current.startAudioBridge(iceServers);
      } catch (err: any) {
        console.error('[VoIP] Dial failed:', err);
        // Ensure any initiated background call on Green API is terminated
        clientRef.current?.hangUp().catch(() => {});

        ringerRef.current.stop();
        setCallState('idle');
        setCallInfo(null);
        activeCallRecordRef.current = null;

        const msg = String(err?.message || '');
        if (msg.includes('not_authorized') || msg.toLowerCase().includes('not paired')) {
          toast.error('WhatsApp instance is not paired with a phone. Please scan the QR code in Settings → Communications → WhatsApp Setup before placing calls.', {
            duration: 7000,
          });
        } else if (msg.includes('403') || msg.includes('466') || msg.includes('voip_not_activated') || msg.toLowerCase().includes('forbidden') || msg.toLowerCase().includes('tariff') || msg.toLowerCase().includes('not available') || msg.toLowerCase().includes('beta') || msg.toLowerCase().includes('activation')) {
          toast.error('WhatsApp VoIP Calling is in beta on Green-API and requires activation for this instance. Please email support@green-api.com with your instance ID to enable WhatsApp calls.', {
            duration: 8000,
          });
        } else if (msg.includes('NotAllowedError') || msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('microphone')) {
          toast.error('Microphone access is required to make calls. Please allow microphone permissions in your browser.');
        } else if (msg.includes('call_refused') || msg.toLowerCase().includes('call refused') || msg.toLowerCase().includes('call_failed')) {
          toast.error('WhatsApp call refused. Verify that the WhatsApp phone is connected and the patient has an active WhatsApp number.');
        } else if (msg.includes('already_in_call') || msg.toLowerCase().includes('already in a call')) {
          toast.error('A WhatsApp call is already active on this number. Please end it before placing another call.');
        } else {
          toast.error(`WhatsApp call failed: ${msg || 'Could not connect'}`);
        }
        throw err;
      }
    },
    [callState]
  );

  const accept = useCallback(async () => {
    if (!clientRef.current || !connRef.current) return;
    // Optimistically update state; WebSocket will reconcile if something fails
    setCallState('on-call');
    ringerRef.current.stop();
    try {
      await clientRef.current.accept();
      const iceServers = await clientRef.current.getIceServers();
      await connRef.current.startAudioBridge(iceServers);
    } catch (err: any) {
      console.error('[VoIP] Accept failed:', err);
      // Revert to incoming-call state so the user can retry or decline
      setCallState('inc-call');
    }
  }, []);

  const reject = useCallback(async () => {
    if (!clientRef.current) return;
    // Optimistically dismiss immediately — do not wait for network round-trip
    ringerRef.current.stop();
    if (activeCallRecordRef.current) {
      activeCallRecordRef.current.start = 0; // Mark as rejected/missed
    }
    setCallState('idle');
    setCallInfo(null);
    setDuration(0);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    // Fire-and-forget; ignore 409 "no incoming call" (caller already hung up)
    clientRef.current.reject().catch(() => {/* 409 expected if caller already hung up */});
  }, []);

  const hangUp = useCallback(async () => {
    if (!clientRef.current) return;
    await clientRef.current.hangUp();
  }, []);

  const toggleMute = useCallback(() => {
    if (!connRef.current) return;
    const next = !isMuted;
    connRef.current.toggleMute(next);
    setIsMuted(next);
  }, [isMuted]);

  return {
    callState,
    callInfo,
    duration,
    isMuted,
    dial,
    accept,
    reject,
    hangUp,
    toggleMute,
  };
}

