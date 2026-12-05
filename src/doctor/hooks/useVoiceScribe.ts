import { useState, useRef, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { ensureMicrophoneAccess } from '@/lib/media/microphone';

export type ScribeState = 'idle' | 'recording' | 'transcribing' | 'parsing' | 'complete' | 'error';

interface UseVoiceScribeOptions {
  reportType?: string;
  analysisContext?: string;
  onComplete?: (treatmentPlan: any, transcript: string) => void;
  onError?: (error: string) => void;
}

export const useVoiceScribe = (options: UseVoiceScribeOptions = {}) => {
  const [state, setState] = useState<ScribeState>('idle');
  const [transcript, setTranscript] = useState<string>('');
  const [treatmentPlan, setTreatmentPlan] = useState<any>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const startRecording = useCallback(async () => {
    try {
      setError(null);
      setTranscript('');
      setTreatmentPlan(null);
      audioChunksRef.current = [];

      const micAccess = await ensureMicrophoneAccess();
      if (!micAccess.ok) {
        setState('error');
        setError(micAccess.message || 'Microphone permission denied');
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

      // Determine best supported mime type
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

      mediaRecorder.onerror = (event) => {
        console.error('MediaRecorder error:', event);
        setError('Recording error occurred');
        setState('error');
      };

      mediaRecorder.start(1000); // Collect data every second
      setState('recording');
      setRecordingDuration(0);

      // Start duration timer
      timerRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);

      console.log('Recording started with mime type:', mimeType);

    } catch (err: any) {
      console.error('Failed to start recording:', err);
      if (err.name === 'NotAllowedError') {
        setError('Microphone permission denied. Please enable microphone access.');
      } else {
        setError('Failed to start recording: ' + err.message);
      }
      setState('error');
      options.onError?.(err.message);
    }
  }, [options]);

  const stopRecording = useCallback(async () => {
    if (!mediaRecorderRef.current || state !== 'recording') {
      return;
    }

    // Clear timer
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    // Check minimum recording duration
    if (recordingDuration < 3) {
      toast.error('Recording too short. Please speak for at least 3 seconds.');
      cancelRecording();
      return;
    }

    return new Promise<void>((resolve) => {
      const mediaRecorder = mediaRecorderRef.current!;
      
      mediaRecorder.onstop = async () => {
        // Stop all tracks
        if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => track.stop());
          streamRef.current = null;
        }

        const audioBlob = new Blob(audioChunksRef.current, { 
          type: mediaRecorder.mimeType 
        });

        console.log('Recording stopped, blob size:', audioBlob.size);

        if (audioBlob.size < 1000) {
          setError('Recording too short or empty');
          setState('error');
          resolve();
          return;
        }

        // Start transcription
        await transcribeAudio(audioBlob, mediaRecorder.mimeType);
        resolve();
      };

      mediaRecorder.stop();
    });
  }, [state, recordingDuration]);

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
    setRecordingDuration(0);
    setTranscript('');
    setTreatmentPlan(null);
    setError(null);
  }, [state]);

  const transcribeAudio = async (audioBlob: Blob, mimeType: string) => {
    setState('transcribing');
    
    try {
      // Convert blob to base64
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve, reject) => {
        reader.onloadend = () => {
          const base64 = (reader.result as string).split(',')[1];
          resolve(base64);
        };
        reader.onerror = reject;
      });
      reader.readAsDataURL(audioBlob);
      const base64Audio = await base64Promise;

      console.log('Sending audio for transcription...');

      const { data, error: transcribeError } = await supabase.functions.invoke('transcribe-audio', {
        body: { 
          audio: base64Audio,
          mimeType: mimeType
        }
      });

      if (transcribeError) {
        throw new Error(transcribeError.message);
      }

      if (!data.success) {
        throw new Error(data.error || 'Transcription failed');
      }

      const transcriptText = data.text;
      console.log('Transcription received:', transcriptText?.substring(0, 100));
      
      setTranscript(transcriptText);

      // Automatically proceed to parsing
      await parseTreatment(transcriptText);

    } catch (err: any) {
      console.error('Transcription error:', err);
      setError('Transcription failed: ' + err.message);
      setState('error');
      options.onError?.(err.message);
    }
  };

  const parseTreatment = async (transcriptText: string) => {
    setState('parsing');
    
    try {
      console.log('Parsing transcript into treatment plan...');

      const { data, error: parseError } = await supabase.functions.invoke('parse-treatment-scribe', {
        body: { 
          transcript: transcriptText,
          reportType: options.reportType,
          analysisContext: options.analysisContext
        }
      });

      if (parseError) {
        throw new Error(parseError.message);
      }

      if (!data.success) {
        throw new Error(data.error || 'Parsing failed');
      }

      const plan = data.treatmentPlan;
      console.log('Treatment plan parsed:', plan);
      
      setTreatmentPlan(plan);
      setState('complete');
      
      options.onComplete?.(plan, transcriptText);

    } catch (err: any) {
      console.error('Parse error:', err);
      setError('Failed to parse treatment: ' + err.message);
      setState('error');
      options.onError?.(err.message);
    }
  };

  const retry = useCallback(() => {
    if (transcript && state === 'error') {
      parseTreatment(transcript);
    } else {
      setState('idle');
      setError(null);
    }
  }, [transcript, state]);

  const reset = useCallback(() => {
    cancelRecording();
  }, [cancelRecording]);

  return {
    state,
    transcript,
    treatmentPlan,
    recordingDuration,
    error,
    startRecording,
    stopRecording,
    cancelRecording,
    retry,
    reset,
    isRecording: state === 'recording',
    isProcessing: state === 'transcribing' || state === 'parsing'
  };
};
