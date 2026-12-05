import { useEffect, useRef, useState } from 'react';
import { Volume2, Square, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { getReportLanguage } from '@/lib/reportLanguage';
import { consumerVoiceLanguage, VOICE_LANGUAGES } from '@/lib/consumerVoice';
import { toast } from 'sonner';

export function ListenButton({ text, label = 'Listen', selectLanguage = false }: { text: string; label?: string; selectLanguage?: boolean }) {
  const [language, setLanguage] = useState<string>(() => consumerVoiceLanguage(getReportLanguage()));
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const cache = useRef<{ key: string; url: string } | null>(null);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; audio.current?.pause(); if (cache.current) URL.revokeObjectURL(cache.current.url); }; }, []);
  const play = async () => {
    if (playing) { audio.current?.pause(); setPlaying(false); return; }
    setLoading(true);
    try {
      const key = `${language}:${text}`;
      if (cache.current?.key !== key) {
        const { data, error } = await supabase.functions.invoke('consumer-sarvam', { body: { action: 'speak', text: text.slice(0, 1500), language } });
        if (error || data?.error) {
          const detail = error?.context instanceof Response ? await error.context.json().catch(() => null) : null;
          throw new Error(data?.error || detail?.error || error?.message || 'Speech is unavailable');
        }
        if (!active.current) return;
        if (cache.current) URL.revokeObjectURL(cache.current.url);
        const bytes = Uint8Array.from(atob(data.audio), (c) => c.charCodeAt(0));
        cache.current = { key, url: URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' })) };
      }
      if (!cache.current || !active.current) return;
      audio.current?.pause();
      audio.current = new Audio(cache.current.url);
      audio.current.onended = () => setPlaying(false);
      await audio.current.play();
      setPlaying(true);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Speech is unavailable'); }
    finally { if (active.current) setLoading(false); }
  };
  return <div className="flex flex-wrap items-center gap-2 print:hidden">
    {selectLanguage && <Select value={language} onValueChange={(value) => { audio.current?.pause(); setPlaying(false); setLanguage(value); }} disabled={loading}>
      <SelectTrigger className="w-36" aria-label="Listening language"><SelectValue /></SelectTrigger>
      <SelectContent>{VOICE_LANGUAGES.map(([code, name]) => <SelectItem value={code} key={code}>{name}</SelectItem>)}</SelectContent>
    </Select>}
    <Button variant="outline" size="sm" onClick={play} disabled={loading || !text.trim()} aria-label={playing ? 'Stop listening' : label}>
      {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : playing ? <Square className="mr-2 h-4 w-4" /> : <Volume2 className="mr-2 h-4 w-4" />}{playing ? 'Stop' : label}
    </Button>
  </div>;
}