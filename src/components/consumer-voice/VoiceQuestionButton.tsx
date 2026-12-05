import { useEffect, useRef, useState } from 'react';
import { Mic, Square, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export function VoiceQuestionButton({ onText, disabled = false }: { onText: (text: string, language?: string) => void; disabled?: boolean }) {
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; if (timer.current) clearTimeout(timer.current); if (recorder.current?.state === 'recording') recorder.current.stop(); stream.current?.getTracks().forEach(t => t.stop()); }; }, []);
  const toggle = async () => {
    if (recording) { recorder.current?.stop(); return; }
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('Voice recording is unavailable on this device');
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!active.current) { stream.current.getTracks().forEach(t => t.stop()); return; }
      const chunks: Blob[] = [];
      const r = new MediaRecorder(stream.current);
      recorder.current = r;
      r.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      r.onstop = async () => {
        if (timer.current) clearTimeout(timer.current);
        stream.current?.getTracks().forEach(t => t.stop());
        if (!active.current) return;
        setRecording(false); setProcessing(true);
        try {
          const blob = new Blob(chunks, { type: r.mimeType });
          if (!blob.size || blob.size > 4_000_000) throw new Error('Please record a shorter question');
          const audio = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onerror = () => reject(new Error('Recording could not be read')); reader.onload = () => resolve(String(reader.result).split(',')[1]); reader.readAsDataURL(blob); });
          const { data, error } = await supabase.functions.invoke('consumer-sarvam', { body: { action: 'transcribe', audio, mimeType: r.mimeType } });
          if (error || data?.error) {
            const detail = error?.context instanceof Response ? await error.context.json().catch(() => null) : null;
            throw new Error(data?.error || detail?.error || error?.message || 'Could not transcribe');
          }
          if (active.current) onText(data.text, data.language);
        } catch (e) { if (active.current) toast.error(e instanceof Error ? e.message : 'Could not transcribe'); }
        finally { if (active.current) setProcessing(false); }
      };
      r.start(); setRecording(true);
      timer.current = setTimeout(() => { if (r.state === 'recording') r.stop(); }, 25000);
    } catch (e) { stream.current?.getTracks().forEach(t => t.stop()); toast.error(e instanceof Error ? e.message : 'Microphone access failed'); }
  };
  return <Button variant={recording ? 'destructive' : 'outline'} size="icon" onClick={toggle} disabled={disabled || processing} aria-label={recording ? 'Stop recording' : 'Speak your question'} title={recording ? 'Stop recording' : 'Speak your question'}>
    {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
  </Button>;
}