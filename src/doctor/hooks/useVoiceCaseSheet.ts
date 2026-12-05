import { useState, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { usePermissionManager } from '@/hooks/usePermissionManager';

export type ScribeSection = 
  | 'chief_complaint' 
  | 'history_of_present_illness' 
  | 'past_medical_history'
  | 'family_history'
  | 'social_history'
  | 'general_examination'
  | 'skin_examination'
  | 'primary_diagnosis'
  | 'differential_diagnoses'
  | 'treatment_plan'
  | 'patient_education'
  | 'follow_up_instructions';

export type VoiceScribeState = 'idle' | 'recording' | 'transcribing' | 'error';

interface UseVoiceCaseSheetOptions {
  onTranscription?: (section: ScribeSection, text: string) => void;
  onError?: (error: string) => void;
}

export const useVoiceCaseSheet = (options: UseVoiceCaseSheetOptions = {}) => {
  const { ensurePermissions } = usePermissionManager();
  const [state, setState] = useState<VoiceScribeState>('idle');
  const [activeSection, setActiveSection] = useState<ScribeSection | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const startRecording = useCallback(async (section: ScribeSection) => {
    try {
      setError(null);
      setActiveSection(section);
      audioChunksRef.current = [];

      const micOk = await ensurePermissions('microphone');
      if (!micOk) {
        setError('Microphone permission denied');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 44100
        }
      });
      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') 
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';

      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onerror = () => {
        setError('Recording error occurred');
        setState('error');
      };

      mediaRecorder.start(1000);
      setState('recording');
      setRecordingDuration(0);

      timerRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);

    } catch (err: any) {
      if (err.name === 'NotAllowedError') {
        setError('Microphone permission denied');
      } else {
        setError('Failed to start recording: ' + err.message);
      }
      setState('error');
      options.onError?.(err.message);
    }
  }, [options]);

  const stopRecording = useCallback(async () => {
    if (!mediaRecorderRef.current || state !== 'recording' || !activeSection) {
      return;
    }

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (recordingDuration < 2) {
      toast.error('Recording too short. Please speak for at least 2 seconds.');
      cancelRecording();
      return;
    }

    return new Promise<void>((resolve) => {
      const mediaRecorder = mediaRecorderRef.current!;
      const section = activeSection;
      
      mediaRecorder.onstop = async () => {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => track.stop());
          streamRef.current = null;
        }

        const audioBlob = new Blob(audioChunksRef.current, { 
          type: mediaRecorder.mimeType 
        });

        if (audioBlob.size < 1000) {
          setError('Recording too short or empty');
          setState('error');
          resolve();
          return;
        }

        await transcribeAudio(audioBlob, mediaRecorder.mimeType, section);
        resolve();
      };

      mediaRecorder.stop();
    });
  }, [state, recordingDuration, activeSection]);

  const cancelRecording = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (mediaRecorderRef.current && state === 'recording') {
      mediaRecorderRef.current.stop();
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    audioChunksRef.current = [];
    setState('idle');
    setActiveSection(null);
    setRecordingDuration(0);
  }, [state]);

  const transcribeAudio = async (audioBlob: Blob, mimeType: string, section: ScribeSection) => {
    setState('transcribing');

    try {
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve, reject) => {
        reader.onload = () => {
          const base64 = (reader.result as string).split(',')[1];
          resolve(base64);
        };
        reader.onerror = reject;
      });
      reader.readAsDataURL(audioBlob);
      const base64Audio = await base64Promise;

      const { data, error } = await supabase.functions.invoke('transcribe-audio', {
        body: { 
          audio: base64Audio,
          mimeType 
        }
      });

      if (error) throw error;

      if (data?.text) {
        options.onTranscription?.(section, data.text);
        toast.success('Transcription complete');
      } else {
        throw new Error('No transcription received');
      }

      setState('idle');
      setActiveSection(null);
    } catch (err: any) {
      console.error('Transcription error:', err);
      setError(err.message || 'Transcription failed');
      setState('error');
      options.onError?.(err.message);
    }
  };

  const reset = useCallback(() => {
    cancelRecording();
    setError(null);
  }, [cancelRecording]);

  return {
    state,
    activeSection,
    recordingDuration,
    error,
    startRecording,
    stopRecording,
    cancelRecording,
    reset,
    isRecording: state === 'recording',
    isTranscribing: state === 'transcribing',
  };
};
