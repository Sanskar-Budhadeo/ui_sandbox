import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

export const VOICE_LANGUAGES = [
  ['hi-IN', 'Hindi'], ['mr-IN', 'Marathi'], ['gu-IN', 'Gujarati'], ['ta-IN', 'Tamil'], ['te-IN', 'Telugu'],
  ['kn-IN', 'Kannada'], ['bn-IN', 'Bengali'], ['ml-IN', 'Malayalam'], ['pa-IN', 'Punjabi'], ['od-IN', 'Odia'], ['en-IN', 'English'],
] as const;

interface Props { open: boolean; onOpenChange: (o: boolean) => void; patientId: string; onSent?: () => void }

/** Type a message in the patient's language; Sarvam AI speaks it and it goes out as a WhatsApp voice note. */
export const VoiceNoteDialog: React.FC<Props> = ({ open, onOpenChange, patientId, onSent }) => {
  const [text, setText] = useState('');
  const [language, setLanguage] = useState('hi-IN');
  const [busy, setBusy] = useState<'preview' | 'send' | null>(null);

  const call = async (preview: boolean) => {
    const [{ data: p }, { data: rel }] = await Promise.all([
      supabase.from('profiles').select('phone').eq('id', patientId).maybeSingle(),
      supabase.from('clinic_patient_relationships').select('clinic_id').eq('patient_id', patientId).limit(1).maybeSingle(),
    ]);
    if (!preview && !p?.phone) throw new Error('This patient has no phone number');
    const { data, error } = await supabase.functions.invoke('send-voice-note', {
      body: { text, language, phone: p?.phone, clinic_id: rel?.clinic_id, patient_id: patientId, preview },
    });
    if (error || !data?.success) throw new Error(data?.error || 'Voice note failed');
    return data;
  };

  const run = async (preview: boolean) => {
    setBusy(preview ? 'preview' : 'send');
    try {
      const data = await call(preview);
      if (preview) new Audio(`data:audio/wav;base64,${data.audio}`).play();
      else { toast.success('Voice note sent on WhatsApp'); onSent?.(); onOpenChange(false); setText(''); }
    } catch (e: any) {
      toast.error(e.message);
    } finally { setBusy(null); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Send WhatsApp voice note</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Select value={language} onValueChange={setLanguage}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{VOICE_LANGUAGES.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
          </Select>
          <Textarea rows={5} maxLength={1500} placeholder="Type the message in the chosen language…" value={text} onChange={(e) => setText(e.target.value)} />
          <p className="text-xs text-muted-foreground">Listen first, then send. The patient gets it as an audio message.</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => run(true)} disabled={!!busy || !text.trim()}>{busy === 'preview' ? 'Preparing…' : 'Listen'}</Button>
          <Button onClick={() => run(false)} disabled={!!busy || !text.trim()}>{busy === 'send' ? 'Sending…' : 'Send'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
