import { useState, useRef, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { ensureMicrophoneAccess } from '@/lib/media/microphone';

export type PrescriptionScribeState = 'idle' | 'recording' | 'transcribing' | 'generating' | 'complete' | 'error';

export interface Medication {
  name: string;
  generic_name?: string;
  strength?: string;
  dosage?: string;
  frequency?: string;
  frequency_label?: string;
  timing?: string;
  duration?: string;
  start_date?: string; // ISO yyyy-mm-dd
  end_date?: string;   // ISO yyyy-mm-dd
  instructions?: string;
}

export interface Procedure {
  name: string;
  type?: string;
  frequency?: string;
  sessions?: number;
  instructions?: string;
}

export interface PrescriptionData {
  medications: Medication[];
  procedures: Procedure[];
  /** Lab tests advised / ordered with this prescription. */
  lab_tests?: { name: string; test_id?: string | null; instructions?: string; ordered?: boolean; book_in_lab?: boolean }[];
  /** Products sold to the patient with this prescription (billed on save). */
  products?: { inventory_item_id: string; name: string; quantity: number; unit_price: number; gst_percent?: number; hsn_code?: string | null; sold_by?: string | null; billed?: boolean }[];
  diagnosis: string;
  instructions: string;
  warnings: string[];
  followUp: string;
  notes: string;
  doctorName?: string;
  clinicName?: string;
  licenseNumber?: string;
  patientName?: string;
  patientAge?: string;
  patientGender?: string;
  prescriptionDate?: string;
  source?: string;
  transcript?: string;
}

interface UseVoicePrescriptionOptions {
  doctorId?: string;
  patientId?: string;
  sessionId?: string;
  analysisContext?: string;
  onComplete?: (prescription: PrescriptionData, html: string, transcript: string, treatmentPlanId?: string, prescriptionId?: string) => void;
  onError?: (error: string) => void;
}

export const useVoicePrescription = (options: UseVoicePrescriptionOptions = {}) => {
  const [state, setState] = useState<PrescriptionScribeState>('idle');
  const [transcript, setTranscript] = useState<string>('');
  const [prescription, setPrescription] = useState<PrescriptionData | null>(null);
  const [prescriptionHtml, setPrescriptionHtml] = useState<string>('');
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [treatmentPlanId, setTreatmentPlanId] = useState<string | null>(null);
  const [prescriptionId, setPrescriptionId] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioBase64Ref = useRef<string | null>(null);

  const startRecording = useCallback(async () => {
    try {
      setError(null);
      setTranscript('');
      setPrescription(null);
      setPrescriptionHtml('');
      setAudioUrl(null);
      setTreatmentPlanId(null);
      setPrescriptionId(null);
      audioChunksRef.current = [];
      audioBase64Ref.current = null;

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

      console.log('Prescription recording started with mime type:', mimeType);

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

        console.log('Prescription recording stopped, blob size:', audioBlob.size);

        if (audioBlob.size < 1000) {
          setError('Recording too short or empty');
          setState('error');
          resolve();
          return;
        }

        // Create audio URL for playback
        const url = URL.createObjectURL(audioBlob);
        setAudioUrl(url);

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

    // Revoke audio URL if exists
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }

    audioChunksRef.current = [];
    audioBase64Ref.current = null;
    setState('idle');
    setRecordingDuration(0);
    setTranscript('');
    setPrescription(null);
    setPrescriptionHtml('');
    setAudioUrl(null);
    setTreatmentPlanId(null);
    setPrescriptionId(null);
    setError(null);
  }, [state, audioUrl]);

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

      // Store audio for later use
      audioBase64Ref.current = base64Audio;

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
      console.log('Prescription transcription received:', transcriptText?.substring(0, 100));
      
      setTranscript(transcriptText);

      // Automatically proceed to prescription generation
      await generatePrescription(transcriptText);

    } catch (err: any) {
      console.error('Transcription error:', err);
      setError('Transcription failed: ' + err.message);
      setState('error');
      options.onError?.(err.message);
    }
  };

  const generatePrescription = async (transcriptText: string) => {
    setState('generating');
    
    try {
      console.log('Generating prescription from transcript...');

      const { data, error: parseError } = await supabase.functions.invoke('parse-prescription-scribe', {
        body: { 
          transcript: transcriptText,
          doctorId: options.doctorId,
          patientId: options.patientId,
          sessionId: options.sessionId,
          analysisContext: options.analysisContext,
          audioBase64: audioBase64Ref.current // Pass audio for storage
        }
      });

      if (parseError) {
        throw new Error(parseError.message);
      }

      if (!data.success) {
        throw new Error(data.error || 'Prescription generation failed');
      }

      const prescriptionData = data.prescription as PrescriptionData;
      const html = data.prescriptionHtml;
      const planId = data.treatmentPlanId;
      const rxId = data.prescriptionId;
      
      console.log('Prescription generated:', prescriptionData);
      
      setPrescription(prescriptionData);
      setPrescriptionHtml(html);
      setTreatmentPlanId(planId);
      setPrescriptionId(rxId);
      setState('complete');
      
      options.onComplete?.(prescriptionData, html, transcriptText, planId, rxId);

    } catch (err: any) {
      console.error('Prescription generation error:', err);
      setError('Failed to generate prescription: ' + err.message);
      setState('error');
      options.onError?.(err.message);
    }
  };

  const updatePrescription = useCallback((updatedData: Partial<PrescriptionData>) => {
    if (prescription) {
      setPrescription({ ...prescription, ...updatedData });
    }
  }, [prescription]);

  const retry = useCallback(() => {
    if (transcript && state === 'error') {
      generatePrescription(transcript);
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
    prescription,
    prescriptionHtml,
    recordingDuration,
    error,
    audioUrl,
    treatmentPlanId,
    prescriptionId,
    startRecording,
    stopRecording,
    cancelRecording,
    updatePrescription,
    retry,
    reset,
    isRecording: state === 'recording',
    isProcessing: state === 'transcribing' || state === 'generating'
  };
};
