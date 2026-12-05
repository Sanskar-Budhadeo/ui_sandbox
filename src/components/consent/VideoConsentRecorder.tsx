import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Video, Square, Play, Loader2, CheckCircle, RotateCcw, AlertCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { usePermissionManager } from '@/hooks/usePermissionManager';

interface VideoConsentRecorderProps {
  consentId: string;
  patientName: string;
  procedureName: string;
  onComplete: (videoUrl: string) => void;
  onCancel?: () => void;
}

export const VideoConsentRecorder: React.FC<VideoConsentRecorderProps> = ({
  consentId,
  patientName,
  procedureName,
  onComplete,
  onCancel,
}) => {
  const { toast } = useToast();
  const { ensurePermissions } = usePermissionManager();
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const MAX_DURATION = 30;

  const startCamera = useCallback(async () => {
    try {
      setError(null);
      await ensurePermissions('camera');
      await ensurePermissions('microphone');
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: true,
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        videoRef.current.play();
      }
    } catch (err: any) {
      setError('Camera access denied. Please allow camera and microphone access.');
    }
  }, [ensurePermissions]);

  useEffect(() => {
    startCamera();
    return () => {
      stream?.getTracks().forEach(t => t.stop());
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const startRecording = () => {
    if (!stream) return;
    chunksRef.current = [];
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType });
    
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: 'video/webm' });
      setRecordedBlob(blob);
      setRecordedUrl(URL.createObjectURL(blob));
    };

    recorder.start(1000);
    mediaRecorderRef.current = recorder;
    setRecording(true);
    setDuration(0);
    
    timerRef.current = setInterval(() => {
      setDuration(prev => {
        if (prev >= MAX_DURATION - 1) {
          stopRecording();
          return MAX_DURATION;
        }
        return prev + 1;
      });
    }, 1000);
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const retake = () => {
    setRecordedBlob(null);
    setRecordedUrl(null);
    setDuration(0);
    startCamera();
  };

  const uploadAndSave = async () => {
    if (!recordedBlob) return;
    setUploading(true);
    try {
      const fileName = `${consentId}/${Date.now()}.webm`;
      const { error: uploadError } = await supabase.storage
        .from('consent-videos')
        .upload(fileName, recordedBlob, { contentType: 'video/webm' });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('consent-videos')
        .getPublicUrl(fileName);

      // Update consent record
      const { error: updateError } = await supabase
        .from('patient_consents')
        .update({
          video_consent_url: urlData.publicUrl,
          video_recorded_at: new Date().toISOString(),
        })
        .eq('id', consentId);

      if (updateError) throw updateError;

      // Cleanup camera
      stream?.getTracks().forEach(t => t.stop());
      
      toast({ title: 'Video consent saved successfully' });
      onComplete(urlData.publicUrl);
    } catch (err: any) {
      toast({ title: 'Upload failed', description: err.message, variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Video className="h-5 w-5 text-primary" />
          <span className="font-medium">Video Consent Recording</span>
        </div>
        {recording && (
          <Badge variant="destructive" className="animate-pulse">
            ● REC {duration}s / {MAX_DURATION}s
          </Badge>
        )}
      </div>

      <p className="text-sm text-muted-foreground">
        Record <strong>{patientName}</strong> verbally confirming consent for <strong>{procedureName}</strong>.
        Maximum {MAX_DURATION} seconds.
      </p>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-destructive/10 rounded-lg text-destructive text-sm">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      <div className="relative rounded-lg overflow-hidden bg-black aspect-video">
        {recordedUrl ? (
          <video src={recordedUrl} controls className="w-full h-full object-cover" />
        ) : (
          <video ref={videoRef} muted className="w-full h-full object-cover" playsInline />
        )}
      </div>

      <div className="flex gap-3 justify-center">
        {!recordedBlob ? (
          <>
            {!recording ? (
              <Button onClick={startRecording} disabled={!stream} className="bg-destructive hover:bg-destructive/90">
                <Video className="h-4 w-4 mr-2" />
                Start Recording
              </Button>
            ) : (
              <Button onClick={stopRecording} variant="outline">
                <Square className="h-4 w-4 mr-2" />
                Stop ({MAX_DURATION - duration}s left)
              </Button>
            )}
          </>
        ) : (
          <>
            <Button variant="outline" onClick={retake}>
              <RotateCcw className="h-4 w-4 mr-2" />
              Retake
            </Button>
            <Button onClick={uploadAndSave} disabled={uploading}>
              {uploading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <CheckCircle className="h-4 w-4 mr-2" />
              )}
              Save Video Consent
            </Button>
          </>
        )}
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>Skip</Button>
        )}
      </div>
    </Card>
  );
};
